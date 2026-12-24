# tix-ticketing-api

RESTful ticket booking API built with Node.js, Express, TypeScript, and PostgreSQL. Features JWT authentication, ticket reservations, and automated testing.

Tix Ticketing API

RESTful ticket booking API built with Node.js, Express 5, TypeScript, and PostgreSQL.

The project is designed to support user authentication, event management, ticket reservations, and automated testing.

Tech Stack

- Node.js
- Express 5
- TypeScript
- PostgreSQL
- pg-promise
- Zod (planned)
- JWT and bcrypt (planned)
- Vitest and Supertest (planned)

Prerequisites

Before running the project, make sure you have:

- Node.js installed
- npm installed
- PostgreSQL installed and running

Installation

Clone the repository:

git clone https://github.com/aronfh95/tix-ticketing-api.git

Navigate into the project:

cd tix-ticketing-api

Install dependencies:

npm install

Database Setup

1. Create the database

Create a PostgreSQL database named tix_db.

You can use pgAdmin or the PostgreSQL command-line interface:

CREATE DATABASE tix_db;

2. Create the database tables

Connect to the tix_db database and execute the SQL schema located at:

src/db/schema.sql

Using psql:

psql -U postgres -d tix_db -f src/db/schema.sql

The schema creates the following tables:

- users
- venues
- categories
- events
- tickets
- bookings
- booking_items

3. Configure environment variables

Copy the example environment file:

cp .env.example .env

Update .env with your PostgreSQL connection settings:

DB_HOST=localhost
DB_PORT=5432
DB_NAME=tix_db
DB_USER=postgres
DB_PASSWORD=your_postgresql_password

Alternatively, the application supports a PostgreSQL connection string:

DATABASE_URL=postgresql://username:password@localhost:5432/tix_db

Security: Never commit .env or database credentials to GitHub.

Running the Application

Start the development server:

npm run dev

The application verifies the PostgreSQL connection before starting the HTTP server.

If the connection succeeds, you should see:

✅ Connected to PostgreSQL database
🚀 Server running on http://localhost:3000

Build

Compile TypeScript:

npm run build

Run the compiled application:

npm start

Health Check

Once the server is running, verify the API:

curl http://localhost:3000/health

Expected response:

{
"status": "ok",
"message": "Tix API is running"
}

Project Status

The project is currently under development.

Completed setup includes:

- Express 5 and TypeScript configuration
- PostgreSQL database schema
- PostgreSQL connection using pg-promise
- Environment variable configuration
- Database connection verification during server startup

Additional API features will be implemented in upcoming development stages.
