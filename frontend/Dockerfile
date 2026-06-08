# syntax=docker/dockerfile:1

# ---- deps: install node_modules from the lockfile ----
FROM node:20-alpine AS deps
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack prepare pnpm@9.12.1 --activate && pnpm install --frozen-lockfile

# ---- builder: produce the Next.js standalone output ----
FROM node:20-alpine AS builder
RUN corepack enable
WORKDIR /app

# NEXT_PUBLIC_* values are inlined into the client bundle at build time. The
# browser runs on the host, so it reaches the backend on the published port.
ARG NEXT_PUBLIC_API_URL=http://localhost:8000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_TELEMETRY_DISABLED=1

COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN corepack prepare pnpm@9.12.1 --activate && pnpm build

# ---- runner: minimal image with only the standalone server + static assets ----
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN apk add --no-cache curl \
    && addgroup -g 1001 nodejs \
    && adduser -u 1001 -G nodejs -S nextjs

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
    CMD curl -fsS http://localhost:3000 || exit 1

CMD ["node", "server.js"]
