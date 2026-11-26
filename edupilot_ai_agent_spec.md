# EduPilot --- AI-Powered Personalized Learning Platform

## AI Coding Agent Project Specification

> **Project goal:** Build a responsive (responsive for all devices) production-minded, fully functional
> educational platform that diagnoses a learner's knowledge gaps,
> creates an adaptive study plan, delivers quizzes, and adjusts the
> learner's next steps using performance data.
>
> **Competition:** Hack the Vibe 2026 --- Educational Problem Solver
> track.
>
> **Declared advanced challenges:** - **A02 --- Intelligent Decisions &
> Optimization** - **A01 --- Real-Time Data Synchronization**

This document is the source of truth for the AI coding agent. Implement
the application as a working system, not a static UI prototype. Do not
claim a feature is complete until its end-to-end workflow works and has
been tested.

------------------------------------------------------------------------

## 1. Technology Stack

### Frontend

-   **Next.js** with the App Router and TypeScript.
-   **shadcn/ui** for accessible, reusable UI components.
-   **Tailwind CSS** for styling.
-   **Redux Toolkit** for shared client state; use RTK Query for API
    data fetching and caching where appropriate.
-   React Hook Form and Zod for forms and client-side validation.
-   Socket.IO client for real-time learning-room updates.
-   Recharts for analytics and progress visualizations.

### Backend

-   **NestJS** with TypeScript and a modular architecture.
-   REST API documented with Swagger/OpenAPI.
-   Socket.IO through a NestJS WebSocket Gateway for real-time features.
-   **PostgreSQL** as the primary database.
-   **Prisma ORM** for schema management, migrations, and database
    access.
-   Redis may be added for Socket.IO scaling, caching, or background
    jobs if genuinely needed; do not make it a prerequisite for the
    first working version.

### AI integration

-   **OpenRouter API**, called only from the NestJS backend.
-   Store the OpenRouter API key in a backend environment variable.
    Never expose it to the browser.
-   Keep the model configurable through environment variables. Do not
    hardcode a model that may become unavailable.
-   Validate and constrain AI output with Zod or equivalent server-side
    schemas.
-   Treat AI output as untrusted input. Validate it before storing or
    using it in application logic.
-   The core platform must remain usable when OpenRouter is unavailable.
    Provide clear errors and deterministic non-AI fallbacks for
    essential learning workflows.

### Suggested deployment

-   Frontend: Vercel or another Next.js-compatible host.
-   Backend: a Node.js-compatible host.
-   Database: managed PostgreSQL.
-   Configure production CORS, WebSocket origins, secrets, and database
    migrations explicitly.

------------------------------------------------------------------------

## 2. Product Vision and Users

EduPilot helps students learn more effectively by adapting study
activities to demonstrated understanding rather than assigning the same
sequence to everyone.

### User roles

1.  **Student**
    -   Takes diagnostic and topic quizzes.
    -   Views strengths, weaknesses, and progress.
    -   Receives and follows a personalized study plan.
    -   Joins real-time study rooms.
    -   Reviews explanations and learning recommendations.
2.  **Teacher**
    -   Creates and manages courses, topics, lessons, and question
        banks.
    -   Assigns quizzes and learning activities.
    -   Monitors class-level and individual progress for their own
        courses.
    -   Joins or moderates study rooms where authorized.
3.  **Administrator**
    -   Manages users, roles, and platform-wide records.
    -   Reviews platform activity and audit logs.
    -   Has administrative access without bypassing auditability.

Enforce permissions on the backend. Hiding a button in the frontend is
not authorization.

------------------------------------------------------------------------

## 3. Core Product Modules

Build these as interconnected modules with complete workflows.

### Module A --- Authentication and user profiles

-   Registration, login, logout, and session refresh.
-   Secure password hashing if local password authentication is
    implemented.
-   Role-based access control for Student, Teacher, and Admin.
-   Profile and learning preferences.
-   Protected routes and API endpoints.
-   Revoke or invalidate refresh sessions on logout.
-   Never store plaintext passwords or secrets.

### Module B --- Courses and learning content

-   Teachers create, edit, publish, archive, and delete their own
    courses.
-   Courses contain ordered topics and lessons.
-   Students can browse published courses and enroll.
-   Store lesson content and learning objectives.
-   Enforce teacher ownership and student enrollment rules.
-   Include search, filtering, sorting, and pagination.

### Module C --- Diagnostic assessment and quizzes

-   Support question types such as single-choice and multiple-choice
    initially.
-   Teachers create question banks and quizzes associated with topics.
-   Students submit answers and receive results.
-   Validate answer ownership, quiz availability, attempt limits, and
    submission state on the backend.
-   Prevent duplicate or replayed submissions.
-   Store attempts and per-question results so the platform can
    calculate topic-level mastery.
-   Show explanations after submission according to quiz settings.

### Module D --- Learning analytics

-   Calculate accuracy, attempts, topic mastery, quiz history, and
    progress over time from persisted records.
-   Clearly distinguish measured values from estimates.
-   Show strengths and topics needing improvement.
-   Use server-side aggregation for authoritative analytics.
-   Handle empty histories and missing values safely.

### Module E --- Personalized study planner

-   Generate a study plan based on topic mastery, learning objectives,
    available study time, and due dates where supplied.
-   Recommend the next topic and an appropriate activity.
-   Explain why each recommendation was made.
-   Allow a student to accept, dismiss, or mark a recommendation
    complete.
-   Recalculate recommendations when new assessment results arrive.
-   Keep a record of plan versions and recommendation outcomes.

### Module F --- Real-time collaborative study rooms

-   Students can create or join authorized rooms.
-   Broadcast room membership, shared activity state, and relevant
    progress updates through Socket.IO.
-   Use authenticated WebSocket connections and verify room membership
    server-side.
-   Ensure a user cannot subscribe to or publish into an unauthorized
    room.
-   Handle reconnects and stale client state.
-   Persist important room activity; do not treat an in-memory socket
    event as the only record of a critical action.

------------------------------------------------------------------------

## 4. Advanced Challenge A02 --- Intelligent Decisions & Optimization

This challenge must be more than sending a prompt to an AI API.
Implement a verifiable decision process.

### Required decision engine

Create a backend service that ranks candidate learning activities using
explicit inputs and documented rules.

Suggested inputs: - Topic mastery score. - Recent quiz accuracy. -
Number of failed or skipped attempts. - Topic prerequisites. - Estimated
activity duration. - Student's available study time. - Learning goal or
target date, if provided.

Suggested behavior: 1. Identify topics below a configurable mastery
threshold. 2. Check prerequisite topics before recommending advanced
topics. 3. Prioritize weak, high-relevance topics. 4. Fit activities
into the student's available study time. 5. Avoid recommending the same
activity repeatedly when it has just been completed. 6. Return a ranked
list with a human-readable reason for each recommendation. 7. Handle
impossible constraints honestly. For example, if the requested study
time cannot fit all selected activities, return a feasible partial plan
and explain what was deferred.

### Explainability

Every recommendation should include: - The recommended topic/activity. -
Priority or ranking score. - The evidence used (for example, recent
accuracy or mastery). - A short reason understandable to a student. -
Any prerequisite or time constraint affecting the decision.

Use deterministic rules for scoring and constraint handling so the
result can be tested. OpenRouter may generate a natural-language
explanation or optional learning material, but it must not silently
override the validated decision engine.

### AI-assisted content

Use OpenRouter for bounded tasks such as: - Drafting an explanation for
a topic. - Generating practice questions from teacher-approved lesson
material. - Rephrasing an explanation at a requested difficulty level. -
Producing a concise summary of a lesson.

For generated questions: - Validate the output against a strict
schema. - Check that required fields and answer options exist. - Reject
malformed, incomplete, or unsafe output. - Do not publish generated
questions automatically into a teacher's question bank. Require teacher
review/approval. - Clearly label AI-generated content.

### Failure and fallback behavior

-   Add request timeouts and bounded retries for transient failures.
-   Handle rate limits, invalid responses, and provider outages.
-   Do not retry indefinitely.
-   Return a useful user-facing error.
-   Preserve the student's existing plan if generation fails.
-   Provide a deterministic fallback recommendation based on stored
    mastery data.

### A02 demonstration scenario

Create a test student with: - Topic A mastery: 35%. - Topic B mastery:
82%. - Topic C mastery: 48%, with Topic A as a prerequisite. - Available
study time: 30 minutes. - Candidate activities with known durations.

Demonstrate that the engine prioritizes weak prerequisite topics,
respects the 30-minute limit, explains its ranking, and returns a
feasible partial plan if all activities cannot fit.

------------------------------------------------------------------------

## 5. Advanced Challenge A01 --- Real-Time Data Synchronization

Implement real-time behavior that can be demonstrated with two separate
browser sessions.

### Required behavior

-   Two or more authorized users join the same study room.
-   When one user updates shared room activity state, other users
    receive the update without refreshing.
-   Show current room participants and relevant activity status.
-   Include server-generated event identifiers or version numbers to
    detect stale updates.
-   Persist authoritative shared state in PostgreSQL.
-   On reconnect, clients fetch the latest authoritative state and
    reconcile missed events.
-   Handle duplicate event delivery safely.
-   Validate every event payload and the sender's room permissions.

### Conflict handling

For shared records: - Include a version or revision field. - Use
optimistic concurrency checks or database transactions. - Reject stale
writes with a clear conflict response, or safely resolve them using a
documented policy. - Never allow the client to overwrite newer server
state merely because it reconnected later.

### Suggested event names

-   `room.join`
-   `room.leave`
-   `room.state.updated`
-   `room.participant.joined`
-   `room.participant.left`
-   `room.sync.required`

Use consistent typed event payloads and document them. Do not trust
client-supplied user IDs; derive identity from the authenticated socket.

### A01 demonstration scenario

1.  Open the same study room in two separate browser sessions.
2.  Change the shared activity state in session one.
3.  Verify session two receives and displays the update immediately.
4.  Disconnect session two, update the room in session one, then
    reconnect session two.
5.  Verify session two fetches the latest state.
6.  Simulate two conflicting updates and demonstrate the chosen conflict
    policy.

------------------------------------------------------------------------

## 6. Suggested Database Model

Use Prisma models with UUID primary keys, timestamps, foreign keys,
indexes, and explicit deletion behavior.

Suggested entities:

-   `User`: id, name, email, passwordHash (nullable if using an external
    identity provider), role, createdAt, updatedAt.
-   `StudentProfile`: userId, learningPreferences,
    availableStudyMinutes, createdAt, updatedAt.
-   `TeacherProfile`: userId, bio, createdAt, updatedAt.
-   `Course`: id, teacherId, title, description, status, createdAt,
    updatedAt.
-   `Enrollment`: id, courseId, studentId, status, enrolledAt.
-   `Topic`: id, courseId, title, description, order, masteryThreshold.
-   `TopicPrerequisite`: topicId, prerequisiteTopicId.
-   `Lesson`: id, topicId, title, content, estimatedMinutes, status.
-   `Question`: id, topicId, createdById, type, prompt, options
    (structured JSON), correctAnswer (protected from student-facing
    responses), explanation, status, isAiGenerated.
-   `Quiz`: id, courseId, title, settings, status, createdAt.
-   `QuizQuestion`: quizId, questionId, order.
-   `QuizAttempt`: id, quizId, studentId, startedAt, submittedAt, score,
    status, idempotencyKey.
-   `QuizAnswer`: id, attemptId, questionId, submittedAnswer, isCorrect,
    awardedScore.
-   `TopicMastery`: id, studentId, topicId, masteryScore, evidenceCount,
    calculatedAt.
-   `StudyPlan`: id, studentId, version, status, createdAt.
-   `StudyPlanItem`: id, studyPlanId, topicId, lessonId (nullable),
    activityType, estimatedMinutes, priorityScore, reason, status,
    order.
-   `StudyRoom`: id, courseId (nullable), createdById, title, state
    (structured JSON), version, createdAt, updatedAt.
-   `StudyRoomMembership`: id, roomId, userId, joinedAt, leftAt.
-   `RoomEvent`: id, roomId, actorId, eventType, payload, version,
    createdAt.
-   `AuditLog`: id, actorId, action, resourceType, resourceId, metadata,
    createdAt.
-   `RefreshSession`: id, userId, tokenHash, expiresAt, revokedAt,
    createdAt.

Adjust this schema when implementation details require it, but preserve
relational integrity, authorization boundaries, and the data needed to
demonstrate the two advanced challenges. Do not expose correct answers
in quiz-fetch endpoints before submission.

------------------------------------------------------------------------

## 7. Backend Architecture --- NestJS

Use feature modules. Keep controllers thin and put business rules in
services.

Suggested structure:

``` text
backend/
  prisma/
    schema.prisma
    migrations/
  src/
    main.ts
    app.module.ts
    common/
      guards/
      decorators/
      filters/
      interceptors/
      pipes/
      dto/
    config/
    auth/
    users/
    courses/
    enrollments/
    topics/
    lessons/
    questions/
    quizzes/
    quiz-attempts/
    analytics/
    recommendations/
    ai/
    study-plans/
    study-rooms/
    audit-logs/
    health/
```

### Backend requirements

-   Use DTOs and class-validator (or an equivalent consistent validation
    approach) for all external inputs.
-   Use global validation with whitelist and rejection of unexpected
    fields.
-   Use a global exception strategy with safe, consistent error
    responses.
-   Add authentication guards and role/resource authorization guards.
-   Use Prisma transactions for multi-step operations that must succeed
    or fail together.
-   Add pagination and server-side filtering to list endpoints.
-   Add rate limiting to authentication and AI endpoints.
-   Add request logging without logging passwords, tokens, or sensitive
    prompt content.
-   Add health checks for the API and database.
-   Generate Swagger documentation.
-   Keep secrets and configuration in environment variables.

### API outline

Use `/api/v1` as the API prefix.

Auth: - `POST /auth/register` - `POST /auth/login` -
`POST /auth/refresh` - `POST /auth/logout` - `GET /auth/me`

Courses and content: - `GET /courses` - `POST /courses` -
`GET /courses/:courseId` - `PATCH /courses/:courseId` -
`DELETE /courses/:courseId` - `POST /courses/:courseId/enroll` -
`GET /courses/:courseId/topics` - `POST /topics` -
`POST /topics/:topicId/lessons`

Quizzes: - `POST /quizzes` - `GET /quizzes/:quizId` -
`POST /quizzes/:quizId/attempts` - `POST /attempts/:attemptId/submit` -
`GET /attempts/:attemptId/result`

Analytics and planning: - `GET /students/me/analytics` -
`GET /students/me/mastery` - `POST /students/me/study-plans/generate` -
`GET /students/me/study-plans/current` -
`PATCH /study-plan-items/:itemId/status`

AI: - `POST /ai/explanations` - `POST /ai/question-drafts`

Study rooms: - `POST /study-rooms` - `GET /study-rooms/:roomId` -
`POST /study-rooms/:roomId/join` - `POST /study-rooms/:roomId/leave` -
`GET /study-rooms/:roomId/events`

This is an initial API map, not a requirement to create every endpoint
before the corresponding feature is implemented. Keep request/response
DTOs documented and consistent.

------------------------------------------------------------------------

## 8. Frontend Architecture --- Next.js

Use the App Router and organize by feature rather than placing the whole
application in a few large components.

Suggested structure:

``` text
frontend/
  src/
    app/
      (public)/
        page.tsx
        login/
        register/
      (student)/
        student/
          dashboard/
          courses/
          learning-path/
          quizzes/
          analytics/
          study-rooms/
      (teacher)/
        teacher/
          dashboard/
          courses/
          question-bank/
          analytics/
      (admin)/
        admin/
          dashboard/
          users/
          audit-logs/
      layout.tsx
      providers.tsx
    components/
      ui/                 # shadcn/ui components
      shared/
      navigation/
    features/
      auth/
      courses/
      quizzes/
      analytics/
      study-plans/
      study-rooms/
    lib/
      api/
      socket/
      validations/
      utils/
    store/
      index.ts
      hooks.ts
      slices/
      services/
    types/
```

### Frontend requirements

-   Use server components by default; use client components only where
    interaction or browser APIs require them.
-   Build responsive layouts for mobile, tablet, and desktop.
-   Use shadcn/ui components consistently.
-   Use accessible labels, keyboard navigation, visible focus states,
    and semantic HTML.
-   Include loading, empty, success, and error states for every
    data-driven screen.
-   Use toast notifications for meaningful user feedback, not as a
    substitute for inline validation.
-   Protect role-specific layouts and routes, while relying on backend
    authorization as the security boundary.
-   Do not put secrets in `NEXT_PUBLIC_` environment variables.
-   Keep forms validated and show field-level errors.
-   Avoid giant page components; extract reusable components and feature
    logic.

### Redux guidance

Use Redux Toolkit for genuinely shared client state, such as: -
Auth/session UI state where appropriate. - Active study-room state. -
User interface preferences. - Cross-page client workflows.

Use RTK Query for API calls, caching, invalidation, and loading/error
states. Do not duplicate the same server data in arbitrary slices and
RTK Query caches. Do not use Redux for every local input or modal state.

### Design direction

Create a clean, modern learning product rather than a generic admin
template: - Calm, focused visual hierarchy. - Clear progress indicators
and mastery charts. - Strong distinction between learning tasks,
recommendations, and analytics. - Responsive sidebar navigation on
desktop and compact navigation on mobile. - Accessible contrast and
readable typography. - Avoid excessive gradients, animation, and
decorative cards. - Use realistic seeded demo data; do not use fake
metrics in live analytics.

------------------------------------------------------------------------

## 9. OpenRouter Integration Rules

Implement a dedicated backend `AiModule` and provider service.

### Configuration

Use environment variables such as:

``` env
OPENROUTER_API_KEY=
OPENROUTER_MODEL=
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
```

Also configure optional provider attribution headers if required by the
current OpenRouter documentation. Verify current API requirements during
implementation rather than assuming headers or model identifiers never
change.

### Implementation rules

-   Make requests from the backend only.
-   Use a configurable model identifier.
-   Set explicit timeouts and bounded retry behavior.
-   Handle non-2xx responses, rate limits, malformed JSON, and provider
    timeouts.
-   Validate the returned content against a schema.
-   Limit prompt and output sizes.
-   Do not send private student records or unnecessary personal data to
    the model.
-   Do not trust model-generated SQL, code, permissions, scores, or
    database instructions.
-   Never let AI decide whether a user is authorized.
-   Record AI usage metadata safely (task, model, status, latency,
    timestamp); avoid storing sensitive raw prompts unless there is a
    clear product need and appropriate consent.
-   Provide a mock AI provider for local development and automated
    tests.

Use structured output where supported by the selected model/provider. If
structured output is unavailable, parse and validate carefully; reject
invalid output and return a safe error or fallback.

------------------------------------------------------------------------

## 10. Security, Privacy, and Reliability

-   Hash passwords with a suitable password-hashing algorithm.
-   Use short-lived access tokens and securely handled refresh tokens.
-   Prefer secure, HttpOnly, SameSite cookies for browser refresh
    sessions; configure CSRF protections where applicable.
-   Restrict CORS to known frontend origins.
-   Validate ownership and role permissions for every resource
    operation.
-   Prevent IDOR vulnerabilities: a student must not read another
    student's private attempts or plans.
-   Do not return password hashes, refresh token hashes, or quiz answer
    keys to clients.
-   Rate-limit login, registration, AI generation, and other abuse-prone
    endpoints.
-   Validate uploaded files if file upload is introduced; restrict type
    and size.
-   Use transactions for quiz submission, mastery updates, and other
    coupled writes.
-   Use idempotency keys or unique constraints to prevent duplicate
    submissions and repeated side effects.
-   Add audit logs for sensitive administrative actions.
-   Do not commit `.env` files, API keys, tokens, or database
    credentials.
-   Provide `.env.example` files containing placeholders only.

------------------------------------------------------------------------

## 11. Mandatory Competition Requirements --- 60 Marks

The implementation must visibly and demonstrably cover all eight
requirements in the competition brief.

  ------------------------------------------------------------------------
  Requirement                                  Marks Evidence expected in
                                                     EduPilot
  --------------------- ---------------------------- ---------------------
  Complete functional                             12 At least three
  system                                             interconnected
                                                     modules and a
                                                     complete student
                                                     learning workflow

  Database integration                             8 CRUD operations,
  and persistence                                    relational data,
                                                     persistence after
                                                     reload/relogin

  Authentication and                               8 Secure login, roles,
  authorization                                      protected resources,
                                                     ownership checks

  Complex business                                10 Quiz state
  logic                                              transitions,
                                                     prerequisites,
                                                     mastery updates, plan
                                                     generation

  Dynamic data                                     6 Search, filters,
  processing                                         sorting, pagination,
                                                     analytics
                                                     calculations

  Error and edge-case                              8 Invalid input,
  handling                                           duplicate
                                                     submissions, API
                                                     failure, recovery and
                                                     useful errors

  Responsive UI and                                4 Mobile/desktop
  accessibility                                      layouts, keyboard
                                                     access, semantic
                                                     controls

  Deployment and                                   4 Accessible live
  documentation                                      deployment, public
                                                     repository, setup
                                                     instructions
  ------------------------------------------------------------------------

Do not optimize only for visual polish. Judges are expected to verify
actual behavior.

------------------------------------------------------------------------

## 12. End-to-End Demonstration Workflow

The application should support this complete demo:

1.  Register or sign in as a student.
2.  Browse published courses and enroll in one.
3.  Open a course and take a diagnostic quiz.
4.  Submit answers and persist the attempt.
5.  Calculate topic mastery from the result.
6.  Generate a personalized study plan.
7.  Show ranked recommendations and explain why each was selected.
8.  Complete a recommended activity and update its status.
9.  Open the same study room in two browser sessions.
10. Make a shared update in one session and show it in the other without
    refreshing.
11. Disconnect and reconnect one session; verify state recovery.
12. Sign in as a teacher and show course/question management and student
    progress.
13. Demonstrate invalid input, duplicate submission protection, and an
    OpenRouter failure fallback.

Use seeded demo accounts and data for reliable judging, but document the
credentials privately for the demo. Never commit real passwords or
production secrets to the public repository.

------------------------------------------------------------------------

## 13. Testing Requirements

Write automated tests as features are implemented.

### Backend

-   Unit tests for mastery calculations and recommendation ranking.
-   Unit tests for prerequisite and time-budget constraints.
-   Integration tests for authentication and role/resource
    authorization.
-   Integration tests for quiz submission and duplicate submission
    protection.
-   Integration tests for transactions and mastery updates.
-   Tests for OpenRouter success, malformed output, timeout, rate limit,
    and fallback.
-   WebSocket tests for authorization, broadcasts, reconnect
    synchronization, and stale updates.

### Frontend

-   Tests for form validation and error states.
-   Tests for role-specific navigation and protected pages.
-   Tests for quiz submission and result rendering.
-   Tests for study-plan actions.
-   Tests for real-time room updates and reconnect behavior.

### Acceptance criteria

A feature is not complete merely because its page renders. It is
complete when: - Its data is persisted where required. - The backend
validates and authorizes the operation. - Success and failure states are
handled. - Relevant automated tests pass. - The workflow can be
demonstrated in the deployed application.

------------------------------------------------------------------------

## 14. Development Order

Implement in small, verifiable milestones. Keep the application runnable
after every milestone.

### Milestone 1 --- Foundation

-   Create frontend and backend applications.
-   Configure TypeScript, linting, formatting, environment validation,
    and Git.
-   Set up PostgreSQL and Prisma migrations.
-   Add health endpoints and Swagger.
-   Configure Next.js providers, Redux Toolkit, RTK Query, and
    shadcn/ui.

### Milestone 2 --- Authentication and roles

-   Implement registration, login, refresh, logout, and current-user
    endpoints.
-   Add frontend auth flows and role-aware navigation.
-   Test resource authorization and session handling.

### Milestone 3 --- Courses and content

-   Implement course, topic, lesson, enrollment, and teacher CRUD
    workflows.
-   Add student browsing, search, filtering, and enrollment.
-   Seed realistic demo data.

### Milestone 4 --- Quizzes and mastery

-   Implement question banks, quizzes, attempts, and answer submission.
-   Add duplicate-submission protection and transactional persistence.
-   Calculate topic mastery and build the first analytics screens.

### Milestone 5 --- A02 decision engine and OpenRouter

-   Implement deterministic recommendation scoring and constraints
    first.
-   Add explainable recommendations and study-plan persistence.
-   Integrate OpenRouter for bounded educational content tasks.
-   Add validation, timeouts, retries, mock provider, and fallback
    behavior.
-   Demonstrate the infeasible/time-limited planning scenario.

### Milestone 6 --- A01 real-time study rooms

-   Implement authenticated Socket.IO connections.
-   Add room membership, persisted shared state, versions, and event
    history.
-   Add reconnect synchronization and conflict handling.
-   Demonstrate two-session behavior.

### Milestone 7 --- Quality and competition readiness

-   Complete edge-case tests.
-   Review security and authorization.
-   Improve responsive behavior and accessibility.
-   Deploy frontend, backend, and database.
-   Publish a complete README and architecture overview.
-   Record a YouTube demo showing the real workflows and both advanced
    challenges.

------------------------------------------------------------------------

## 15. AI Coding Agent Working Rules

Follow these rules throughout the project:

1.  **Inspect before changing.** Check the existing repository
    structure, package manager, scripts, and conventions before creating
    or replacing files.
2.  **Plan before large changes.** For each milestone, list the
    files/modules to create or modify and the acceptance criteria.
3.  **Work incrementally.** Implement one coherent feature at a time; do
    not generate the entire application in one uncontrolled change.
4.  **Preserve working code.** Do not overwrite existing files or remove
    features without understanding their purpose.
5.  **Use strict types.** Avoid `any`; define shared request/response
    types and validate runtime input.
6.  **No fake functionality.** Do not use hardcoded success responses,
    fake charts, or local-only mutations to pretend backend features
    work.
7.  **No secrets in code.** Use environment variables and provide
    `.env.example`.
8.  **Keep frontend and backend contracts aligned.** Update API DTOs,
    Swagger, frontend types, and tests together.
9.  **Handle failures.** Every network operation needs loading, success,
    and failure behavior.
10. **Test after each milestone.** Run lint, type checks, relevant
    tests, and production builds; fix failures before proceeding.
11. **Explain decisions.** Document meaningful trade-offs, especially
    recommendation scoring, conflict resolution, and AI fallback
    behavior.
12. **Report honestly.** At the end of each milestone, summarize what
    works, what tests were run, what remains, and any known limitations.
    Never claim deployment or tests succeeded unless verified.
13. **Avoid unnecessary complexity.** Prefer a small, reliable
    implementation over extra infrastructure that does not contribute to
    the product or judging criteria.
14. **Keep documentation current.** Update setup instructions,
    environment variables, architecture, API behavior, and demo steps as
    the project evolves.

------------------------------------------------------------------------

## 16. Definition of Done

The project is ready for submission only when all of the following are
true:

-   [ ] Student, Teacher, and Admin workflows function with
    backend-enforced permissions.
-   [ ] Courses, topics, lessons, enrollments, quizzes, and attempts
    persist in PostgreSQL.
-   [ ] Students can complete a quiz and see correctly calculated
    results and topic mastery.
-   [ ] Study plans are generated using a testable decision engine.
-   [ ] Recommendations include understandable reasons and respect
    prerequisites/time constraints.
-   [ ] OpenRouter is called only from the backend and failures have
    safe fallbacks.
-   [ ] AI-generated questions are validated and require teacher
    approval before publication.
-   [ ] Two browser sessions can synchronize study-room updates in real
    time.
-   [ ] Reconnect and conflicting updates are handled correctly.
-   [ ] Search, filtering, sorting, and analytics work on persisted
    data.
-   [ ] Invalid input, duplicate actions, and provider failures are
    tested.
-   [ ] The UI is responsive and keyboard accessible.
-   [ ] Automated tests, linting, type checks, and production builds
    pass.
-   [ ] The live deployment is accessible and matches the public GitHub
    repository.
-   [ ] README, setup instructions, architecture, environment template,
    and demo instructions are complete.
-   [ ] The YouTube presentation demonstrates the problem, core
    workflow, A01, A02, and at least one meaningful edge case.

**Final principle:** Build a reliable adaptive-learning product whose
intelligence and real-time behavior can be inspected and tested. A
polished interface is valuable, but verified functionality, correctness,
and clear engineering decisions are the priority.
