# EduPulse — Student Management Portal

[![Student Management Portal CI](https://github.com/anshika-pal-dev/student-management-portal/actions/workflows/ci.yml/badge.svg)](https://github.com/anshika-pal-dev/student-management-portal/actions/workflows/ci.yml)
[![Deploy Frontend to GitHub Pages](https://github.com/anshika-pal-dev/student-management-portal/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/anshika-pal-dev/student-management-portal/actions/workflows/deploy-pages.yml)

**Frontend Live URL:** [https://anshika-pal-dev.github.io/student-management-portal/](https://anshika-pal-dev.github.io/student-management-portal/)

A full-stack, role-based **Student Management Portal** built with **React + TypeScript + Vite + Redux Toolkit + Tailwind CSS** on the frontend and **FastAPI + SQLAlchemy + Alembic + JWT/bcrypt** on the backend, supporting SQLite in development and PostgreSQL (Neon / Supabase) in production.

---

## Screenshots

| Login (Role Quick-Fill) | Admin Dashboard |
| :---: | :---: |
| ![Login Screen](./docs/screenshots/login.png) | ![Admin Dashboard](./docs/screenshots/admin-dashboard.png) |

| Teacher Analytics | Student Report Card & Chart |
| :---: | :---: |
| ![Teacher Dashboard](./docs/screenshots/teacher-dashboard.png) | ![Student Dashboard](./docs/screenshots/student-dashboard.png) |

| Student Portal (Dark Mode) |
| :---: |
| ![Student Dark Mode](./docs/screenshots/student-dark.png) |

---

## Roles & Features

### Admin
- Full CRUD for **Students**, **Teachers**, **Classes**, **Subjects**, and **Exams**
- Assign students to classes and individual subjects
- Overview dashboard with **Total Students**, **Average Marks %**, **Attendance Rate %**, and class-by-class performance breakdown

### Teacher
- Scoped access to their assigned classes and subjects
- Bulk & single **Exam Marks** entry with validation against `max_marks`
- Daily **Attendance** marking (`Present`, `Late`, `Absent`, with one-click Mark All Present)
- **Class Performance Analytics** showing Top Scorer, Class Average, Attendance Rate, Students Below an adjustable threshold, and full class rankings

### Student
- View personal marks, subject-wise & overall attendance %, and academic report card
- **Performance Over Time** line/area chart across scheduled exams
- **Download Official Report Card as PDF** (`GET /students/{id}/report-card/pdf` rendered via ReportLab)

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Redux Toolkit, Tailwind CSS v4, Lucide React
- **Backend:** FastAPI, SQLAlchemy 2, Alembic, PyJWT, bcrypt, ReportLab
- **Database:** SQLite (local dev) · PostgreSQL on Neon / Supabase (production)
- **Testing:** Pytest + HTTPX (backend), Vitest + React Testing Library (frontend)
- **Deployment & CI:** Vercel (frontend), Render (backend), GitHub Actions (CI)

---

## Database Schema

- `users (id, name, email, password_hash, role, created_at)`
- `students (id, user_id, roll_no, class_id)`
- `classes (id, name, year)`
- `subjects (id, name, class_id, teacher_id)`
- `student_subjects (id, student_id, subject_id)`
- `exams (id, name, date, max_marks)`
- `marks (id, student_id, subject_id, exam_id, marks_obtained)`
- `attendance (id, student_id, subject_id, date, status)`

---

## Key API Endpoints (Interactive Docs at `/docs`)

| Method & Path | Access | Purpose |
| :--- | :--- | :--- |
| `POST /auth/login`, `GET /auth/me` | Public / Auth | JWT login & current user profile |
| `GET /admin/overview` | Admin | Portal KPIs & class breakdown |
| `GET/POST/PUT/DELETE /students` | Admin / Scoped | Student CRUD & class/subject assignment |
| `GET/POST/PUT/DELETE /teachers`, `/classes`, `/subjects`, `/exams` | Admin / Scoped | Faculty & academic catalog management |
| `POST /marks`, `POST /marks/bulk`, `GET /students/{id}/marks` | Teacher / Admin / Self | Record & retrieve exam marks |
| `POST /attendance`, `POST /attendance/bulk`, `GET /students/{id}/attendance` | Teacher / Admin / Self | Mark daily attendance & summary |
| `GET /students/{id}/report-card`, `GET /students/{id}/report-card/pdf` | Self / Teacher / Admin | JSON report card & downloadable PDF |
| `GET /classes/{id}/analytics` | Teacher / Admin | Top scorer, average & threshold watch list |

---

## Demo Credentials (Pre-seeded on First Run)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@portal.edu` | `Admin@123` |
| **Teacher** | `vikram@portal.edu` | `Teacher@123` |
| **Student** | `aarav@portal.edu` | `Student@123` |

*(Quick-fill demo buttons are also built into the login screen.)*

---

## Local Development Setup

### 1. Backend (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload --port 8000
```

Interactive Swagger docs will be available at `http://127.0.0.1:8000/docs`.

### 2. Frontend (React + Vite)

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:5173`.

### 3. Running Tests

```bash
# Backend tests
cd backend && pytest -v

# Frontend tests & production build
cd frontend && npm test && npm run build
```

---

## Free Deployment (GitHub Pages + Render)

1. **Frontend (GitHub Pages — Automated):** `.github/workflows/deploy-pages.yml` automatically builds and deploys `frontend/` to `https://anshika-pal-dev.github.io/student-management-portal/`.
2. **Backend (Render Free Tier):** In Render → **New + → Blueprint**, connect `anshika-pal-dev/student-management-portal`. `render.yaml` pre-configures SQLite (`sqlite:///./portal.db`), `AUTO_SEED_DEMO=true`, and `CORS_ORIGINS=https://anshika-pal-dev.github.io`. (Swap `DATABASE_URL` to a free Neon/Supabase PostgreSQL URI anytime for persistent production storage.)
3. **Link Frontend to Backend:** Add `VITE_API_URL=https://<your-render-service>.onrender.com` under GitHub Repository **Settings → Secrets and variables → Actions → Variables** and re-run the Pages workflow (or paste the Render URL directly in the **API URL** panel on the login page).
