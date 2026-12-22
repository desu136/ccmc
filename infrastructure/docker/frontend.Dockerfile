# Build stage
FROM node:24-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY shared/contracts/package.json ./shared/contracts/
COPY frontend/package.json ./frontend/

RUN npm ci --workspace=@cafeteria/contracts --workspace=@cafeteria/frontend --include-workspace-root=false

COPY shared/contracts ./shared/contracts
COPY frontend ./frontend

ARG BACKEND_INTERNAL_URL=http://backend:4000
ENV BACKEND_INTERNAL_URL=$BACKEND_INTERNAL_URL

RUN npm run build --workspace=@cafeteria/contracts
RUN npm run build --workspace=@cafeteria/frontend

# Runtime stage
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/shared/contracts ./shared/contracts
COPY --from=builder /app/frontend ./frontend

EXPOSE 3000
CMD ["npm", "run", "start", "--workspace=@cafeteria/frontend"]
