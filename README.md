# Expense Tracker API

A RESTful API for tracking personal expenses, built with Node.js, Express, SQLite, and JWT authentication. Includes interactive Swagger documentation.

## Features

- JWT-based user authentication (register / login)
- Full CRUD for expenses with per-user data isolation
- Filter by category, date range, and pagination
- Spending analytics: category summary & monthly breakdown
- Interactive Swagger UI at `/api-docs`
- SQLite — zero-config, no database server required

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js |
| Framework | Express 4 |
| Database | SQLite3 |
| Auth | JWT (jsonwebtoken) + bcryptjs |
| Docs | swagger-jsdoc + swagger-ui-express |

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Start the server
npm start

# 3. Open API docs
open http://localhost:3000/api-docs
```

The server starts on **port 3000** by default. Set `PORT` environment variable to change it.

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | HTTP port |
| `JWT_SECRET` | `expense-tracker-secret-key-...` | Change this in production! |

## API Endpoints

### Auth

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/register` | Create a new account |
| POST | `/api/auth/login` | Log in and receive a JWT |
| GET | `/api/auth/me` | Get current user profile |

### Expenses (all require `Authorization: Bearer <token>`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/expenses` | List expenses (with filters) |
| POST | `/api/expenses` | Create an expense |
| GET | `/api/expenses/:id` | Get a single expense |
| PUT | `/api/expenses/:id` | Update an expense |
| DELETE | `/api/expenses/:id` | Delete an expense |
| GET | `/api/expenses/summary` | Spending by category |
| GET | `/api/expenses/monthly` | Spending by month |

### Other

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api-docs` | Swagger UI |
| GET | `/health` | Health check |

## Usage Examples

### 1. Register

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"alice","email":"alice@example.com","password":"secret123"}'
```

Response:
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": { "id": 1, "username": "alice", "email": "alice@example.com", "created_at": "..." }
}
```

### 2. Login

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","password":"secret123"}'
```

### 3. Add an Expense

```bash
TOKEN="<your-jwt-token>"

curl -X POST http://localhost:3000/api/expenses \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"amount":45.99,"category":"Food","description":"Lunch","date":"2024-01-15"}'
```

### 4. List Expenses (with filters)

```bash
# All expenses
curl http://localhost:3000/api/expenses \
  -H "Authorization: Bearer $TOKEN"

# Filter by category and date range
curl "http://localhost:3000/api/expenses?category=Food&start_date=2024-01-01&end_date=2024-01-31" \
  -H "Authorization: Bearer $TOKEN"
```

### 5. Spending Summary by Category

```bash
curl http://localhost:3000/api/expenses/summary \
  -H "Authorization: Bearer $TOKEN"
```

Response:
```json
{
  "summary": [
    { "category": "Food", "total": 342.50, "count": 12, "percentage": 45.2 },
    { "category": "Transport", "total": 120.00, "count": 8, "percentage": 15.9 }
  ],
  "grand_total": 758.00,
  "period": { "start_date": null, "end_date": null }
}
```

### 6. Monthly Spending

```bash
# Last 12 months (default)
curl http://localhost:3000/api/expenses/monthly \
  -H "Authorization: Bearer $TOKEN"

# Specific year
curl "http://localhost:3000/api/expenses/monthly?year=2024" \
  -H "Authorization: Bearer $TOKEN"
```

## Expense Categories

`Food` · `Transport` · `Housing` · `Entertainment` · `Health` · `Shopping` · `Utilities` · `Other`

## Screenshot Description

**Swagger UI** (`/api-docs`): The interactive docs page shows all endpoints organized into three tag groups — **Auth**, **Expenses**, and **Analytics**. Each endpoint can be expanded to view request/response schemas, try it out live, and see example payloads. Authentication is configured with the "Authorize" button at the top — paste in your JWT token to test protected routes directly from the browser.

## Project Structure

```
expense-tracker-api/
├── server.js              # App entry point, Express setup
├── swagger.js             # OpenAPI 3.0 spec configuration
├── routes/
│   ├── auth.js            # POST /register, POST /login, GET /me
│   └── expenses.js        # CRUD + /summary + /monthly
├── middleware/
│   └── auth.js            # JWT verification middleware
├── database/
│   └── init.js            # SQLite init + promisified query helpers
├── package.json
├── .gitignore
└── README.md
```
