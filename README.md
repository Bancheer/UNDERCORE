# UNDERCORE

**Advertising intelligence and campaign management platform.** UNDERCORE gives media buying teams one place to track spend, revenue and profit across traffic sources, manage campaigns, and react to losses before they grow.

**[Live demo](https://undercoreserver-production.up.railway.app)**: choose **View as administrator** or **View as media buyer** on the sign-in page. No password is needed. The data is made up and view only.

![Overview dashboard](docs/screenshots/overview.png)

## Product Overview

Media buying teams run dozens of campaigns across several ad platforms, and the numbers that matter are scattered between trackers and spreadsheets. UNDERCORE collects daily statistics in one database, calculates every financial metric in one place, and shows each person exactly the data they are responsible for.

- **Administrators** see the whole operation: all campaigns, the team, traffic sources, integrations and the activity log.
- **Media buyers** see only the campaigns assigned to them. Dashboards, reports, notes and history are scoped on the server, not just hidden in the interface.

## Key Features

- **Performance dashboard.** Spend, revenue, profit, ROI, CPA, CPC and conversion rate for any period of up to 366 days, compared with the previous period of the same length.
- **Campaign management.** Create, edit, duplicate, archive and restore campaigns, with bulk archiving, notes, server-side filters, search, sorting and pagination.
- **Analytics and reports.** Nine report groupings, including source, country, vertical, buyer and week, with selectable columns, totals and CSV export.
- **Integrations.** Scheduled synchronization with timeouts, retries and a full run history. Repeated imports never create duplicates and never overwrite manually entered data.
- **Alerts.** Notifications for negative profit, exceeded budgets, low ROI and synchronization failures. Everyone sets their own rules, and alerts can also be sent to a Telegram chat.
- **Team and access control.** Two roles, campaign assignment, account deactivation and immediate session revocation.
- **Audit trail.** Campaign changes are written to the activity log in the same transaction as the change itself.
- **Personal preferences.** Dark and light themes, time zone and default reporting period, stored per account.

### Integration status

| Integration         | Purpose                                          | Status                                                                         |
| ------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------ |
| Mock statistics API | Synthetic statistics for development and testing | Covered by automated tests over HTTP                                           |
| Binom Tracker v1    | Clicks, conversions, cost and revenue            | Built from the official documentation, not yet verified against a live tracker |
| Telegram            | Alert delivery to a group chat                   | Tested against a local stand-in for the Bot API, disabled by default           |

## Screenshots

All data shown is synthetic demo data.

| Campaigns                                          | Campaign details                                           |
| -------------------------------------------------- | ---------------------------------------------------------- |
| ![Campaigns](docs/screenshots/campaigns.png)       | ![Campaign details](docs/screenshots/campaign-details.png) |
| **Analytics**                                      | **Reports**                                                |
| ![Analytics](docs/screenshots/analytics.png)       | ![Reports](docs/screenshots/reports.png)                   |
| **Integrations**                                   | **Sign in**                                                |
| ![Integrations](docs/screenshots/integrations.png) | ![Sign in](docs/screenshots/login.png)                     |

## Technology Stack

| Area           | Technologies                                                    |
| -------------- | --------------------------------------------------------------- |
| Frontend       | React 19, React Router 8, Vite 8, CSS Modules, Recharts, Lucide |
| Backend        | Node.js, Express 5, Zod, node-cron                              |
| Database       | PostgreSQL 16, `pg` driver, hand-written parameterized SQL      |
| Security       | JWT in HTTP-only cookies, bcrypt, Helmet, express-rate-limit    |
| Quality        | Vitest, Supertest, React Testing Library, ESLint, Prettier      |
| Infrastructure | Docker, Docker Compose                                          |

## System Architecture

UNDERCORE is a modular monolith. In production a single Express process serves both the REST API and the compiled React application, so everything lives on one origin and CORS is not needed.

```mermaid
flowchart LR
  browser["Browser<br/>React"] -->|"HTTPS, JSON"| api["Express API"]
  api -->|"SQL"| db[("PostgreSQL")]
  jobs["Background jobs<br/>node-cron"] -->|"SQL"| db
  api --> providers["Statistics providers<br/>Mock API, Binom"]
  jobs --> providers
  jobs --> telegram["Telegram"]
```

A request passes through clearly separated layers: **route → validation → controller → service → repository**. Business rules live in services, SQL lives in repositories, and both the API and the background jobs reuse the same services.

Key design decisions:

- **Exact money.** Amounts are stored as `NUMERIC`, summed in SQL and sent as strings, so floating-point errors never reach a report. ROI is always calculated from totals, never averaged.
- **Revocable sessions.** A token version stored per user invalidates existing sessions after a password change or deactivation. The role is read from the database on every request.
- **CSRF protection.** `SameSite=Lax` cookies combined with an `Origin` check on every state-changing request.
- **Isolated public demo.** Visitors get their own database schema over read-only connections and sessions signed with a separate key, so the demo cannot show or change real data.
- **Safe background jobs.** Unique constraints, deduplication keys and `FOR UPDATE SKIP LOCKED` make every job safe to repeat.

Read more in the [architecture overview](docs/architecture/overview.md) and the [design system](docs/design/design-system.md).

> The documents in `docs/` are currently written in Russian.

## Project Structure

```text
.
├── client/             React application
│   ├── src/            pages, components, hooks, services, styles
│   └── tests/
├── server/             Express API and background jobs
│   ├── database/       migrations, seeds, reference SQL queries, CLI
│   ├── src/            routes, validators, controllers, services,
│   │                   repositories, integrations, jobs
│   └── tests/          unit and integration tests
├── mock-api/           Standalone statistics provider with simulated failures
├── docs/               Architecture, API, database, integrations, deployment
├── Dockerfile          Production image
└── docker-compose.yml  Local PostgreSQL and the full application
```

## Getting Started

### Requirements

- Node.js 24 LTS (or 22.22.2 and later in the 22 line)
- Docker, or a local PostgreSQL 15 or later

### Installation

```bash
git clone https://github.com/Bancheer/UNDERCORE.git
cd UNDERCORE
npm install
cp .env.example .env
```

In Windows PowerShell use `Copy-Item .env.example .env` for the last step.

Generate a signing secret and paste it into `.env` as `JWT_SECRET`:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Start PostgreSQL, create the schema, load the demo data and run the application:

```bash
docker compose up -d
npm run db:migrate
npm run db:seed
npm run dev
```

Open <http://localhost:5173> and sign in with a demo account. These passwords work only in the local demo database, and the seed command refuses to run in production.

| Role          | Email                    | Password    |
| ------------- | ------------------------ | ----------- |
| Administrator | `demo@undercore.example` | `underdemo` |
| Media buyer   | `nina@undercore.example` | `underdemo` |

### Commands

| Command                | Description                                                      |
| ---------------------- | ---------------------------------------------------------------- |
| `npm run dev`          | Starts the API (3000), the client (5173) and the mock API (4000) |
| `npm run build`        | Builds the client into `client/dist`                             |
| `npm start`            | Starts the server                                                |
| `npm run lint`         | Runs ESLint                                                      |
| `npm run format`       | Formats the code with Prettier                                   |
| `npm run format:check` | Checks formatting without changing files                         |

### Troubleshooting

| Symptom                            | Solution                                                            |
| ---------------------------------- | ------------------------------------------------------------------- |
| `Invalid environment variables`    | Create `.env` or fix the variables named in the message             |
| `relation "users" does not exist`  | Run `npm run db:migrate`                                            |
| `Email or password is incorrect`   | Run `npm run db:seed` to create the demo accounts                   |
| `INVALID_ORIGIN`                   | Open the application at exactly the address set in `APP_ORIGIN`     |
| `TOO_MANY_ATTEMPTS`                | Wait 15 minutes or restart the local server                         |
| `EADDRINUSE`                       | Another process uses the port: stop it or change `PORT`             |
| Database is `Offline` on `/system` | Check that PostgreSQL is running and that `DATABASE_URL` is correct |

If you change `PORT`, update the proxy address in `client/vite.config.js` as well.

## Environment Variables

All variables are validated at startup. Invalid configuration stops the server with a message that names the variables but never prints their values. [.env.example](.env.example) documents every setting.

| Variable                                          | Required      | Description                                                      |
| ------------------------------------------------- | ------------- | ---------------------------------------------------------------- |
| `DATABASE_URL`                                    | Yes           | PostgreSQL connection string                                     |
| `JWT_SECRET`                                      | Yes           | Signs sessions, at least 32 characters, no default value         |
| `APP_ORIGIN`                                      | In production | Public address of the application, without a trailing slash      |
| `NODE_ENV`                                        | No            | `development`, `test` or `production`                            |
| `PORT`                                            | No            | API port, `3000` by default                                      |
| `LOG_LEVEL`                                       | No            | `debug`, `info`, `error` or `silent`                             |
| `DATABASE_POOL_MAX`                               | No            | Maximum number of database connections, `10` by default          |
| `CLIENT_IP_HEADER`                                | No            | Header with the visitor address, set only behind a trusted proxy |
| `DEMO_LOGIN`                                      | No            | `true` adds the public view-only demo to the sign-in page        |
| `TEST_DATABASE_URL`                               | No            | Integration test database, its name must end with `_test`        |
| `MOCK_API_URL`, `MOCK_API_KEY`                    | No            | Mock statistics provider, do not set in production               |
| `BINOM_REPORT_URL`, `BINOM_API_KEY`               | No            | Binom Tracker v1 connection                                      |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_COOLDOWN_MINUTES` | No            | Telegram delivery and the pause between repeated alerts          |
| `JOBS_ENABLED`, `ALERTS_CRON`, `CLEANUP_CRON`     | No            | Background job switch and schedules, in UTC                      |

Integration credentials are read only from the server environment. They are never stored in the database, returned by the API or written to logs.

## Database Setup

`docker compose up -d` creates both the development and the test database. For an existing PostgreSQL installation, run these statements as a superuser:

```sql
CREATE ROLE undercore LOGIN PASSWORD 'undercore_dev';
CREATE DATABASE undercore_dev OWNER undercore;
CREATE DATABASE undercore_test OWNER undercore;
```

| Command                                                | Description                                                     |
| ------------------------------------------------------ | --------------------------------------------------------------- |
| `npm run db:migrate`                                   | Applies pending migrations in a single transaction              |
| `npm run db:status`                                    | Lists applied and pending migrations                            |
| `npm run db:seed`                                      | Loads demo data into an empty local database                    |
| `npm run db:reset`                                     | **Deletes all local data**, then recreates schema and demo data |
| `npm run db:create-admin name@company.com "Full Name"` | Creates an administrator and shows a random password once       |
| `npm run db:query 01`                                  | Runs a reference SQL query from `server/database/queries`       |

Documentation: [database schema](docs/database/schema.md), [reference queries](docs/database/queries.md), [PostgreSQL and MySQL differences](docs/database/postgresql-vs-mysql.md).

## API Documentation

The REST API is available under `/api/v1` and uses one response format:

```json
{ "success": true, "data": {}, "meta": {} }
```

```json
{
  "success": false,
  "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [] }
}
```

Every response carries an `X-Request-Id` header that matches the server log.

- [API reference](docs/api/README.md): endpoints, filters, request bodies and error codes
- [Postman collection](docs/api/undercore.postman_collection.json)
- [Integrations guide](docs/integrations/README.md): provider interface, synchronization, Binom and Telegram setup

## Testing

```bash
npm test                    # client, server and mock API, no database required
npm run test:integration    # server against a real PostgreSQL database
```

Integration tests run only against a database whose name ends with `_test`.

| Suite              | Tests | Coverage                                                                   |
| ------------------ | ----- | -------------------------------------------------------------------------- |
| Client             | 85    | Pages, forms, roles, loading and error states                              |
| Server unit        | 132   | Alert rules, metrics, configuration, HTTP retries, error format            |
| Server integration | 323   | Authentication, ownership, campaigns, reports, synchronization, migrations |
| Mock API           | 12    | Endpoints and simulated failures                                           |

## Deployment

The multi-stage `Dockerfile` builds the client and produces one image that runs as an unprivileged user. To run the production build locally, set `JWT_SECRET` in `.env` and start:

```bash
docker compose --profile app up --build
```

The application opens at <http://localhost:8080>, and migrations run automatically before it starts.

In any hosting environment:

1. Provide `DATABASE_URL`, `JWT_SECRET` and `APP_ORIGIN`.
2. Run `node server/database/cli.js migrate` before each release.
3. Create the first administrator with `node server/database/cli.js create-admin name@company.com "Full Name"`.
4. Use `/api/v1/health` for liveness checks and `/api/v1/ready` to monitor database availability.

Run a single application instance: scheduled jobs and sign-in limits live inside the server process.

Documentation: [Railway deployment guide](docs/deployment/railway.md), [production readiness and known limitations](docs/deployment/production-readiness.md).
