FROM node:24-bookworm-slim AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
FROM deps AS checker
COPY deploy ./deploy
COPY shared ./shared
COPY extensions ./extensions
USER node
CMD ["node","deploy/check.mjs"]
FROM deps AS build
COPY . .
RUN npm run build:server
FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 LITA_VALIDATE=1
RUN mkdir -p .data && chown node:node .data
COPY --from=build --chown=node:node /app/.output ./.output
COPY deploy/load.mjs ./deploy/load.mjs
USER node
EXPOSE 3000
CMD ["node","--import","./deploy/load.mjs",".output/server/index.mjs"]
