# Tix Ticketing API

A RESTful ticket booking API built with Node.js, Express 5, TypeScript, and
PostgreSQL.

This project is developed as part of the NTV Backend Development final
assignment. The goal is to build a ticketing system that supports users,
events, venues, tickets, and bookings.

The API is developed incrementally, with a focus on clean code, type safety,
database integrity, authentication, validation, and automated testing.

## Tech stack

The project uses the following technologies:

- **Node.js:** JavaScript runtime.
- **Express 5:** REST API framework.
- **TypeScript:** Static typing and code maintainability.
- **PostgreSQL:** Relational database.
- **pg-promise:** PostgreSQL database access.
- **dotenv:** Environment variable configuration.
- **Vitest:** Automated testing framework.
- **Supertest:** HTTP integration testing.

The following technologies are planned:

- **Zod:** Request validation.
- **bcrypt:** Password hashing.
- **JSON Web Tokens (JWT):** User authentication.

## Getting started

### Prerequisites

Before running the project, make sure you have installed:

- Node.js
- npm
- PostgreSQL
- Git

### Installation

Clone the repository:

```bash
git clone https://github.com/aronfh95/tix-ticketing-api.git
cd tix-ticketing-api
```

Install dependencies:

```bash
npm install
```

## Database setup

The application uses PostgreSQL for persistent data storage.

### Create the database

Create a PostgreSQL database named `tix_db`.

Using PostgreSQL:

```sql
CREATE DATABASE tix_db;
```

Alternatively, create the database using pgAdmin.

### Initialize the database

The database schema is located in `src/db/schema.sql`.

Execute the schema:

```bash
psql -U postgres -d tix_db -f src/db/schema.sql
```

The schema creates seven tables:

- `users` — User accounts.
- `venues` — Event locations.
- `categories` — Event categories.
- `events` — Event information.
- `tickets` — Ticket types and availability.
- `bookings` — Ticket reservations.
- `booking_items` — Tickets associated with bookings.

The schema includes primary keys, foreign keys, and constraints
to maintain data integrity.

## Environment variables

The application uses environment variables to configure the PostgreSQL
connection.

Create a local `.env` file:

```bash
cp .env.example .env
```

Update the database configuration:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=tix_db
DB_USER=postgres
DB_PASSWORD=your_postgresql_password

PORT=3000
```

Alternatively, use a PostgreSQL connection string:

```env
DATABASE_URL=postgresql://username:password@localhost:5432/tix_db
```

When `DATABASE_URL` is provided, it takes precedence over the individual
database connection settings.

Never commit `.env` files, passwords, API keys, or other sensitive
information to Git.

## Running the application

### Development

Start the development server:

```bash
npm run dev
```

The application verifies the PostgreSQL connection before starting
the HTTP server.

Expected output:

```text
Connected to PostgreSQL database
Server running on http://localhost:3000
```

### Production build

Compile TypeScript:

```bash
npm run build
```

Run the compiled application:

```bash
npm start
```

Compiled JavaScript files are generated in the `dist/` directory.

## Testing

The project uses Vitest and Supertest for automated API testing.

Tests are located in `src/__tests__/`.

### Run tests

Run all tests:

```bash
npm test
```

Run tests in watch mode:

```bash
npm run test:watch
```

Watch mode automatically reruns relevant tests when files change.

### API integration tests

Supertest sends HTTP requests directly to the Express application
without requiring a manually started HTTP server.

The initial test verifies that `GET /health`:

- Returns HTTP status `200`.
- Returns the expected JSON response.
- Works without starting a separate HTTP server.

Vitest returns exit code `0` when tests succeed and a non-zero
exit code when a test fails.

This allows automated tests to be used in CI/CD workflows.

## API endpoints

### Health check

**GET `/health`**

Checks whether the API is running.

Example request:

```bash
curl http://localhost:3000/health
```

Expected response:

```json
{
  "status": "ok",
  "message": "Tix API is running"
}
```

Additional endpoints for users, events, tickets, and bookings will
be implemented during development.

## Project structure

```text
tix-ticketing-api/
├── src/
│   ├── __tests__/
│   │   └── health.test.ts
│   ├── db/
│   │   ├── connection.ts
│   │   └── schema.sql
│   ├── app.ts
│   └── server.ts
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── tsconfig.json
├── vitest.config.ts
└── README.md
```

### Main files

- **`src/app.ts`:** Express application configuration.
- **`src/server.ts`:** Server startup and database verification.
- **`src/db/connection.ts`:** PostgreSQL connection module.
- **`src/db/schema.sql`:** Database schema.
- **`src/__tests__/health.test.ts`:** Health endpoint integration test.
- **`vitest.config.ts`:** Vitest configuration.
- **`tsconfig.json`:** TypeScript compiler configuration.

The project structure will expand as additional API functionality
is implemented.

## Development roadmap

The project is developed incrementally using GitHub Issues and
Pull Requests.

### Project setup

- [x] Configure Express 5 and TypeScript.
- [x] Design the PostgreSQL database schema.
- [x] Configure the PostgreSQL database connection.
- [x] Set up Vitest and Supertest.

### Validation and authentication

- [ ] Implement Zod validation and centralized error handling.
- [ ] Implement user registration.
- [ ] Implement user login.
- [ ] Implement JWT authentication middleware.

### Ticketing functionality

- [ ] Implement event-related API endpoints.
- [ ] Implement ticket availability and reservations.
- [ ] Implement booking management.
- [ ] Add authorization for protected operations.

### Testing and documentation

- [ ] Expand automated test coverage.
- [ ] Document additional API endpoints.
- [ ] Complete final testing and validation.

## Git workflow

Development follows an issue-based Git workflow.

Create a dedicated branch for each issue:

```bash
git switch main
git pull --ff-only origin main
git switch -c feature-name
```

After implementing and testing changes:

```bash
git add .
git commit -m "feat: describe the change"
git push -u origin feature-name
```

Create a Pull Request on GitHub for code review before merging
the changes into `main`.

Completed issues are tracked through the project's GitHub Projects board.

## Project status

The project is currently under active development.

The Express application, PostgreSQL database schema, database connection,
and initial automated testing setup are implemented.

Authentication, validation, event management, and ticket booking
functionality will be added in upcoming development stages.
