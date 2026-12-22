# Build stage
FROM node:24-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY shared/contracts/package.json ./shared/contracts/
COPY backend/package.json ./backend/

RUN npm ci --workspace=@cafeteria/contracts --workspace=@cafeteria/backend --include-workspace-root=false

COPY shared/contracts ./shared/contracts
COPY backend ./backend

RUN npm run build --workspace=@cafeteria/contracts
RUN DATABASE_URL="postgresql://placeholder:placeholder@127.0.0.1:5433/placeholder" npm run db:generate --workspace=@cafeteria/backend
RUN npm run build --workspace=@cafeteria/backend

# Runtime stage
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000
ENV HOST=0.0.0.0
ENV TRUST_PROXY=1

COPY package.json package-lock.json ./
COPY shared/contracts/package.json ./shared/contracts/
COPY backend/package.json ./backend/
RUN npm ci --omit=dev --workspace=@cafeteria/contracts --workspace=@cafeteria/backend --include-workspace-root=false

COPY --from=builder /app/shared/contracts/dist ./shared/contracts/dist
COPY --from=builder /app/backend/dist ./backend/dist
COPY --from=builder /app/backend/src/generated ./backend/src/generated
COPY --from=builder /app/backend/prisma ./backend/prisma
COPY --from=builder /app/backend/prisma.config.ts ./backend/prisma.config.ts

EXPOSE 4000
CMD ["node", "backend/dist/server.js"]
