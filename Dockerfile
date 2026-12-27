FROM node:24-alpine AS base
RUN apk upgrade --no-cache

FROM base AS deps
WORKDIR /app
RUN npm install -g pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY worker/package.json worker/
COPY sdk/package.json sdk/
COPY mcp/package.json mcp/
RUN pnpm install --frozen-lockfile

FROM deps AS checker
COPY deploy ./deploy
COPY shared ./shared
COPY extensions ./extensions
USER node
CMD ["node","deploy/check.mjs"]

FROM base AS queue
WORKDIR /app
COPY worker/package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY LICENSE ./
COPY deploy ./deploy
COPY codec ./codec
COPY shared ./shared
COPY extensions ./extensions
COPY server ./server
COPY worker ./worker
RUN mkdir -p .data && chown node:node .data
ENV NODE_ENV=production LITA_VALIDATE=1
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /root/.npm
USER node
CMD ["node","--import","./deploy/load.mjs","worker/index.mjs"]

FROM deps AS build
COPY . .
RUN pnpm run build:server

FROM base AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 LITA_VALIDATE=1
RUN mkdir -p .data .backups .rotations && chown node:node .data .backups .rotations
COPY --from=build --chown=node:node /app/.output ./.output
COPY deploy/load.mjs ./deploy/load.mjs
COPY LICENSE ./
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
USER node
EXPOSE 3000
CMD ["node","--import","./deploy/load.mjs",".output/server/index.mjs"]
