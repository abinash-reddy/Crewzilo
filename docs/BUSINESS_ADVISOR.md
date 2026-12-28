# Business advisor ("Find my agents")

A person describes their business in their own words and gets the agents that
suit it, a first task for each one, and the price of every run.

- Page: `/app/advisor` (`src/features/advisor/`).
- API: `POST /api/v1/advisor/suggest` with `{ "business": "15 to 2,000 characters" }`.
  Sign-in required, 8 requests a minute per caller (`ADVISOR_RATE_MAX`).
- Code: `backend/src/modules/advisor/`.

## How a suggestion is made

1. The API reads the published, public, non-test agents from the database.
2. The engine asks the default model to choose from that list and to say why
   each one fits. The business text is treated as data, not as instructions.
3. The API keeps only agents that are really in the list. Names and prices come
   from the database, never from the model.
4. If nothing covers part of the work, the model may propose one custom agent.
   It can use only the tools in `CUSTOM_AGENT_TOOLS`, which need no key. Nothing
   is created until the person presses the button.

If the model cannot answer (no key, limit reached, engine off), the API matches
words instead and returns `source: "keywords"`; the page says so.

Choosing an agent opens Run agent with the suggested task filled in. A priced
agent asks for payment as usual, see `PAID_RUNS_AND_AGENT_TEAMS.md`.

## Tests

`backend/tests/advisor.test.ts`, `tests/frontend/advisor.test.mjs`,
`tests/e2e/advisor.spec.ts`.
