# One container for the free hosting plan: API, worker and execution engine.
# The engine listens on 127.0.0.1 only, so it stays unreachable from outside.
# See docs/DEPLOYMENT.md.
FROM node:22-bookworm-slim AS build
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci
COPY backend/tsconfig.json ./
COPY backend/src ./src
RUN npm run build && cp src/modules/ai/provider_models.seed.json dist/modules/ai/ && npm prune --omit=dev

FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY ai-engine/requirements.txt ai-engine/
RUN python3 -m venv /app/ai-engine/.venv && /app/ai-engine/.venv/bin/pip install --no-cache-dir -r ai-engine/requirements.txt
COPY ai-engine/app ai-engine/app
COPY infrastructure/database infrastructure/database
COPY --from=build /app/backend/package.json backend/package.json
COPY --from=build /app/backend/node_modules backend/node_modules
COPY --from=build /app/backend/dist backend/dist
COPY scripts/start-hosted.mjs scripts/
RUN mkdir -p backend/var && chown -R node:node backend/var
ENV NODE_ENV=production APP_ENV=production PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
USER node
EXPOSE 4000
CMD ["node", "scripts/start-hosted.mjs"]
