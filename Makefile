.PHONY: help init start stop restart status logs migrate superuser shell down clean

# Colors for terminal output
COLOR_RESET   = \033[0m
COLOR_INFO    = \033[32m
COLOR_COMMENT = \033[33m

## --- Help ---
help: ## Show this help message
	@printf "${COLOR_COMMENT}EduGen Project Commands (Docker):${COLOR_RESET}\n\n"
	@printf "${COLOR_INFO}  Lifecycle:${COLOR_RESET}\n"
	@printf "    init            Build and start all services + run migrations\n"
	@printf "    start           Start all services (no rebuild)\n"
	@printf "    stop            Stop all services\n"
	@printf "    restart         Restart all services\n"
	@printf "    down            Stop and remove all containers\n"
	@printf "    clean           Remove all containers, volumes, and images\n\n"
	@printf "${COLOR_INFO}  Status & Logs:${COLOR_RESET}\n"
	@printf "    status          Show status of all services\n"
	@printf "    logs            Show logs from all services\n\n"
	@printf "${COLOR_INFO}  Django:${COLOR_RESET}\n"
	@printf "    migrate         Run Django migrations\n"
	@printf "    superuser       Create Django superuser\n"
	@printf "    shell           Open Django shell\n"

## --- Lifecycle (uses dev.sh) ---
init: ## Build and start all services + run migrations
	@./dev.sh init

start: ## Start all services (no rebuild)
	@./dev.sh start

stop: ## Stop all services
	@./dev.sh stop

restart: ## Restart all services
	@./dev.sh restart

down: ## Stop and remove all containers
	@./dev.sh down

clean: ## Remove all containers, volumes, and images
	@./dev.sh clean

## --- Status & Logs ---
status: ## Show status of all services
	@./dev.sh status

logs: ## Show logs from all services
	@./dev.sh logs

## --- Django ---
migrate: ## Run Django migrations
	@./dev.sh migrate

superuser: ## Create Django superuser
	@./dev.sh superuser

shell: ## Open Django shell
	@./dev.sh shell
