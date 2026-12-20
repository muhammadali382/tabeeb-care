FROM node:25-bookworm-slim AS dependencies
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund

FROM dependencies AS migration
ENV NODE_ENV=production
COPY tsconfig.json ./
COPY migrations ./migrations
COPY scripts/migrate.ts ./scripts/
COPY src/server/db/client.ts src/server/db/migrate.ts ./src/server/db/
USER node
ENTRYPOINT ["npm", "run", "db:migrate"]

FROM dependencies AS build
COPY . .
RUN npm run build

FROM dependencies AS production-dependencies
RUN npm prune --omit=dev --ignore-scripts --no-audit --no-fund

FROM node:25-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=production-dependencies /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/package.json /app/next.config.mjs ./
USER node
EXPOSE 3000
CMD ["npm", "start"]
