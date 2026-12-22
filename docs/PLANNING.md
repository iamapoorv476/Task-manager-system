# Step 1 — Setup & Planning

Project: **TaskFlow** — a multi-user Task Manager with JWT authentication.
Capstone option **3: Task Manager with Authentication**.

---

## 1. Feature list

### Authentication
- [x] Sign up with name, email, password (password hashed with bcrypt).
- [x] Log in with email + password, receive a JWT.
- [x] JWT stored in `localStorage` on the frontend, sent as `Authorization: Bearer <token>`.
- [x] `GET /api/auth/me` returns the logged-in user (token check).
- [x] Logout clears the token and redirects to the login page.

### Tasks (per user — a user can only ever see/modify their own)
- [x] Create a task: title, description, category, priority, due date.
- [x] Edit any field of a task.
- [x] Toggle complete / incomplete.
- [x] Delete a task (with confirmation).
- [x] List tasks with server-side filtering: status, category, priority, text search.
- [x] Sort by due date, created date, priority or title.

### Dashboard
- [x] Stat cards: total, active, completed, overdue.
- [x] Category chips with live counts (Work, Personal, Study, Shopping, Health, Other).
- [x] Due-date badges: overdue (red), today (amber), upcoming (neutral).
- [x] Search box + status filter + sort control.
- [x] Fully responsive (single column under 720px).

---

## 2. Database schema

### `users`
| Field       | Type     | Rules                                            |
|-------------|----------|--------------------------------------------------|
| `_id`       | ObjectId | auto                                             |
| `name`      | String   | required, 2–50 chars, trimmed                    |
| `email`     | String   | required, unique, lowercase, valid email         |
| `password`  | String   | required, min 6 chars, bcrypt hash, `select:false`|
| `createdAt` | Date     | auto (timestamps)                                |
| `updatedAt` | Date     | auto (timestamps)                                |

### `tasks`
| Field         | Type     | Rules                                                              |
|---------------|----------|--------------------------------------------------------------------|
| `_id`         | ObjectId | auto                                                               |
| `user`        | ObjectId | required, ref `User`, indexed — the ownership key                  |
| `title`       | String   | required, 1–120 chars, trimmed                                     |
| `description` | String   | optional, max 1000 chars                                           |
| `category`    | String   | enum: Work / Personal / Study / Shopping / Health / Other          |
| `priority`    | String   | enum: low / medium / high — default `medium`                       |
| `completed`   | Boolean  | default `false`                                                    |
| `dueDate`     | Date     | optional, nullable                                                 |
| `createdAt`   | Date     | auto                                                               |
| `updatedAt`   | Date     | auto                                                               |

Relationship: **one user → many tasks** (`tasks.user` → `users._id`).
Compound index on `{ user: 1, createdAt: -1 }` so each user's list loads fast.

---

## 3. API routes

Base URL: `/api`

### Auth — `/api/auth`
| Method | Path      | Auth | Body                      | Returns                  |
|--------|-----------|------|---------------------------|--------------------------|
| POST   | `/signup` | –    | name, email, password     | `{ token, user }`        |
| POST   | `/login`  | –    | email, password           | `{ token, user }`        |
| GET    | `/me`     | JWT  | –                         | `{ user }`               |

### Tasks — `/api/tasks`
| Method | Path         | Auth | Body / Query                                                        | Returns            |
|--------|--------------|------|---------------------------------------------------------------------|--------------------|
| GET    | `/`          | JWT  | `?status=&category=&priority=&search=&sort=`                        | `{ count, tasks }` |
| GET    | `/stats`     | JWT  | –                                                                   | `{ stats }`        |
| POST   | `/`          | JWT  | title, description?, category?, priority?, dueDate?                 | `{ task }`         |
| GET    | `/:id`       | JWT  | –                                                                   | `{ task }`         |
| PUT    | `/:id`       | JWT  | any updatable field                                                 | `{ task }`         |
| PATCH  | `/:id/toggle`| JWT  | –                                                                   | `{ task }`         |
| DELETE | `/:id`       | JWT  | –                                                                   | `{ message }`      |

### Utility
| Method | Path      | Purpose                              |
|--------|-----------|--------------------------------------|
| GET    | `/api/health` | uptime + DB connection state     |

Every error comes back in one shape: `{ success: false, message, errors? }`.

---

## 4. Tech stack (as specified)

| Layer    | Tech                                                        |
|----------|-------------------------------------------------------------|
| Frontend | HTML5, CSS3 (no framework), vanilla JavaScript, Fetch API   |
| Backend  | Node.js, Express                                            |
| Database | MongoDB + Mongoose (MongoDB Atlas in production)            |
| Auth     | JWT (`jsonwebtoken`) + `bcryptjs` password hashing          |
| Testing  | Postman collection (`backend/postman/`)                     |
| Deploy   | Backend → Render · Frontend → Netlify · DB → MongoDB Atlas  |
