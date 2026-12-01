# ---------- 1. install deps ----------
FROM node:22-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---------- 2. build Next.js ----------
FROM node:22-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---------- 3. runtime: Node + yt-dlp + ffmpeg ----------
FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=10000 \
    YTDLP_JS_RUNTIME=node WORK_DIR=/tmp/tubefield PIP_BREAK_SYSTEM_PACKAGES=1

RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg python3 python3-pip ca-certificates \
 && pip3 install --no-cache-dir "yt-dlp[default]" \
 && rm -rf /var/lib/apt/lists/* \
 && yt-dlp --version

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
COPY docker-start.sh ./
RUN chmod +x docker-start.sh && mkdir -p /tmp/tubefield && chown -R node:node /app /tmp/tubefield

USER node
EXPOSE 10000
CMD ["./docker-start.sh"]
