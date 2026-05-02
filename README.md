# ⚡ TaskFlow — Team Task Management

A full-stack collaborative task management application where teams can create projects, assign tasks, and track progress with role-based access control.

## Features

- **User Authentication** — Signup/Login with JWT-based secure auth
- **Project Management** — Create projects, add/remove members
- **Task Management** — Create, assign, and track tasks with Kanban board
- **Dashboard** — Real-time stats: total tasks, by status, per user, overdue
- **Role-Based Access** — Admin (full control) vs Member (view & update assigned tasks)
- **Responsive Design** — Works on desktop and mobile

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Vanilla HTML/CSS/JS (SPA) |
| Backend | Node.js + Express.js |
| Database | PostgreSQL |
| Auth | JWT + bcryptjs |
| Deployment | Railway |

## Local Setup

### Prerequisites
- Node.js 18+
- PostgreSQL database

### Steps

1. **Clone the repository**
   ```bash
   git clone <repo-url>
   cd taskflow
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` with your PostgreSQL connection string:
   ```
   DATABASE_URL=postgresql://username:password@localhost:5432/taskflow
   JWT_SECRET=your-secret-key
   PORT=3000
   ```

4. **Create the database**
   ```bash
   createdb taskflow
   ```

5. **Start the server** (tables auto-create on first run)
   ```bash
   npm run dev
   ```

6. Open `http://localhost:3000`

## Railway Deployment

1. **Create a Railway account** at [railway.app](https://railway.app)

2. **Create a new project** and add a PostgreSQL service

3. **Connect your GitHub repo** or use Railway CLI:
   ```bash
   npm i -g @railway/cli
   railway login
   railway init
   railway up
   ```

4. **Set environment variables** in Railway dashboard:
   - `DATABASE_URL` — auto-set if you link the PostgreSQL service
   - `JWT_SECRET` — set a strong random string
   - `NODE_ENV` — `production`

5. **Deploy** — Railway auto-deploys on push

## API Endpoints

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Get current user |

### Projects
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/projects` | List user's projects |
| POST | `/api/projects` | Create project |
| GET | `/api/projects/:id` | Get project |
| PUT | `/api/projects/:id` | Update project (Admin) |
| DELETE | `/api/projects/:id` | Delete project (Admin) |
| GET | `/api/projects/:id/members` | List members |
| POST | `/api/projects/:id/members` | Add member (Admin) |
| DELETE | `/api/projects/:id/members/:userId` | Remove member (Admin) |

### Tasks
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/tasks/project/:projectId` | List project tasks |
| POST | `/api/tasks` | Create task (Admin) |
| PUT | `/api/tasks/:id` | Update task |
| DELETE | `/api/tasks/:id` | Delete task (Admin) |

### Dashboard
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/dashboard` | Dashboard stats |

## Database Schema

```
Users ──┐
        ├── ProjectMembers ──── Projects
        ├── Tasks (assigned_to)
        └── Tasks (created_by) ─── Projects
```

## License

MIT
