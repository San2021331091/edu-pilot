-- Mark course content created from DeepSeek and persist each random quiz selection.
ALTER TABLE "Course" ADD COLUMN "isAiGenerated" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Quiz" ADD COLUMN "questionsPerAttempt" INTEGER;

CREATE TABLE "QuizAttemptQuestion" (
    "attemptId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "points" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "QuizAttemptQuestion_pkey" PRIMARY KEY ("attemptId", "questionId")
);

CREATE UNIQUE INDEX "QuizAttemptQuestion_attemptId_order_key"
    ON "QuizAttemptQuestion"("attemptId", "order");
CREATE INDEX "QuizAttemptQuestion_questionId_idx"
    ON "QuizAttemptQuestion"("questionId");

ALTER TABLE "QuizAttemptQuestion" ADD CONSTRAINT "QuizAttemptQuestion_attemptId_fkey"
    FOREIGN KEY ("attemptId") REFERENCES "QuizAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuizAttemptQuestion" ADD CONSTRAINT "QuizAttemptQuestion_questionId_fkey"
    FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
