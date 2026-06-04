# Who Am I — Daily Word Guessing Telegram Mini App

A Telegram Mini App where all players share one secret word per day. Ask natural-language Yes/No questions answered by Claude AI, then submit your final guess. A global daily leaderboard ranks players by fewest questions and fastest time.

## Production Deployment (VPS)

### Prerequisites

- Ubuntu/Debian VPS with Docker and Docker Compose installed
- A domain name with its DNS **A record** pointing to the VPS public IP
- Ports 80 and 443 open in the firewall (`ufw allow 80 && ufw allow 443`)

### Steps

1. **Clone the repository**

   ```bash
   git clone <repo-url>
   cd who-am-i
   ```

2. **Configure environment variables**

   ```bash
   cp .env.example .env
   ```

   Edit `.env` and fill in real values for every variable (see table in the local section below). Set `DOMAIN` to your domain name, e.g. `DOMAIN=app.example.com`.

3. **Obtain a TLS certificate from Let's Encrypt**

   Run certbot in standalone mode (it spins up its own HTTP server on port 80 to complete the ACME challenge):

   ```bash
   export DOMAIN=app.example.com   # must match DOMAIN in .env
   export EMAIL=you@example.com

   mkdir -p certbot/conf certbot/www

   docker run --rm \
     -p 80:80 \
     -v "$(pwd)/certbot/conf:/etc/letsencrypt" \
     certbot/certbot certonly \
       --standalone \
       --non-interactive \
       --agree-tos \
       --email "$EMAIL" \
       -d "$DOMAIN"
   ```

   The certificate is stored locally under `certbot/conf/` and mounted read-only into the nginx container.

4. **Start the full stack**

   ```bash
   docker compose up -d
   ```

   This starts three services:
   - **postgres** — PostgreSQL 16 with data persisted in the `postgres_data` Docker volume
   - **backend** — Express API; runs database migrations automatically on startup before accepting traffic
   - **nginx** — reverse proxy; terminates TLS on port 443 and redirects HTTP → HTTPS

5. **Verify**

   ```bash
   curl https://app.example.com/health
   # → {"status":"ok","db":"connected"}
   ```

### Renewing the TLS certificate

Let's Encrypt certificates expire after 90 days. Renew with:

```bash
docker run --rm \
  -v "$(pwd)/certbot/conf:/etc/letsencrypt" \
  -v "$(pwd)/certbot/www:/var/www/certbot" \
  certbot/certbot renew

docker compose exec nginx nginx -s reload
```

Add this to a monthly cron job for automatic renewal.

---

## Running Locally with Docker Compose

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) and [Docker Compose](https://docs.docker.com/compose/install/) installed

### Steps

1. **Clone the repository**

   ```bash
   git clone <repo-url>
   cd who-am-i
   ```

2. **Configure environment variables**

   ```bash
   cp .env.example .env
   ```

   Edit `.env` and fill in your credentials:

   | Variable | Description |
   |---|---|
   | `PORT` | Port the backend listens on (default: `3000`) |
   | `DB_HOST` | Postgres host — use `db` inside Docker Compose |
   | `DB_PORT` | Postgres port (default: `5432`) |
   | `DB_NAME` | Database name (default: `whoami`) |
   | `DB_USER` | Postgres user (default: `postgres`) |
   | `DB_PASSWORD` | Postgres password |
   | `TELEGRAM_BOT_TOKEN` | Your Telegram bot token from [@BotFather](https://t.me/BotFather) |
   | `ANTHROPIC_API_KEY` | Your Anthropic API key |

3. **Start the stack**

   ```bash
   docker compose up --build
   ```

   This will:
   - Build the React frontend and compile it to `dist/`
   - Start the Express backend (serves the React build as static files)
   - Start a PostgreSQL database container

4. **Verify the server is running**

   ```bash
   curl http://localhost:3000/health
   # → {"status":"ok","db":"connected"}
   ```

5. **Open the app**

   Visit [http://localhost:3000](http://localhost:3000) in your browser.

### Stopping

```bash
docker compose down          # stop containers
docker compose down -v       # stop and remove database volume
```

## Development (without Docker)

### Frontend

```bash
cd frontend
npm install
npm run dev    # Vite dev server at http://localhost:5173
```

### Backend

```bash
cd backend
npm install
# Ensure a local Postgres instance is running and .env is configured with DB_HOST=localhost
npm run dev    # Express server with --watch at http://localhost:3000
```

## Project Structure

```
who-am-i/
├── frontend/          # React + Vite app (Telegram Mini App)
├── backend/           # Node.js + Express API server
│   └── src/
│       ├── index.js   # Server entrypoint
│       └── db.js      # PostgreSQL connection pool
├── nginx/
│   └── templates/
│       └── default.conf.template  # nginx TLS + reverse proxy config
├── docker-compose.yml # Orchestrates backend + postgres + nginx
├── Dockerfile         # Multi-stage build (frontend → backend)
├── .env.example       # Environment variable template
└── README.md
```

## API Endpoints

| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/health` | GET | none | Server + DB health check |
| `/api/question` | POST | initData | Submit a Yes/No question |
| `/api/guess` | POST | initData | Submit a word guess |
| `/api/session` | GET | initData | Fetch today's session + history |
| `/api/leaderboard` | GET | none | Fetch today's global leaderboard |
