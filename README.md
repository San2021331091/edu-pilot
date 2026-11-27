# EduPilot

EduPilot is an adaptive learning platform for students and teachers. Students can explore courses, practice with lessons and quizzes, track topic mastery, and follow explainable study plans. Teachers can author and publish course content, review AI-assisted drafts, and support learners in collaborative study rooms.

## Features

- **Personalized learning:** Diagnostic results and quiz performance inform learner mastery and time-bounded study plans.
- **Explainable recommendations:** The deterministic planner prioritizes activities and explains its selections.
- **Courses and assessments:** Students enroll in published courses, study lessons, and complete quizzes. Teachers author courses and manage question banks.
- **AI-assisted tools:** Optional AI services support tutoring, teacher authoring, voice interaction, and lesson media generation.
- **Live study rooms:** Students and teachers can collaborate using versioned shared work, persisted chat, and browser-based audio/video calls.
- **Role-based access:** Student, teacher, and admin experiences are protected by authenticated API access.

## Technology

| Area | Technologies |
| --- | --- |
| Frontend | Next.js, React, TypeScript, Redux Toolkit, RTK Query |
| Backend | NestJS, Node.js, REST APIs |
| Database | PostgreSQL, Prisma |
| Real-time collaboration | Socket.IO, WebRTC |
| Forms and validation | React Hook Form, Zod, class-validator |
| Visualization | Recharts |

## Requirements

- Node.js 20.9 or newer
- npm 10 or newer
- PostgreSQL 16 or newer, or Docker Compose

## Getting started

### 1. Configure the environment

Copy `.env.example` to `.env`. Configure the database connection, JWT secrets, and private demo account passwords before seeding:

```env
DB_URL=postgresql://edupilot:edupilot@localhost:5432/edupilot?schema=public
JWT_ACCESS_SECRET=<generate-a-long-random-secret>
JWT_REFRESH_SECRET=<generate-a-different-long-random-secret>
DEMO_PASSWORD=<set-a-private-demo-password>
DEFAULT_ADMIN_EMAIL=admin@edupilot.demo
DEFAULT_ADMIN_PASSWORD=<set-a-private-admin-password>
```

The seeded administrator signs in with:

- **Email:** `DEFAULT_ADMIN_EMAIL` (defaults to `admin@edupilot.demo`)
- **Password:** the private value configured in `DEFAULT_ADMIN_PASSWORD`

Set `DEFAULT_ADMIN_PASSWORD` before running the seed command. If it is left blank, the seed script uses `DEMO_PASSWORD` for the administrator. The student and teacher demo accounts also use `DEMO_PASSWORD`. Do not put real passwords, API keys, or other secrets in this README or source control.

### 2. Start PostgreSQL

To run the repository's local PostgreSQL container:

```sh
docker compose up -d postgres
```

The Compose configuration creates a local database named `edupilot` with the development user `edupilot`. For any non-local environment, use your own database and credentials.

### 3. Install, migrate, and seed

From the repository root:

```sh
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
```

### 4. Start the application

```sh
npm run dev
```

- Web application: <http://localhost:3000>
- API: <http://localhost:4000>
- Swagger documentation: <http://localhost:4000/api/docs>

## Demo accounts

The seed script creates these accounts:

| Role | Email | Password |
| --- | --- | --- |
| Student | `student@edupilot.demo` | `DEMO_PASSWORD` from `.env` |
| Teacher | `teacher@edupilot.demo` | `DEMO_PASSWORD` from `.env` |
| Admin | `DEFAULT_ADMIN_EMAIL` (default: `admin@edupilot.demo`) | `DEFAULT_ADMIN_PASSWORD` from `.env` |

For a local demo, use private values in `.env`; do not commit them or share them in public materials. The seed data includes a math course, a study room, and example mastery levels for the student. Quiz submissions update persisted mastery evidence.

## Main workflows

- **Students:** Browse and enroll in published courses, study lessons, take quizzes, review mastery, create time-bounded study plans, and join study rooms.
- **Teachers:** Create and publish courses, generate optional AI drafts, review question banks, and view course analytics.
- **Administrators:** Manage account roles and review platform audit activity.
- **Profiles:** Register as a student or teacher, edit profile details, and optionally upload a profile photo.
- **Study rooms:** Collaborate on shared notes and activities, use persisted text chat, or start a browser-based audio/video call.

## Optional integrations

Core learning workflows run without external AI providers. Set provider credentials in the backend `.env` only when enabling the corresponding features:

| Feature | Environment variables |
| --- | --- |
| AI tutoring and course/question generation | `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` |
| Topic explanations | `FREEMODEL_API_KEY` |
| Live voice agent | `CARTESIA_API_KEY`; optional `FISH_API_KEY` fallback |
| Lesson image/video generation | `MAGICHOUR_AI_API_KEY` |
| Generated course cover images | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` |
| Profile photo uploads | `IMGBB_API_KEY` |

AI provider keys remain server-side. The planner is deterministic and does not rely on an AI response. `AI_FREE_ONLY=true` restricts OpenRouter requests according to the model-pricing check described in the environment configuration and backend implementation; otherwise the explicitly configured model may be paid.

Study room audio/video uses WebRTC peer-to-peer media. Calls require a secure browser context (localhost or HTTPS) and microphone/camera permission. STUN is used for direct connectivity; some networks may require a TURN relay.

## Development commands

Run these commands from the repository root:

```sh
npm run lint
npm run build
npm run db:generate
npm run db:migrate
npm run db:seed
```

The backend test suite can be run with:

```sh
npm test --workspace backend
```

## Architecture notes

The NestJS API owns authentication, role checks, resource access, persistence, quiz scoring, mastery calculation, recommendation ranking, and study-room authorization. Prisma provides typed access to PostgreSQL. The Next.js frontend uses Redux Toolkit and RTK Query for shared API state.

The planner ranks activities using factors such as mastery deficit, recent accuracy, prerequisite readiness, duration, and recency. It selects a feasible ordered set within the learner's available time and returns reasons for selected or deferred activities. Study-room updates include an expected version; stale updates are rejected so they cannot overwrite newer saved state.

## Security

- Keep `.env` files and all provider credentials out of source control.
- Use strong, unique JWT secrets and admin/demo passwords.
- Set `FRONTEND_ORIGIN` to the deployed frontend origin when deploying.
- Use HTTPS, secure cookies, a production database, and deployment-specific secrets in hosted environments.

## Project scope

EduPilot includes the core student learning path, teacher content authoring, deterministic planning, and persistent real-time study rooms. Production deployment infrastructure, identity federation, and a full administrative console require environment-specific configuration and are outside the current implementation scope.
