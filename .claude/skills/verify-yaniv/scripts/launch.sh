#!/usr/bin/env bash
# Build the client and start an isolated, in-memory Yaniv server that serves it.
# Usage: launch.sh [port]   (default 3100; never 3000, which is the developer's own)
source "$(dirname "$0")/common.sh"

if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
  echo "already running: pid $(cat "$PID_FILE") on $URL (run cleanup.sh $PORT first)" >&2; exit 1
fi
if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "port $PORT is held by a process this skill did not start:" >&2
  lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >&2; exit 1
fi

mkdir -p "$RUN_DIR" "$EVIDENCE_ROOT"
echo "building client (npm run build) ..."
(cd "$REPO" && npm run build >"$RUN_DIR/build.log" 2>&1) || { echo "build failed, see $RUN_DIR/build.log" >&2; exit 1; }
git -C "$REPO" rev-parse --short HEAD >"$RUN_DIR/build.rev"
git -C "$REPO" status --porcelain -- client shared >"$RUN_DIR/build.dirty"

# node directly rather than `npm run serve:memory`, so the pid we record is the server's own.
cd "$REPO/server"
PORT="$PORT" nohup node src/index.ts --memory >"$LOG_FILE" 2>&1 &
echo $! >"$PID_FILE"

for _ in $(seq 1 100); do
  if grep -q "Yaniv server listening" "$LOG_FILE" 2>/dev/null; then
    echo "ready: $URL  (pid $(cat "$PID_FILE"), log $LOG_FILE)"
    echo "evidence dir: $EVIDENCE_ROOT"
    exit 0
  fi
  kill -0 "$(cat "$PID_FILE")" 2>/dev/null || break
  sleep 0.1
done
echo "server did not become ready; log follows" >&2; cat "$LOG_FILE" >&2; exit 1
