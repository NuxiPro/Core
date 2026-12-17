FROM debian:trixie-slim@sha256:8aa5a7bf5a1955bddbe7d74fcdd0b91ab30e74362a8b73af672b0481b35b44a0 AS builder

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

FROM debian:trixie-slim@sha256:8aa5a7bf5a1955bddbe7d74fcdd0b91ab30e74362a8b73af672b0481b35b44a0 AS runtime

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --gid 10001 --no-create-home --shell /usr/sbin/nologin app 2>/dev/null \
    || useradd --system --uid 10001 --no-create-home --shell /usr/sbin/nologin app

COPY --from=builder --chown=10001:10001 /root/.bun/bin/bun /usr/local/bin/bun

WORKDIR /app

COPY --chown=10001:10001 --from=builder /app/package.json ./
COPY --chown=10001:10001 --from=builder /app/node_modules ./node_modules
COPY --chown=10001:10001 --from=builder /app/app/backend ./app/backend
COPY --chown=10001:10001 --from=builder /app/packages ./packages

WORKDIR /app/app/backend

ENV NODE_ENV=production
USER 10001:10001
EXPOSE 8080

# Why: liveness probe for Docker/Netdata — bun is the only HTTP client in this
# image (no curl), and it reads PORT at runtime so the probe follows the env.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD bun -e 'fetch(`http://127.0.0.1:${process.env.PORT||8080}/health`).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))'

CMD ["bun", "run", "start"]
