#!/bin/sh
# YouTube changes often: try to get the newest yt-dlp on every start (never blocks startup)
python3 -m pip install --user -U --no-cache-dir --break-system-packages "yt-dlp[default]" >/dev/null 2>&1 &
export PATH="$HOME/.local/bin:$PATH"
exec node server.js
