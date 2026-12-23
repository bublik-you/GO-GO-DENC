FROM node:24-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN --mount=type=secret,id=npm_ca \
    if [ -f /run/secrets/npm_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/npm_ca; fi; \
    npm ci --no-audit --no-fund --fetch-retries=1

FROM deps AS build
COPY . .
RUN npm run build && npm prune --offline --omit=dev --no-audit --no-fund

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8788
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/server ./server
COPY --from=build --chown=node:node /app/src/wind-knowledge/data ./src/wind-knowledge/data
COPY --from=build --chown=node:node /app/src/wind/mvp/plans.json ./src/wind/mvp/plans.json
COPY --from=build --chown=node:node /app/src/wind/course/education.config.json /app/src/wind/course/route.mjs ./src/wind/course/
COPY --from=build --chown=node:node /app/src/wind/course/library/approved.json ./src/wind/course/library/approved.json
USER node
EXPOSE 8788
CMD ["node", "server/mvp.mjs"]
