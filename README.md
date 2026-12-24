# TaskFlow — Task Manager with Authentication

Capstone project, **option 3**. A multi-user task manager: each user signs up, logs in with a JWT, and keeps a private list of tasks with categories, priorities and due dates.

| Layer | Tech |
|---|---|
| Frontend | HTML5, CSS3, vanilla JavaScript, Fetch API |
| Backend | Node.js + Express |
| Database | MongoDB + Mongoose (Atlas in production) |
| Auth | JWT (`jsonwebtoken`) + bcrypt password hashing |
| API testing | Postman collection |
| Hosting | Render (API) · Netlify (frontend) · MongoDB Atlas (DB) |

No frontend framework, no CSS framework, no build step — exactly the stack in the brief.

---

## Features

**Auth** — signup, login, bcrypt-hashed passwords, JWT in `localStorage`, protected routes, auto-logout when the token expires.

**Tasks** — create, edit, complete/uncomplete, delete. Title, description, category (Work / Personal / Study / Shopping / Health / Other), priority (low / medium / high) and an optional due date.

**Dashboard** — stat cards (total / active / completed / overdue), category chips with live counts, status filter, text search, five sort options, overdue and due-today badges, fully responsive down to phone width.

**Isolation** — every task query is scoped by the owner's id, so one user's request can never read or modify another user's task. Asking for someone else's task id returns 404, not 403, so ids aren't confirmed either.

## Screenshots

| Login / signup | Dashboard |
|---|---|
| ![Login](docs/screenshots/01-login.png) | ![Dashboard](docs/screenshots/02-dashboard.png) |

| Edit modal | Mobile |
|---|---|
| ![Edit task](docs/screenshots/03-edit-modal.png) | <img src="docs/screenshots/04-mobile.png" width="260" alt="Mobile view" /> |

---

## Project structure

```
task-manager-capstone/
├── backend/
│   ├── config/db.js              # Mongoose connection
│   ├── models/
│   │   ├── User.js               # name, email, password (hashed pre-save)
│   │   └── Task.js               # owner ref, title, category, priority, dueDate
│   ├── middleware/
│   │   ├── auth.js               # protect() guard + signToken()
│   │   ├── validate.js           # express-validator → standard error shape
│   │   └── errorHandler.js       # 404 + central error formatter
│   ├── controllers/
│   │   ├── authController.js     # signup, login, me
│   │   └── taskController.js     # CRUD, filters, stats
│   ├── routes/
│   │   ├── authRoutes.js
│   │   └── taskRoutes.js
│   ├── postman/TaskFlow.postman_collection.json
│   ├── server.js                 # app entry, CORS, route mounting
│   ├── seed.js                   # optional demo data
│   ├── render.yaml               # Render blueprint
│   └── .env.example
├── frontend/
│   ├── index.html                # login + signup
│   ├── dashboard.html            # the app
│   ├── css/styles.css
│   ├── js/
│   │   ├── config.js             # API URL switch (local vs production)
│   │   ├── api.js                # fetch wrapper + token storage
│   │   ├── auth.js               # login/signup page logic
│   │   └── dashboard.js          # list, filters, modal, CRUD
│   └── netlify.toml
└── docs/
    ├── PLANNING.md               # Step 1: features, schema, routes
    ├── DEPLOYMENT.md             # Step 5: Atlas + Render + Netlify
    └── screenshots/
```

---

## Run it locally

### Prerequisites
Node.js 18+, and either a local MongoDB or a free MongoDB Atlas cluster.

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env     # then edit .env
npm run dev              # nodemon, or `npm start`
```

`.env`:

```ini
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/taskflow
JWT_SECRET=any_long_random_string_for_local_dev
JWT_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:5500,http://127.0.0.1:5500
```

Check it: <http://localhost:5000/api/health> → `{"success":true,"status":"ok","database":"connected"}`

Optional demo data (`demo@taskflow.dev` / `demo1234`):

```bash
npm run seed
```

### 2. Frontend

Serve the folder over HTTP — don't open the file with `file://`, because the browser blocks `fetch` from a file origin.

```bash
cd frontend
npx serve -l 5500 .
# or: python3 -m http.server 5500
# or: VS Code "Live Server" (defaults to port 5500)
```

Open <http://localhost:5500>. Whatever port you choose, add that origin to `CLIENT_ORIGIN` in `backend/.env`.

`frontend/js/config.js` detects `localhost` and talks to `http://localhost:5000/api` automatically.

---

## API reference

Base URL `/api`. Protected routes need `Authorization: Bearer <token>`.

### Auth

| Method | Endpoint | Auth | Body |
|---|---|---|---|
| POST | `/auth/signup` | – | `{ name, email, password }` |
| POST | `/auth/login` | – | `{ email, password }` |
| GET | `/auth/me` | JWT | – |

### Tasks

| Method | Endpoint | Auth | Notes |
|---|---|---|---|
| GET | `/tasks` | JWT | `?status=all\|active\|completed&category=&priority=&search=&sort=created\|oldest\|due\|priority\|title` |
| GET | `/tasks/stats` | JWT | dashboard counters |
| POST | `/tasks` | JWT | `{ title, description?, category?, priority?, dueDate? }` |
| GET | `/tasks/:id` | JWT | |
| PUT | `/tasks/:id` | JWT | any updatable field |
| PATCH | `/tasks/:id/toggle` | JWT | flip `completed` |
| DELETE | `/tasks/:id` | JWT | |

### Utility

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/api/health` | uptime + DB state |

Success: `{ success: true, ... }`
Failure: `{ success: false, message, errors?: [{ field, message }] }`

```bash
# quick smoke test
curl -s -X POST http://localhost:5000/api/auth/signup \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ada","email":"ada@example.com","password":"secret123"}'
```

---

## Testing with Postman (Step 4)

1. Postman → **Import** → `backend/postman/TaskFlow.postman_collection.json`.
2. Set the `baseUrl` collection variable (`http://localhost:5000/api`, or your Render URL).
3. **Run collection** — or walk the folders in order: Health → Auth → Tasks → Security checks.

Signup and Login write the JWT into the `token` variable and Create Task writes `taskId`, so the later requests need no copy-pasting. 20 requests, including negative tests for duplicate emails, weak passwords, wrong passwords, a missing title, a missing token, a forged token and a deleted task.

---

## Security notes

- Passwords are bcrypt-hashed (10 salt rounds) in a `pre('save')` hook and the field is `select: false`, so a hash never leaves the database by accident.
- Login answers "Invalid email or password" for both an unknown email and a wrong password, so the endpoint can't be used to find out which emails are registered.
- Task writes go through `findOneAndUpdate({ _id, user })` — the owner check is in the query itself, so there is no path that skips it.
- Request bodies are filtered to a fixed field allow-list, so a client can't set `user` and reassign a task.
- Search input is regex-escaped before it reaches MongoDB.
- Everything the frontend renders from the API goes through an HTML-escape helper.
- `express.json({ limit: '100kb' })` caps the body size; CORS is restricted by `CLIENT_ORIGIN` in production.

---



## Licence

MIT — built as a learning capstone.

