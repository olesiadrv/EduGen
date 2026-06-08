#!/usr/bin/env bash
set -euo pipefail

###############################################################################
# dev.sh — Unified Docker development environment manager
#
# Usage:
#   ./dev.sh init          Build and start all services
#   ./dev.sh start         Start all services (rebuild if needed)
#   ./dev.sh stop          Stop all services
#   ./dev.sh restart       Restart all services
#   ./dev.sh status        Show status of all services
#   ./dev.sh logs          Show logs from all services
#   ./dev.sh logs <svc>    Show logs from specific service
#   ./dev.sh migrate       Run Django migrations
#   ./dev.sh superuser     Create Django superuser
#   ./dev.sh shell         Open Django shell
#   ./dev.sh down          Stop and remove all containers
#   ./dev.sh clean         Remove all containers, volumes, and images
#   ./dev.sh help          Show this help message
###############################################################################

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

log() {
  printf "[%s] %s\n" "$1" "$2"
}

cmd_init() {
  log "dev" "Building and starting all services..."
  docker compose up --build -d
  log "dev" "Waiting for services to be ready..."
  sleep 5
  log "dev" "Running migrations..."
  docker compose exec backend python manage.py migrate
  log "dev" "Initialization complete!"
  log "dev" "Frontend: http://localhost:3000"
  log "dev" "Backend:  http://localhost:8000"
  log "dev" "Admin:    http://localhost:8000/admin"
  log "dev" "API:      http://localhost:8000/api/"
}

cmd_start() {
  log "dev" "Starting all services..."
  docker compose up -d
  log "dev" "Services started!"
}

cmd_stop() {
  log "dev" "Stopping all services..."
  docker compose stop
  log "dev" "Services stopped!"
}

cmd_restart() {
  log "dev" "Restarting all services..."
  docker compose restart
  log "dev" "Services restarted!"
}

cmd_status() {
  docker compose ps
}

cmd_logs() {
  local service="${1:-}"
  if [ -n "$service" ]; then
    docker compose logs -f "$service"
  else
    docker compose logs -f
  fi
}

cmd_migrate() {
  log "dev" "Running Django migrations..."
  docker compose exec backend python manage.py makemigrations
  docker compose exec backend python manage.py migrate
  log "dev" "Migrations complete!"
}

cmd_superuser() {
  log "dev" "Creating Django superuser..."
  docker compose exec backend python manage.py createsuperuser
}

cmd_shell() {
  log "dev" "Opening Django shell..."
  docker compose exec backend python manage.py shell
}

cmd_down() {
  log "dev" "Stopping and removing all containers..."
  docker compose down
  log "dev" "Containers removed!"
}

cmd_clean() {
  log "dev" "Removing all containers, volumes, and images..."
  docker compose down -v --rmi local
  log "dev" "Clean complete!"
}

cmd_help() {
  cat <<'EOF'
Usage: ./dev.sh <command> [options]

Commands:
  init          Build and start all services + run migrations
  start         Start all services (no rebuild)
  stop          Stop all services
  restart       Restart all services
  status        Show status of all services
  logs          Show logs from all services
  logs <svc>    Show logs from specific service (db, redis, backend, etc.)
  migrate       Run Django migrations
  superuser     Create Django superuser
  shell         Open Django shell
  down          Stop and remove all containers
  clean         Remove all containers, volumes, and images
  help          Show this help message
EOF
}

###############################################################################
# Main entry point
###############################################################################

COMMAND="${1:-help}"
shift || true

case "$COMMAND" in
  init)
    cmd_init
    ;;
  start)
    cmd_start
    ;;
  stop)
    cmd_stop
    ;;
  restart)
    cmd_restart
    ;;
  status)
    cmd_status
    ;;
  logs)
    cmd_logs "$@"
    ;;
  migrate)
    cmd_migrate
    ;;
  superuser)
    cmd_superuser
    ;;
  shell)
    cmd_shell
    ;;
  down)
    cmd_down
    ;;
  clean)
    cmd_clean
    ;;
  help|--help|-h)
    cmd_help
    ;;
  *)
    echo "Unknown command: $COMMAND" >&2
    cmd_help
    exit 1
    ;;
esac
