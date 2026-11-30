# Sourced by launch.sh, doctor.sh and cleanup.sh. Not run on its own.
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
PORT="${1:-${YANIV_VERIFY_PORT:-3100}}"
ROOT="${TMPDIR:-/tmp}"
ROOT="${ROOT%/}/yaniv-verify"
RUN_DIR="$ROOT/run-$PORT"          # pid + server log; removed by cleanup.sh
EVIDENCE_ROOT="$ROOT/evidence"     # proof artifacts; cleanup.sh never touches it
PID_FILE="$RUN_DIR/server.pid"
LOG_FILE="$RUN_DIR/server.log"
URL="http://localhost:$PORT"
