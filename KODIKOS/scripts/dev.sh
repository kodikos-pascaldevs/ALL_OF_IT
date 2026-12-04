#!/usr/bin/env bash
# Start / stop / check the SmartStock Agro demo (backend + frontend).
# Usage: scripts/dev.sh [start|stop|status|logs]
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUN_DIR="${TMPDIR:-/tmp}/smartstock"
BACKEND_PORT="${BACKEND_PORT:-8000}"
FRONTEND_PORT="${FRONTEND_PORT:-5173}"
mkdir -p "$RUN_DIR"

backend_pid_file="$RUN_DIR/backend.pid"
frontend_pid_file="$RUN_DIR/frontend.pid"
backend_log="$RUN_DIR/backend.log"
frontend_log="$RUN_DIR/frontend.log"

is_running() { [ -f "$1" ] && kill -0 "$(cat "$1")" 2>/dev/null; }

start() {
  if [ ! -x "$ROOT/backend/.venv/bin/uvicorn" ]; then
    echo "Creating backend virtualenv and installing requirements..."
    python3 -m venv "$ROOT/backend/.venv"
    "$ROOT/backend/.venv/bin/pip" install --quiet --upgrade pip
    "$ROOT/backend/.venv/bin/pip" install --quiet -r "$ROOT/backend/requirements.txt"
  fi

  if is_running "$backend_pid_file"; then
    echo "backend already running (pid $(cat "$backend_pid_file"))"
  else
    ( cd "$ROOT/backend" && nohup .venv/bin/uvicorn main:app \
        --host 127.0.0.1 --port "$BACKEND_PORT" > "$backend_log" 2>&1 & echo $! > "$backend_pid_file" )
    echo "backend  → http://127.0.0.1:$BACKEND_PORT  (log: $backend_log)"
  fi

  if [ ! -d "$ROOT/frontend/node_modules" ]; then
    echo "Installing frontend dependencies..."
    ( cd "$ROOT/frontend" && npm install )
  fi

  if is_running "$frontend_pid_file"; then
    echo "frontend already running (pid $(cat "$frontend_pid_file"))"
  else
    ( cd "$ROOT/frontend" && nohup npm run dev -- --host 127.0.0.1 \
        --port "$FRONTEND_PORT" > "$frontend_log" 2>&1 & echo $! > "$frontend_pid_file" )
    echo "frontend → http://127.0.0.1:$FRONTEND_PORT  (log: $frontend_log)"
  fi

  # Wait for the API to answer, max ~15s.
  for _ in $(seq 1 30); do
    if curl -sS --max-time 1 "http://127.0.0.1:$BACKEND_PORT/api/health" >/dev/null 2>&1; then
      echo "api ready: $(curl -sS --max-time 2 "http://127.0.0.1:$BACKEND_PORT/api/health")"
      return 0
    fi
    sleep 0.5
  done
  echo "WARNING: API did not answer on port $BACKEND_PORT. Check $backend_log" >&2
  return 1
}

stop() {
  for name in frontend backend; do
    pid_file="$RUN_DIR/$name.pid"
    if is_running "$pid_file"; then
      # Kill the process group so npm/vite children go too.
      kill -- "-$(ps -o pgid= -p "$(cat "$pid_file")" | tr -d ' ')" 2>/dev/null || kill "$(cat "$pid_file")" 2>/dev/null || true
      echo "stopped $name"
    fi
    rm -f "$pid_file"
  done
}

status() {
  for name in backend frontend; do
    pid_file="$RUN_DIR/$name.pid"
    if is_running "$pid_file"; then
      echo "$name: running (pid $(cat "$pid_file"))"
    else
      echo "$name: stopped"
    fi
  done
  curl -sS --max-time 2 "http://127.0.0.1:$BACKEND_PORT/api/health" 2>/dev/null && echo || true
}

usage_help() {
  cat >&2 <<'EOF'
usage: scripts/dev.sh [start|stop|status|logs|test]

  start    install deps if needed, start backend + frontend, wait for health
  stop     stop both servers
  status   show what is running and the API health
  logs     tail the backend and frontend logs
  test     run the backend test suite
EOF
}

case "${1:-start}" in
  start)  start ;;
  stop)   stop ;;
  status) status ;;
  logs)   tail -n 50 "$backend_log" "$frontend_log" 2>/dev/null || true ;;
  test)
    if [ ! -x "$ROOT/backend/.venv/bin/pytest" ]; then
      echo "Installing test dependencies..."
      "$ROOT/backend/.venv/bin/pip" install --quiet -r "$ROOT/backend/requirements-dev.txt"
    fi
    ( cd "$ROOT/backend" && .venv/bin/python -m pytest )
    ;;
  *) usage_help; exit 2 ;;
esac
