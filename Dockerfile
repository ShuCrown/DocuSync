# ============================================================
# DocuSync API — Node.js Docker image
# ============================================================
# Replaces the Cloudflare Worker with a standard Node.js server.
# Uses tsx to run TypeScript directly (no build step for backend).
# ============================================================

# node:24 provides the built-in node:sqlite module used by the D1 shim
FROM node:24-alpine

WORKDIR /app

# Install production dependencies (tsx, @hono/node-server)
COPY worker/package.json worker/package-lock.json ./
RUN npm ci --omit=dev

# Copy worker source (shims + entry + original index.ts)
COPY worker/src ./src

EXPOSE 3000

ENV NODE_ENV=production
ENV DB_PATH=/data/db/docusync.sqlite
ENV FILES_DIR=/data/files

VOLUME ["/data"]

CMD ["npx", "tsx", "src/entry.node.ts"]
