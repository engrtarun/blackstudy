FROM node:24-bookworm-slim

# yt-dlp's release asset is a Python zipapp, not a static binary. The slim Node
# image has no Python, so install it explicitly. The final `yt-dlp --version`
# makes the build fail here instead of surfacing as a 503 health check.
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl ffmpeg python3 \
  && rm -rf /var/lib/apt/lists/* \
  && curl -fsSL https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp \
    -o /usr/local/bin/yt-dlp \
  && chmod +x /usr/local/bin/yt-dlp \
  && yt-dlp --version

WORKDIR /app
COPY lib.mjs server.mjs package.json ./

ENV PORT=8080
EXPOSE 8080
USER node

CMD ["node", "server.mjs"]
