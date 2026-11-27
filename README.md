# EduPilot

EduPilot is a cross-subject adaptive education platform for foundational through advanced learning. Students enroll in courses, build understanding from lessons, track topic mastery, get explainable study plans, and collaborate in versioned study rooms. Teachers can author courses for their subject and level or use AI to draft new course material.

## Hackathon use case

The hackathon demo follows a learner preparing for a foundational math assessment who has only 30 minutes to study. A short diagnostic shows uneven understanding: fractions at 35%, linear equations at 82%, and proportional reasoning at 48%. EduPilot uses those saved results to prioritize a weak prerequisite, fit a feasible set of activities into the learner's time, and explain why each activity was selected. This math course is a concrete demo scenario, not a subject restriction: teachers can author courses across subjects, and AI course generation supports beginner, intermediate, and advanced levels. The learner can practice a practical application of ratios while a teacher reviews progress and helps in a live study room.

This scenario connects the product's two competition challenges to a student need: the deterministic planner makes and explains a constrained learning decision (A02), and the versioned study room synchronizes shared work between classmates without losing newer updates (A01). The mastery values shown on the public page are seeded demo evidence, not population statistics. Quiz submissions create and update the learner's persisted mastery evidence.

## Requirements

- Node.js 20.9 or newer
- PostgreSQL 16 or newer (or Docker Compose)
- npm 10 or newer

## Local setup

1. Copy `.env.example` to `.env` and set `DB_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and private demo/admin passwords. Set `IMGBB_API_KEY` for profile photo uploads. The student voice agent needs `OPENROUTER_API_KEY`, an explicit `OPENROUTER_MODEL`, and `CARTESIA_API_KEY`; all provider keys stay on the backend. Fish Audio can be configured with `FISH_API_KEY` as the speech-generation fallback.
2. Start PostgreSQL with `docker compose up -d postgres`, or use your own PostgreSQL database.
3. Install and initialize the app:

   ```sh
   npm install
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```

4. Open <http://localhost:3000>. The API and Swagger docs are at <http://localhost:4000/api/docs>.

The seed command creates demo users at `student@edupilot.demo`, `teacher@edupilot.demo`, and `admin@edupilot.demo` (or `DEFAULT_ADMIN_EMAIL` if set). Student and teacher passwords use local `DEMO_PASSWORD`; the admin uses `DEFAULT_ADMIN_PASSWORD` or falls back to `DEMO_PASSWORD`. Keep both passwords private. The seeded student starts with the specification’s 35%, 82%, and 48% mastery scenario so the time and prerequisite constraints can be demonstrated; subsequent mastery is recalculated from persisted quiz answers.

## Workflows

- **Student:** browse and enroll in published courses, chat with the AI tutor in general mode or with enrolled course context, take quizzes, review results and mastery, generate a time-bounded study plan, update plan-item status, create/join study rooms.
- **Teacher:** generate original course drafts with DeepSeek, generate question drafts from published lessons, review and approve questions, create quizzes from those AI questions, publish courses, and view course analytics. Each randomized quiz attempt stores its own question selection for consistent grading.
- **Admin:** sign in as `admin@edupilot.demo` (or the configured `DEFAULT_ADMIN_EMAIL`), manage student/teacher/admin roles, and inspect platform audit activity through protected admin pages.
- **Profiles and signup:** register as a student or teacher, add an optional profile photo, and edit your name, email, and photo later from **My profile**. Profile photos are stored by ImgBB through the API; the ImgBB key stays on the server.
- **Study rooms:** shared updates carry a monotonically increasing version, are checked against the submitted expected version, and are stored in PostgreSQL before they are broadcast. Text chat is persisted and delivered live to room members. Audio and video use browser WebRTC peer-to-peer media; authenticated Socket.IO relays only call invitations and SDP/ICE signaling. Calls use STUN for direct connectivity and require a secure context (localhost or HTTPS) plus microphone/camera permission. A TURN relay may be needed on restrictive networks.
- **AI:** OpenRouter is backend-only. The configured `OPENROUTER_MODEL` is used as-is; there is no automatic paid-model fallback. Set `AI_FREE_ONLY=true` to allow only an exact `deepseek/...` model that OpenRouter's live model list confirms has zero prompt, completion, and request price. `openrouter/free` is rejected in this mode because its model/provider can change. `AI_FREE_ONLY=false` permits the explicitly configured model, which may be paid. Teachers can generate course outlines and lessons, then generate question banks from published lessons. The student AI Chat is conversational and can use published material from an enrolled course. Topic explanations use Freemodel's `claude opus 4.6` model when `FREEMODEL_API_KEY` is configured. Chat transcripts stay in the browser session; only AI usage metadata is saved. Planner decisions remain deterministic.
- **Live voice agent:** students can open **Live Chat With AI** from AI Studio, stream microphone audio to Cartesia for live transcription, receive answers from the configured OpenRouter model, and hear replies through the Three.js avatar. Cartesia uses the Corey supportive young-adult voice for speech generation; if Cartesia TTS fails, Fish Audio is tried as a fallback. `CARTESIA_API_KEY` and the optional `FISH_API_KEY` stay server-side. The frontend receives a short-lived, STT-only Cartesia token for its live WebSocket. `CARTESIA_STT_MODEL`, `CARTESIA_TTS_MODEL`, `CARTESIA_TTS_VOICE_ID`, and `FISH_MODEL` can override the defaults. The optional rigged avatar URL is `NEXT_PUBLIC_AI_AVATAR_GLB_URL`; without one, the supplied sprite animation is used to move the mouth during speech.
- **Learning media:** students and teachers can generate one lesson-bound image or a short silent teaching clip through Magic Hour. The backend builds prompts only from published EduPilot lesson content, verifies course access, keeps the Magic Hour key server-side, limits generation rate, and stores project ownership/status. Generation spends Magic Hour account credits; the UI shows the charge or estimate returned by the provider.
- **Homepage artwork:** five hero carousel banners were generated with Cloudflare Workers AI (`@cf/black-forest-labs/flux-1-schnell`) and are served as local JPEGs from `frontend/public/images/hero-carousel/`. Published course covers are generated on demand by the backend, which keeps Cloudflare credentials private and caches generated images. Set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in `.env` to enable generation; the API token needs Workers AI permission.

## Hackathon demo walkthrough

1. Start the app and seed the database using the setup steps above. Sign in as `student@edupilot.demo` with `DEMO_PASSWORD`, or as the default administrator using `DEFAULT_ADMIN_EMAIL` and `DEFAULT_ADMIN_PASSWORD`.
2. On the student dashboard, inspect the seeded mastery evidence and generate a 30-minute plan. Open the study plan to see the ranking evidence, prerequisite handling, and any activity deferred by the time limit.
3. Open the recommended lesson, then try the course's **Starting point check** quiz. Its submitted answers are persisted and update mastery, so a newly generated plan can respond to the learner's latest evidence. The course also includes a grocery unit-price lesson that applies proportional reasoning to an everyday choice.
4. Open **Study rooms** in two authorized browser sessions and join **Foundations study room**. Update its shared activity or notes in one session and observe the saved version arrive in the other. Reconnecting reloads the current server snapshot; a stale update is rejected so it cannot replace newer room state.
5. Sign in as `teacher@edupilot.demo` to show course authoring, teacher-reviewed question drafts, and course progress. Use the local `DEMO_PASSWORD`.

Use the local seed output for credentials during a presentation; never put the generated password or a real secret in slides, source control, or a public demo description.

## API and architecture

The NestJS API owns auth, role checks, resource ownership, persistence, quiz scoring, mastery calculation, recommendation ranking, and real-time room authorization. PostgreSQL is accessed through Prisma. The Next.js frontend uses Redux Toolkit and RTK Query for shared API data, React Hook Form and Zod for forms, Socket.IO for live room state, and Recharts for progress visualization.

The planner scores topics using mastery deficit, recent accuracy, prerequisite readiness, activity duration, and recency. It chooses a feasible ordered subset within the student's available minutes and returns reasons/evidence with deferred activities. A room update with a stale expected version is rejected with HTTP 409; clients reconcile by fetching the current server snapshot.

The student voice-agent API routes include `POST /api/v1/ai/voice/stt-token` for a short-lived Cartesia live-STT token, `POST /api/v1/ai/voice/transcribe` for batch transcription, `POST /api/v1/ai/voice/chat`, and `POST /api/v1/ai/voice/speak`. Each route requires a student access token. Batch transcription accepts multipart audio field `audio` (up to 25 MB); text/chat history stays in the browser, and speech returns audio bytes (Cartesia WAV or Fish MP3 fallback). See Cartesia's current [realtime STT](https://docs.cartesia.ai/api-reference/stt/turns/websocket), [access-token](https://docs.cartesia.ai/api-reference/auth/access-token), [TTS](https://docs.cartesia.ai/api-reference/tts/bytes), and [voice selection](https://www.cartesia.ai/migrate/rime) docs for provider setup. OpenRouter free-only mode checks the model's live [model pricing data](https://openrouter.ai/docs/api/api-reference/models/get-models) before sending student text.

## Environment

See `.env.example`. `DB_URL` is the required database connection. Add a private `OPENROUTER_API_KEY` to enable DeepSeek course generation, question drafting, and chat; add `FREEMODEL_API_KEY` for topic explanations; add `MAGICHOUR_AI_API_KEY` for lesson-bound image and video generation. Do not commit `.env` or real credentials. Set `FRONTEND_ORIGIN` to the deployed frontend origin before deployment. Use HTTPS, secure cookies, a strong JWT secret, and production database migrations in hosted environments.

## Current implementation scope

This repository is designed to run locally with seeded demonstration data. It includes the core student learning path, teacher content authoring, deterministic planning, and persistent real-time rooms. Deployment infrastructure, production identity federation, and a full administrative console require environment-specific configuration and are not claimed as completed here.
