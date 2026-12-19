# Lazy AI in one container: the web phone, the API and the webhooks.
FROM node:22-slim
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ENV HOST=0.0.0.0 PORT=8790 TRUST_PROXY=1 NODE_ENV=production OPENUI_TELEMETRY_DISABLED=1
EXPOSE 8790
CMD ["pnpm", "start"]
