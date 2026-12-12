FROM debian:trixie-slim AS builder

RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    ca-certificates \
    unzip \
    && rm -rf /var/lib/apt/lists/*

RUN curl -fsSL https://bun.com/install | bash

ENV PATH="/root/.bun/bin:$PATH"

WORKDIR /app

COPY app/backend/package.json ./app/backend/
COPY packages/ ./packages/
RUN printf '{"name":"center","private":true,"workspaces":["app/backend"]}\n' > package.json

RUN bun install --production --omit=peer

COPY app/backend/ ./app/backend/

FROM debian:trixie-slim AS runtime

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --no-create-home --shell /usr/sbin/nologin app

COPY --from=builder /root/.bun/bin/bun /usr/local/bin/bun

WORKDIR /app

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/app/backend ./app/backend
COPY --from=builder /app/packages ./packages

WORKDIR /app/app/backend

ENV NODE_ENV=production
USER 10001:10001
EXPOSE 8080

CMD ["bun", "run", "start"]
