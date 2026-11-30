#!/usr/bin/env bash
# Stop the server launch.sh started on this port and remove its run dir. Never kills by
# name, never touches the evidence dir.
# Usage: cleanup.sh [port]
source "$(dirname "$0")/common.sh"
# Every player's Chrome browser.mjs started: each is its own process group, so the
# helpers die with it.
for f in "$RUN_DIR"/chrome-*.pid; do
  [[ -f "$f" ]] || continue
  cpid="$(cat "$f")"
  if kill -0 "$cpid" 2>/dev/null; then kill -- "-$cpid" 2>/dev/null || kill "$cpid"; echo "stopped chrome pid $cpid ($(basename "$f" .pid))"; fi
done
if [[ -f "$PID_FILE" ]]; then
  pid="$(cat "$PID_FILE")"
  if kill -0 "$pid" 2>/dev/null; then
    kill "$pid"
    for _ in $(seq 1 50); do kill -0 "$pid" 2>/dev/null || break; sleep 0.1; done
    kill -0 "$pid" 2>/dev/null && kill -9 "$pid"
    echo "stopped pid $pid"
  else
    echo "pid $pid already gone"
  fi
else
  echo "no pid file for port $PORT; nothing of ours to stop"
fi
rm -rf "$RUN_DIR"
echo "evidence kept at $EVIDENCE_ROOT"
