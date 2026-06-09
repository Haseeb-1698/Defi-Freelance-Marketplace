FROM node:20-alpine AS builder
WORKDIR /app
COPY backend/package.json ./
RUN npm install --legacy-peer-deps
COPY backend/ .
COPY contracts/artifacts ./contracts/artifacts
RUN npx prisma generate && npm run build

FROM node:20-slim
RUN apt-get update -y && apt-get install -y openssl curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/contracts ./contracts
COPY backend/prisma ./prisma
COPY backend/package.json ./
COPY backend/docker-entrypoint.sh /docker-entrypoint.sh
RUN chmod +x /docker-entrypoint.sh
EXPOSE 4000
ENTRYPOINT ["/docker-entrypoint.sh"]
