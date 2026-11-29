FROM debian:trixie-slim AS builder

RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    ca-certificates \
    unzip \
    && rm -rf /var/lib/apt/lists/*

RUN curl -fsSL https://bun.com/install | bash

ENV PATH="/root/.bun/bin:$PATH"

WORKDIR /app

COPY package.json bun.lock ./
COPY packages/ ./packages/
COPY app/backend/package.json ./app/backend/

RUN bun install --frozen-lockfile --production

COPY app/backend/ ./app/backend/

FROM debian:trixie-slim AS runtime

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --shell /usr/sbin/nologin app

COPY --from=builder /root/.bun/bin/bun /usr/local/bin/bun

WORKDIR /app
COPY --from=builder /app ./

WORKDIR /app/app/backend

ENV NODE_ENV=production
USER app
EXPOSE 8080

CMD ["bun", "run", "server.ts"]
