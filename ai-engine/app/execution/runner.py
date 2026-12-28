"""agent_chat runner.

One ExecutionRun per request: all state (messages, counters, cancel flag)
lives on the instance, so nothing leaks between jobs. The run emits ordered
events (seq 1, 2, ...) and always ends with exactly one terminal event,
`result` or `error`. No user-supplied code is ever executed: the model can
only request tools from the registry that the execution was granted.
"""

import asyncio
import json
import time
from datetime import datetime, timezone
from typing import Any, AsyncIterator, Callable

from app.config import Settings
from app.execution.schemas import ExecutionRequest, RoutingTarget
from app.providers.base import ChatMessage, Provider, ProviderError, ProviderResponse, Usage
from app.providers.catalog import record_call
from app.providers.registry import LABELS, get_provider, normalise_provider, resolve_model
from app.security import redact, redact_text, set_run_secrets
from app.execution.prompting import compose_system_prompt
from app.tools.registry import ToolError, invoke, resolve_grants

TERMINAL = ("result", "error")
FORMATS = {
    "markdown": ("response.md", "text/markdown"),
    "json": ("response.json", "application/json"),
    "plain text": ("response.txt", "text/plain"),
    "code": ("response.txt", "text/plain"),
}


class RunCancelled(Exception):
    pass


class RunFailed(Exception):
    def __init__(self, code: str, message: str, retryable: bool = False) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.retryable = retryable


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


class ExecutionRun:
    def __init__(
        self,
        request: ExecutionRequest,
        settings: Settings,
        provider_factory: Callable[[str, Settings], Provider] = get_provider,
    ) -> None:
        self.req = request
        self.settings = settings
        self.provider_factory = provider_factory
        self.cancel_event = asyncio.Event()
        self._queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue()
        self._seq = 0
        self._step_count = 0
        self._tool_calls = 0
        self._open_step: tuple[int, float] | None = None
        self._usage = Usage(0, 0)
        self._usage_reported = True
        self._provider_calls = 0
        self._model_calls: list[dict[str, Any]] = []
        self._active: tuple[Provider, str, str, str] | None = None  # adapter, provider, model, credential source
        self._requested: tuple[str, str] | None = None
        self._fallback: dict[str, Any] | None = None
        self._tried: set[tuple[str, str]] = set()
        self._started = time.monotonic()
        limits = request.limits
        self.timeout_s = min(limits.timeoutMs, settings.engine_max_timeout_ms) / 1000
        self.max_steps = min(limits.maxSteps, settings.engine_max_steps)
        self.max_tool_calls = min(limits.maxToolCalls, settings.engine_max_tool_calls)
        self.max_output = min(limits.maxOutputChars, settings.engine_max_output_chars)

    # ---------------------------------------------------------------- events
    def _emit(self, event: dict[str, Any]) -> None:
        self._seq += 1
        self._queue.put_nowait({"seq": self._seq, "at": _now(), **event})

    def log(self, level: str, event: str, message: str, metadata: dict[str, Any] | None = None) -> None:
        step = self._open_step[0] if self._open_step else None
        self._emit({
            "type": "log",
            "level": level,
            "event": event,
            "stepIndex": step,
            "message": redact_text(message)[:2000],
            "metadata": redact(metadata or {}),
        })

    def step_start(self, name: str, step_type: str) -> int:
        if self._step_count >= self.max_steps:
            raise RunFailed("STEP_LIMIT_EXCEEDED", f"Execution exceeded the step limit ({self.max_steps})")
        index = self._step_count
        self._step_count += 1
        self._open_step = (index, time.monotonic())
        self._emit({"type": "step_started", "step": {"index": index, "name": name, "stepType": step_type}})
        return index

    def step_end(self, status: str = "completed", metadata: dict[str, Any] | None = None,
                 error: dict[str, str] | None = None) -> None:
        if not self._open_step:
            return
        index, started = self._open_step
        self._open_step = None
        self._emit({
            "type": "step_finished",
            "step": {
                "index": index,
                "status": status,
                "durationMs": int((time.monotonic() - started) * 1000),
                "metadata": redact(metadata or {}),
                "error": redact(error) if error else None,
            },
        })

    # ------------------------------------------------------------- control
    async def _guard(self, coro: Any) -> Any:
        """Runs `coro` but aborts as soon as cancellation is requested."""
        work = asyncio.ensure_future(coro)
        stop = asyncio.ensure_future(self.cancel_event.wait())
        try:
            done, _ = await asyncio.wait({work, stop}, return_when=asyncio.FIRST_COMPLETED)
            if stop in done:
                work.cancel()
                raise RunCancelled()
            return work.result()
        finally:
            for task in (work, stop):
                if not task.done():
                    task.cancel()

    async def _unless_silent(self, coro: Any, last_sign: list[float]) -> Any:
        """Runs a model call, but gives up on it once nothing has arrived for a while."""
        work = asyncio.ensure_future(coro)
        limit = self.settings.engine_provider_silence_s
        try:
            while not work.done():
                await asyncio.wait({work}, timeout=min(1.0, limit))
                if not work.done() and time.monotonic() - last_sign[0] > limit:
                    raise ProviderError("PROVIDER_TIMEOUT", f"The model sent nothing for {limit:g} s", fallback_safe=True)
            return work.result()
        finally:
            if not work.done():
                work.cancel()

    def _check_cancel(self) -> None:
        if self.cancel_event.is_set():
            raise RunCancelled()

    def _add_usage(self, usage: Usage) -> None:
        self._provider_calls += 1
        if usage.input_tokens is None or usage.output_tokens is None:
            self._usage_reported = False
            return
        self._usage.input_tokens = (self._usage.input_tokens or 0) + usage.input_tokens
        self._usage.output_tokens = (self._usage.output_tokens or 0) + usage.output_tokens

    # ----------------------------------------------------------------- run
    async def events(self) -> AsyncIterator[dict[str, Any]]:
        task = asyncio.create_task(self._supervise())
        try:
            while True:
                event = await self._queue.get()
                yield event
                if event["type"] in TERMINAL:
                    break
        finally:
            if not task.done():
                self.cancel_event.set()
                task.cancel()

    async def _supervise(self) -> None:
        # User-managed keys are redacted from everything this run emits.
        set_run_secrets(list((self.req.credentials or {}).values()))
        self._emit({"type": "execution_started", "executionId": self.req.executionId})
        try:
            async with asyncio.timeout(self.timeout_s):
                await self._run()
        except TimeoutError:
            self.step_end("timed_out", error={"code": "EXECUTION_TIMEOUT", "message": "Timed out"})
            self._terminal_error("timed_out", "EXECUTION_TIMEOUT",
                                 f"Execution exceeded its {int(self.timeout_s * 1000)} ms time limit")
        except RunCancelled:
            self.step_end("cancelled")
            self._terminal_error("cancelled", "EXECUTION_CANCELLED", "Execution was cancelled")
        except RunFailed as exc:
            self.step_end("failed", error={"code": exc.code, "message": exc.message})
            self._terminal_error("failed", exc.code, exc.message, exc.retryable)
        except ProviderError as exc:
            self.step_end("failed", error={"code": exc.code, "message": exc.message})
            self._terminal_error("failed", exc.code, exc.message, exc.retryable)
        except Exception:  # noqa: BLE001 - never leak internals
            self.step_end("failed", error={"code": "ENGINE_ERROR", "message": "Internal engine error"})
            self._terminal_error("failed", "ENGINE_ERROR", "The engine hit an internal error")

    def _terminal_error(self, status: str, code: str, message: str, retryable: bool = False) -> None:
        self._emit({
            "type": "error",
            "status": status,
            "error": {"code": code, "message": redact_text(message), "retryable": retryable},
            "metrics": self._metrics(0),
        })

    def _metrics(self, output_bytes: int) -> dict[str, Any]:
        # Tokens only when every provider call reported them; never invented.
        reported = self._usage_reported and self._provider_calls > 0
        return {
            "engineDurationMs": int((time.monotonic() - self._started) * 1000),
            "stepCount": self._step_count,
            "toolCallCount": self._tool_calls,
            "outputSizeBytes": output_bytes,
            "inputTokens": self._usage.input_tokens if reported else None,
            "outputTokens": self._usage.output_tokens if reported else None,
            "modelCallCount": len(self._model_calls),
            "provider": self._active[1] if self._active else None,
            "model": self._active[2] if self._active else None,
            "fallback": self._fallback,
        }

    # ------------------------------------------------------- model routing
    def _build(self, provider_name: str) -> tuple[Provider, str]:
        key = (self.req.credentials or {}).get(provider_name)
        if key:
            return self.provider_factory(provider_name, self.settings, api_key=key), "user"  # type: ignore[call-arg]
        return self.provider_factory(provider_name, self.settings), "server"

    def _can_fallback(self) -> bool:
        return self._next_fallback() is not None

    def _next_fallback(self) -> RoutingTarget | None:
        """The first configured backup this run has not used. Each model gets one turn."""
        routing = self.req.routing
        if not routing or not self._active:
            return None
        used = self._tried | {(self._active[1], self._active[2])}
        return next((t for t in (routing.fallback, routing.secondFallback) if t and (t.provider, t.model) not in used), None)

    def _switch_to_fallback(self, exc: ProviderError) -> None:
        fb = self._next_fallback()
        if fb is None:
            raise exc
        current = self._active
        if current:
            self._tried.add((current[1], current[2]))
        try:
            adapter, source = self._build(fb.provider)
        except ProviderError as inner:
            self.log("ERROR", "provider_fallback_failed",
                     f"Fallback to {LABELS.get(fb.provider, fb.provider)} is not possible: {inner.message}",
                     {"reason": inner.code})
            self._tried.add((fb.provider, fb.model))
            return self._switch_to_fallback(exc)
        from_provider = current[1] if current else None
        from_model = current[2] if current else None
        self._fallback = {"fromProvider": from_provider, "fromModel": from_model, "reason": exc.code,
                          "toProvider": fb.provider, "toModel": fb.model}
        self.log("WARN", "provider_fallback",
                 f"{LABELS.get(from_provider or '', from_provider)} failed ({exc.code}); "
                 f"continuing with {LABELS.get(fb.provider, fb.provider)} {fb.model}",
                 dict(self._fallback))
        self._active = (adapter, adapter.name if adapter.simulated else fb.provider, fb.model, source)

    def _record_call(self, index: int, attempt: int, started: float, response: ProviderResponse | None,
                     error: ProviderError | None) -> None:
        adapter, provider, model, source = self._active  # type: ignore[misc]
        usage = response.usage if response else Usage()
        call = {
            "index": len(self._model_calls),
            "turn": index,
            "attempt": attempt,
            "provider": provider,
            "model": model,
            "requestedProvider": self._requested[0] if self._requested else provider,
            "requestedModel": self._requested[1] if self._requested else model,
            "fallbackReason": self._fallback["reason"] if self._fallback else None,
            "credentialSource": source,
            "simulated": adapter.simulated,
            "status": "completed" if response else "failed",
            "errorCode": error.code if error else None,
            "inputTokens": usage.input_tokens,
            "outputTokens": usage.output_tokens,
            "totalTokens": usage.total_tokens,
            "durationMs": (response.duration_ms if response and response.duration_ms is not None
                           else int((time.monotonic() - started) * 1000)),
            "providerRequestId": (response.request_id or None) if response else None,
            "finishReason": response.finish_reason if response else None,
            "streamed": bool(response and response.streamed),
        }
        self._model_calls.append(call)
        if source == "server" and not adapter.simulated:
            record_call(provider, model, call["status"], call["errorCode"])
        self._emit({"type": "model_call", "call": call})

    async def _call_model(self, turn: int, messages: list[ChatMessage], specs: list[dict[str, Any]]) -> ProviderResponse:
        cfg = self.req.version.modelConfig
        stream = self.req.routing.stream if self.req.routing else False
        attempt = 0
        while True:
            self._check_cancel()
            adapter, provider, model, source = self._active  # type: ignore[misc]
            offered = specs if adapter.supports_tools else []
            if specs and not offered:
                self.log("WARN", "tools_not_offered", f"{LABELS.get(provider, provider)} adapter does not support tool calls",
                         {"tools": [t["name"] for t in specs]})
            self.log("INFO", "provider_request", f"Calling {LABELS.get(provider, provider)} model {model}",
                     {"provider": provider, "model": model, "messages": len(messages), "tools": len(offered),
                      "credentialSource": source, "attempt": attempt + 1})
            started = time.monotonic()
            last_sign = [started]
            on_delta = None
            if stream:
                call_index = len(self._model_calls)

                def on_delta(text: str, _i: int = call_index, _sign: list[float] = last_sign) -> None:
                    _sign[0] = time.monotonic()
                    self._emit({"type": "delta", "callIndex": _i, "text": redact_text(text)})
            try:
                call = adapter.complete(
                    model=model, system=compose_system_prompt(self.req.version, bool(offered)), messages=messages, tools=offered,
                    temperature=cfg.temperature, max_tokens=cfg.maxTokens, on_delta=on_delta,
                )
                # Only with the platform's own keys: with a person's key a second request could bill them twice.
                if stream and source == "server" and self._can_fallback():
                    call = self._unless_silent(call, last_sign)
                response = await self._guard(call)
            except ProviderError as exc:
                self._record_call(turn, attempt + 1, started, None, exc)
                remaining = self.timeout_s - (time.monotonic() - self._started)
                if exc.code == "STREAM_INTERRUPTED" and stream and remaining > 2:
                    # Half an answer is no answer. Ask once more, this time for the whole reply at once.
                    stream = False
                    attempt += 1
                    self.log("WARN", "provider_retry",
                             f"The {LABELS.get(provider, provider)} stream stopped early; asking for the full answer again",
                             {"reason": exc.code})
                    continue
                if exc.retryable and exc.fallback_safe and attempt < self.settings.engine_provider_max_retries:
                    cap = self.settings.engine_provider_retry_cap_s
                    delay = exc.retry_after_s if exc.retry_after_s is not None else min(2 ** attempt, cap)
                    # Waiting is worth it only when no other model can answer now. Retrying
                    # sooner than the provider allows would only be refused again.
                    too_long = delay > min(cap, self.settings.engine_provider_wait_before_fallback_s) and self._can_fallback()
                    if not too_long and remaining > delay + 2:
                        attempt += 1
                        self.log("WARN", "provider_retry",
                                 f"{exc.code}; retrying {LABELS.get(provider, provider)} in {delay:g} s "
                                 f"({attempt}/{self.settings.engine_provider_max_retries})", {"reason": exc.code})
                        await self._guard(asyncio.sleep(delay))
                        continue
                if exc.fallback_safe and self._can_fallback():
                    self._switch_to_fallback(exc)
                    attempt = 0
                    continue
                raise
            self._record_call(turn, attempt + 1, started, response, None)
            return response

    async def _run(self) -> None:
        req = self.req
        cfg = req.version.modelConfig

        # 1. Validate configuration, provider and tool grants.
        self.step_start("Validate configuration", "validation")
        if req.routing:
            provider_name, model = req.routing.provider, req.routing.model
        else:
            provider_name = normalise_provider(cfg.modelProvider)
            model = resolve_model(cfg.modelProvider, cfg.modelVariant)
        self._requested = (provider_name, model)
        try:
            adapter, source = self._build(provider_name)
            # The mock adapter is reported as itself, never as the requested provider.
            self._active = (adapter, adapter.name if adapter.simulated else provider_name, model, source)
        except ProviderError as exc:
            # No usable key for the requested provider: a fallback is safe because nothing was sent.
            self._active = (None, provider_name, model, "none")  # type: ignore[assignment]
            if not (exc.fallback_safe and self._can_fallback()):
                raise
            self._switch_to_fallback(exc)
        usable, unavailable = resolve_grants([t.toolKey for t in req.tools])
        if unavailable:
            self.log("WARN", "tools_unavailable",
                     "Some enabled tools are not supported by this runtime and were not made available",
                     {"tools": unavailable})
        active = self._active
        self.step_end(metadata={"provider": active[1], "model": active[2], "tools": list(usable),
                                "simulated": active[0].simulated, "credentialSource": active[3],
                                "requestedProvider": provider_name, "requestedModel": model})
        if active[0].simulated:
            self.log("WARN", "mock_provider", "Development mock provider: responses are not real model output")

        user_text = req.input.message
        if req.input.context:
            user_text += "\n\nContext:\n" + json.dumps(req.input.context, ensure_ascii=False)[:10_000]
        messages = [ChatMessage(role="user", content=user_text)]
        specs = [t.spec() for t in usable.values()]
        final_text: str | None = None
        turn = 0

        # 2. Model / tool loop.
        asked_again = False
        while final_text is None:
            self._check_cancel()
            turn += 1
            self.step_start(f"Model call {turn}", "llm")
            response = await self._call_model(turn, messages, specs)
            self._add_usage(response.usage)
            self.step_end(metadata={
                "provider": self._active[1],  # type: ignore[index]
                "model": self._active[2],  # type: ignore[index]
                "toolCalls": len(response.tool_calls),
                "inputTokens": response.usage.input_tokens,
                "outputTokens": response.usage.output_tokens,
                "finishReason": response.finish_reason,
            })
            if not response.tool_calls:
                final_text = response.text or ""
                if not final_text.strip():
                    # Shown, not hidden: e.g. a reasoning model spent its whole output budget thinking.
                    hint = (" The output limit was reached; raise Max tokens for this agent."
                            if response.finish_reason in ("length", "max_tokens", "MAX_TOKENS") else "")
                    self.log("WARN", "empty_completion", f"The model returned no text.{hint}",
                             {"finishReason": response.finish_reason})
                    if not asked_again and not hint:
                        asked_again, final_text = True, None
                        continue
                    # Nothing to hand over, so the run fails and a paid run is not charged.
                    raise RunFailed("EMPTY_ANSWER", f"The model returned no answer.{hint}", retryable=True)
                break
            messages.append(ChatMessage(role="assistant", content=response.text or "", tool_calls=response.tool_calls,
                                        raw=response.raw_assistant, raw_provider=self._active[1]))  # type: ignore[index]
            for call in response.tool_calls:
                self._check_cancel()
                if self._tool_calls >= self.max_tool_calls:
                    raise RunFailed("TOOL_CALL_LIMIT_EXCEEDED",
                                    f"Execution exceeded the tool call limit ({self.max_tool_calls})")
                self._tool_calls += 1
                self.step_start(f"Tool: {call.name}"[:120], "tool")
                tool = usable.get(call.name)
                if tool is None:
                    self.log("WARN", "tool_rejected", "Model requested a tool that is not permitted",
                             {"tool": call.name[:64]})
                    self.step_end("failed", metadata={"tool": call.name[:64]},
                                  error={"code": "TOOL_NOT_PERMITTED", "message": "Tool is not permitted"})
                    content = "Error: this tool is not available to this agent."
                else:
                    try:
                        self.log("INFO", "tool_started", f"{tool.name} started", {"tool": tool.key})
                        content = await self._guard(invoke(tool, call.arguments))
                        self.log("INFO", "tool_completed", f"{tool.name} completed", {"tool": tool.key})
                        self.step_end(metadata={"tool": tool.key, "outputChars": len(content)})
                    except ToolError as exc:
                        self.log("WARN", "tool_failed", f"{tool.name} failed: {exc.message}", {"tool": tool.key})
                        self.step_end("failed", metadata={"tool": tool.key},
                                      error={"code": exc.code, "message": exc.message})
                        content = f"Error: {exc.message}"
                messages.append(ChatMessage(role="tool", content=content, tool_call_id=call.id, tool_name=call.name))

        # 3. Output.
        self._check_cancel()
        self.step_start("Prepare result", "output")
        text = redact_text(final_text)
        truncated = len(text) > self.max_output
        if truncated:
            text = text[: self.max_output]
            self.log("WARN", "output_truncated", f"Output truncated to {self.max_output} characters")
        fmt = (cfg.responseFormat or "markdown").strip().lower()
        filename, mime = FORMATS.get(fmt, ("response.txt", "text/plain"))
        if mime == "application/json":
            try:
                json.loads(text)
            except ValueError:
                filename, mime = "response.txt", "text/plain"
                self.log("WARN", "output_not_json", "Response format is JSON but the output is not valid JSON")
        output_bytes = len(text.encode("utf-8"))
        self.step_end(metadata={"outputChars": len(text), "truncated": truncated})
        self._emit({
            "type": "result",
            "status": "completed",
            "output": {"text": text, "format": fmt, "truncated": truncated},
            "provider": {
                "name": self._active[1],  # type: ignore[index]
                "model": self._active[2],  # type: ignore[index]
                "simulated": self._active[0].simulated,  # type: ignore[index]
                "credentialSource": self._active[3],  # type: ignore[index]
                "requested": {"name": self._requested[0], "model": self._requested[1]} if self._requested else None,
                "fallback": self._fallback,
            },
            "modelCalls": self._model_calls,
            "unavailableTools": unavailable,
            "artifacts": [{"filename": filename, "mimeType": mime, "content": text}] if text else [],
            "metrics": self._metrics(output_bytes),
        })
