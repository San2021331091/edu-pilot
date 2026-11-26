-- Add lesson-bound image and video generation projects.
CREATE TYPE "LearningMediaType" AS ENUM ('IMAGE', 'VIDEO');

CREATE TYPE "LearningMediaPurpose" AS ENUM ('CONCEPT_DIAGRAM', 'WORKED_EXAMPLE', 'REAL_WORLD_APPLICATION');

CREATE TABLE "LearningMediaProject" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "providerProjectId" TEXT,
    "type" "LearningMediaType" NOT NULL,
    "purpose" "LearningMediaPurpose" NOT NULL,
    "prompt" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'submitting',
    "creditsCharged" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LearningMediaProject_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "LearningMediaProject_providerProjectId_key" ON "LearningMediaProject"("providerProjectId");

CREATE INDEX "LearningMediaProject_userId_createdAt_idx" ON "LearningMediaProject"("userId", "createdAt");

CREATE INDEX "LearningMediaProject_lessonId_createdAt_idx" ON "LearningMediaProject"("lessonId", "createdAt");

ALTER TABLE "LearningMediaProject" ADD CONSTRAINT "LearningMediaProject_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "LearningMediaProject" ADD CONSTRAINT "LearningMediaProject_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
