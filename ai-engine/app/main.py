from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.api.execution_routes import router as execution_router
from app.api.routes import router as api_router
from app.config import get_settings

app = FastAPI(
    title="AgentForge AI Execution Engine",
    version="0.2.0",
    description="Isolated execution service. Runs validated agent_chat executions for the AgentForge backend; "
    "never executes user-supplied code.",
    docs_url=None if get_settings().app_env == "production" else "/docs",
    redoc_url=None,
)


@app.middleware("http")
async def limit_body_size(request: Request, call_next):  # type: ignore[no-untyped-def]
    length = request.headers.get("content-length")
    limit = get_settings().engine_max_request_bytes
    if length and length.isdigit() and int(length) > limit:
        return JSONResponse(status_code=413, content={"error": {"code": "PAYLOAD_TOO_LARGE", "message": "Payload too large"}})
    return await call_next(request)


@app.exception_handler(Exception)
async def unhandled(_: Request, __: Exception) -> JSONResponse:
    # Never return stack traces or internal details.
    return JSONResponse(status_code=500, content={"error": {"code": "ENGINE_ERROR", "message": "Internal engine error"}})


app.include_router(api_router)
app.include_router(execution_router)


@app.get("/")
async def root() -> dict[str, str]:
    return {"service": "agentforge-ai-engine", "status": "running", "health": "/health"}
