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
DEFAULT_ADMIN_EMAIL=admin@edupilot.demo
DEFAULT_ADMIN_PASSWORD=omBGBsIoDEsnq6TkTsV3jpPL!a1
```

For the isolated local hackathon demo, the seeded administrator signs in with:

- **Email:** `DEFAULT_ADMIN_EMAIL` (defaults to `admin@edupilot.demo`)
- **Password:** `2` (demo-only)

The student and teacher demo accounts also use the demo password `2`. These intentionally fake credentials are only for an isolated local demo. Never reuse them on a shared or deployed environment; replace them with strong, private values before exposing the app to a network. If `DEFAULT_ADMIN_PASSWORD` is left blank, the seed script uses `DEMO_PASSWORD` for the administrator.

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

### Deploy frontend and backend together on Vercel

The root `vercel.json` routes the Next.js frontend, NestJS API, and Socket.IO endpoint through one Vercel deployment URL. In the Vercel project settings, choose **Services** as the framework and keep the repository root as the project root. Add the backend environment variables from `.env.example` to the Vercel project and set `NEXT_PUBLIC_API_URL` to `/api/v1`. Set `FRONTEND_ORIGIN` to the deployed Vercel origin. Vercel provides `PORT` to the backend service.

The existing `npm run dev` command still starts the frontend on port 3000 and the API on port 4000. Set `NEXT_PUBLIC_API_URL=/api/v1` when running `vercel dev` from the repository root to exercise Vercel's shared-origin routing locally.

## Demo accounts

The seed script creates these accounts:

| Role | Email | Password |
| --- | --- | --- |
| Student | `student@edupilot.demo` | `2` (local demo only) |
| Teacher | `teacher@edupilot.demo` | `2` (local demo only) |
| Admin | `admin@edupilot.demo` | `2` (local demo only) |

These public demo credentials are not secure and must not be used outside an isolated local demo. The seed data includes a math course, a study room, and example mastery levels for the student. Quiz submissions update persisted mastery evidence.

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
| AI tutoring, topic explanations, and course/question generation | `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` |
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
