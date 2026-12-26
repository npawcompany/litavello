FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY factory.mjs http.mjs ./
USER node
CMD ["node","http.mjs"]
