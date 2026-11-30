#!/usr/bin/env bash
# Read-only: is the instance on this port ours, up, current, and answering both halves?
# Usage: doctor.sh [port]
source "$(dirname "$0")/common.sh"
fail=0
ok()  { echo "ok    $*"; }
bad() { echo "FAIL  $*"; fail=1; }

[[ -f "$PID_FILE" ]] || { echo "FAIL  no pid file at $PID_FILE: not started by launch.sh"; exit 1; }
pid="$(cat "$PID_FILE")"
kill -0 "$pid" 2>/dev/null && ok "server pid $pid alive" || bad "server pid $pid is gone (see $LOG_FILE)"

owner="$(lsof -nP -t -iTCP:"$PORT" -sTCP:LISTEN 2>/dev/null | head -1 || true)"
[[ "$owner" == "$pid" ]] && ok "port $PORT owned by our pid" || bad "port $PORT owned by '${owner:-nobody}', not $pid"

grep -q "Profiles in memory" "$LOG_FILE" && ok "memory profile store (no database)" || bad "server not started with --memory"

html="$(curl -fsS "$URL/" 2>/dev/null || true)"
[[ "$html" == *'<div id="root">'* ]] && ok "GET / serves the built client" || bad "GET / did not serve client/dist/index.html"

hs="$(curl -fsS "$URL/socket.io/?EIO=4&transport=polling" 2>/dev/null || true)"
[[ "$hs" == 0\{*\"sid\"* ]] && ok "socket.io handshake answers" || bad "socket.io handshake failed: ${hs:0:80}"

built="$(cat "$RUN_DIR/build.rev" 2>/dev/null || echo '?')"
head="$(git -C "$REPO" rev-parse --short HEAD)"
newer="$(find "$REPO/client/src" "$REPO/shared/src" -newer "$RUN_DIR/build.rev" -type f | head -3)"
if [[ "$built" == "$head" && -z "$newer" ]]; then ok "client built from HEAD $head with current sources"
else bad "client is stale (built $built, HEAD $head; changed since build: ${newer:-none}) — cleanup + launch again"; fi

if (( fail )); then echo "doctor: NOT worth driving"; exit 1; fi
echo "doctor: healthy — $URL"
