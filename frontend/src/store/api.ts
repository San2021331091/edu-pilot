import { createApi, fetchBaseQuery, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query/react';
import { clearSession, setSession } from './auth-slice';
import { AuthSession, Course, CourseDetail, LearningMedia, LearningMediaPurpose, LearningMediaType, PageResult, PublicCourse, Quiz, RoomMessage, StudyPlan, StudyRoom, User } from '@/types';
import { API_BASE_URL } from '@/lib/api-base';

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  credentials: 'include',
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as { auth: { accessToken: string | null } }).auth.accessToken;
    if (token) headers.set('authorization', `Bearer ${token}`);
    return headers;
  },
});

let refreshFlight: Promise<unknown> | null = null;
const baseQueryWithReauth: typeof rawBaseQuery = async (args, api, extraOptions) => {
  let result = await rawBaseQuery(args, api, extraOptions);
  const url = typeof args === 'string' ? args : args.url;
  if (result.error?.status === 401 && !url.includes('/auth/login') && !url.includes('/auth/register') && !url.includes('/auth/refresh')) {
    if (!refreshFlight) refreshFlight = Promise.resolve(rawBaseQuery({ url: 'auth/refresh', method: 'POST' }, api, extraOptions)).then((value) => value.data ?? null).finally(() => { refreshFlight = null; });
    const refreshed = await refreshFlight as AuthSession | null;
    if (refreshed?.accessToken && refreshed.user) {
      api.dispatch(setSession(refreshed));
      result = await rawBaseQuery(args, api, extraOptions);
    } else {
      api.dispatch(clearSession());
    }
  }
  return result as { data: unknown } | { error: FetchBaseQueryError };
};

export const api = createApi({
  reducerPath: 'api', baseQuery: baseQueryWithReauth, tagTypes: ['Auth', 'Course', 'Quiz', 'Analytics', 'Plan', 'Room', 'Admin', 'LearningMedia'],
  endpoints: (build) => ({
    register: build.mutation<AuthSession, { name: string; email: string; password: string; role: 'STUDENT' | 'TEACHER' }>({ query: (body) => ({ url: 'auth/register', method: 'POST', body }) }),
    login: build.mutation<AuthSession, { email: string; password: string }>({ query: (body) => ({ url: 'auth/login', method: 'POST', body }) }),
    refresh: build.mutation<AuthSession, void>({ query: () => ({ url: 'auth/refresh', method: 'POST' }), invalidatesTags: ['Auth'] }),
    logout: build.mutation<{ success: boolean }, void>({ query: () => ({ url: 'auth/logout', method: 'POST' }), invalidatesTags: ['Auth'] }),
    me: build.query<User, void>({ query: () => 'auth/me', providesTags: ['Auth'] }),
    profile: build.query<User & { createdAt: string }, void>({ query: () => 'profile/me', providesTags: ['Auth'] }),
    updateProfile: build.mutation<User & { createdAt: string }, { name: string; email: string }>({ query: (body) => ({ url: 'profile/me', method: 'PATCH', body }), invalidatesTags: ['Auth'] }),
    uploadProfileAvatar: build.mutation<User & { createdAt: string }, FormData>({ query: (body) => ({ url: 'profile/avatar', method: 'POST', body }), invalidatesTags: ['Auth'] }),
    publicCourses: build.query<PublicCourse[], void>({ query: () => 'public/courses' }),
    courses: build.query<PageResult<Course>, { page?: number; limit?: number; q?: string; sort?: string }>({ query: (params) => ({ url: 'courses', params }), providesTags: ['Course'] }),
    course: build.query<CourseDetail, string>({ query: (id) => `courses/${id}`, providesTags: (_r, _e, id) => [{ type: 'Course', id }] }),
    lesson: build.query<{ id: string; title: string; content: string; objectives: unknown; estimatedMinutes: number; topic: { id: string; title: string; description: string }; course: { id: string; title: string } }, string>({ query: (id) => `lessons/${id}`, providesTags: ['Course'] }),
    enroll: build.mutation<unknown, string>({ query: (id) => ({ url: `courses/${id}/enroll`, method: 'POST' }), invalidatesTags: ['Course'] }),
    createCourse: build.mutation<Course, { title: string; description: string }>({ query: (body) => ({ url: 'courses', method: 'POST', body }), invalidatesTags: ['Course'] }),
    updateCourse: build.mutation<Course, { id: string; title?: string; description?: string; status?: string }>({ query: ({ id, ...body }) => ({ url: `courses/${id}`, method: 'PATCH', body }), invalidatesTags: ['Course'] }),
    archiveCourse: build.mutation<Course, string>({ query: (id) => ({ url: `courses/${id}`, method: 'DELETE' }), invalidatesTags: ['Course'] }),
    generateCourse: build.mutation<{ id: string; title: string; status: string; isAiGenerated: boolean; reviewRequired: boolean; message: string }, { title: string; description: string; difficulty: 'beginner' | 'intermediate' | 'advanced'; topicCount: number; lessonsPerTopic: number }>({ query: (body) => ({ url: 'ai/course-drafts', method: 'POST', body }), invalidatesTags: ['Course'] }),
    createTopic: build.mutation<unknown, { courseId: string; title: string; description: string; order: number; masteryThreshold: number; prerequisiteTopicIds?: string[] }>({ query: ({ courseId, ...body }) => ({ url: `courses/${courseId}/topics`, method: 'POST', body }), invalidatesTags: ['Course'] }),
    updateTopic: build.mutation<unknown, { id: string; title?: string; description?: string; order?: number; masteryThreshold?: number }>({ query: ({ id, ...body }) => ({ url: `topics/${id}`, method: 'PATCH', body }), invalidatesTags: ['Course'] }),
    deleteTopic: build.mutation<{ success: boolean }, string>({ query: (id) => ({ url: `topics/${id}`, method: 'DELETE' }), invalidatesTags: ['Course'] }),
    createLesson: build.mutation<unknown, { topicId: string; title: string; content: string; estimatedMinutes: number; objectives: string[]; status: 'DRAFT' | 'PUBLISHED' }>({ query: ({ topicId, ...body }) => ({ url: `topics/${topicId}/lessons`, method: 'POST', body }), invalidatesTags: ['Course'] }),
    updateLesson: build.mutation<unknown, { id: string; title?: string; content?: string; estimatedMinutes?: number; objectives?: string[]; status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' }>({ query: ({ id, ...body }) => ({ url: `lessons/${id}`, method: 'PATCH', body }), invalidatesTags: ['Course'] }),
    archiveLesson: build.mutation<unknown, string>({ query: (id) => ({ url: `lessons/${id}`, method: 'DELETE' }), invalidatesTags: ['Course'] }),
    createQuestion: build.mutation<unknown, { topicId: string; type: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE'; prompt: string; options: Array<{ id: string; text: string }>; correctAnswer: string[]; explanation: string }>({ query: ({ topicId, ...body }) => ({ url: `topics/${topicId}/questions`, method: 'POST', body }), invalidatesTags: ['Course'] }),
    questions: build.query<Array<{ id: string; topicId: string; type: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE'; prompt: string; options: Array<{ id: string; text: string }>; correctAnswer: string[]; explanation: string; status: string; isAiGenerated: boolean }>, string>({ query: (id) => `courses/${id}/questions`, providesTags: ['Course'] }),
    updateQuestion: build.mutation<unknown, { id: string; type?: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE'; prompt?: string; options?: Array<{ id: string; text: string }>; correctAnswer?: string[]; explanation?: string }>({ query: ({ id, ...body }) => ({ url: `questions/${id}`, method: 'PATCH', body }), invalidatesTags: ['Course'] }),
    archiveQuestion: build.mutation<unknown, string>({ query: (id) => ({ url: `questions/${id}`, method: 'DELETE' }), invalidatesTags: ['Course'] }),
    approveQuestion: build.mutation<unknown, string>({ query: (id) => ({ url: `questions/${id}/approve`, method: 'POST' }), invalidatesTags: ['Course'] }),
    createQuiz: build.mutation<{ id: string }, { courseId: string; title: string; description: string; maxAttempts: number; showExplanations: boolean; questionsPerAttempt: number; questionIds: string[] }>({ query: ({ courseId, ...body }) => ({ url: `courses/${courseId}/quizzes`, method: 'POST', body }), invalidatesTags: ['Course'] }),
    updateQuiz: build.mutation<unknown, { id: string; title?: string; description?: string; maxAttempts?: number; questionsPerAttempt?: number; showExplanations?: boolean; isPublished?: boolean; isArchived?: boolean; questionIds?: string[] }>({ query: ({ id, ...body }) => ({ url: `quizzes/${id}`, method: 'PATCH', body }), invalidatesTags: ['Course', 'Quiz'] }),
    archiveQuiz: build.mutation<unknown, string>({ query: (id) => ({ url: `quizzes/${id}`, method: 'DELETE' }), invalidatesTags: ['Course', 'Quiz'] }),
    restoreQuiz: build.mutation<unknown, string>({ query: (id) => ({ url: `quizzes/${id}/restore`, method: 'POST' }), invalidatesTags: ['Course', 'Quiz'] }),
    publishQuiz: build.mutation<unknown, string>({ query: (id) => ({ url: `quizzes/${id}/publish`, method: 'POST' }), invalidatesTags: ['Course', 'Quiz'] }),
    quiz: build.query<Quiz, string>({ query: (id) => `quizzes/${id}`, providesTags: (_r, _e, id) => [{ type: 'Quiz', id }] }),
    startAttempt: build.mutation<{ id: string; status: string; startedAt: string; expiresAt: string; questions: Quiz['questions'] }, { quizId: string; idempotencyKey: string }>({ query: ({ quizId, idempotencyKey }) => ({ url: `quizzes/${quizId}/attempts`, method: 'POST', body: { idempotencyKey } }) }),
    submitAttempt: build.mutation<{ attemptId: string; score: number; correct: number; total: number; status: string }, { attemptId: string; answers: Array<{ questionId: string; answer: string[]; confidenceLevel?: 'LOW' | 'MEDIUM' | 'HIGH' }> }>({ query: ({ attemptId, answers }) => ({ url: `attempts/${attemptId}/submit`, method: 'POST', body: { answers } }), invalidatesTags: ['Analytics', 'Plan'] }),
    result: build.query<{ id: string; quizTitle: string; score: number; submittedAt: string; answers: Array<{ questionId: string; prompt: string; options: Array<{ id: string; text: string }>; selected: string[]; confidenceLevel?: 'LOW' | 'MEDIUM' | 'HIGH' | null; correctAnswer: string[]; isCorrect: boolean; topic: { id: string; title: string }; explanation?: string }> }, string>({ query: (id) => `attempts/${id}/result`, providesTags: ['Quiz'] }),
    analytics: build.query<{ measured: { submittedAttempts: number; averageQuizScore: number | null; completedActivities: number; activeEnrollments: number; strengths: Array<{ topic: string; score: number }>; needsPractice: Array<{ topic: string; score: number; target: number }> }; mastery: Array<{ masteryScore: number; recentAccuracy: number | null; evidenceCount: number; topic: { id: string; title: string; masteryThreshold: number; course: { title: string } } }>; quizHistory: Array<{ score: number | null; submittedAt: string | null; quiz: { id: string; title: string; course: { title: string } } }> }, void>({ query: () => 'students/me/analytics', providesTags: ['Analytics'] }),
    mastery: build.query<Array<{ masteryScore: number; recentAccuracy: number | null; evidenceCount: number; topic: { id: string; title: string; masteryThreshold: number; course: { title: string } } }>, void>({ query: () => 'students/me/mastery', providesTags: ['Analytics'] }),
    generatePlan: build.mutation<StudyPlan, { availableMinutes?: number }>({ query: (body) => ({ url: 'students/me/study-plans/generate', method: 'POST', body }), invalidatesTags: ['Plan'] }),
    currentPlan: build.query<StudyPlan | null, void>({ query: () => 'students/me/study-plans/current', providesTags: ['Plan'] }),
    updatePlanItem: build.mutation<unknown, { id: string; status: 'ACCEPTED' | 'DISMISSED' | 'COMPLETED' }>({ query: ({ id, status }) => ({ url: `study-plan-items/${id}/status`, method: 'PATCH', body: { status } }), invalidatesTags: ['Plan', 'Analytics'] }),
    updatePreferences: build.mutation<unknown, { availableStudyMinutes?: number }>({ query: (body) => ({ url: 'students/me/preferences', method: 'PATCH', body }), invalidatesTags: ['Plan'] }),
    courseAnalytics: build.query<unknown, string>({ query: (id) => `courses/${id}/analytics`, providesTags: ['Analytics'] }),
    rooms: build.query<StudyRoom[], void>({ query: () => 'study-rooms', providesTags: ['Room'] }),
    room: build.query<StudyRoom, string>({ query: (id) => `study-rooms/${id}`, providesTags: (_r, _e, id) => [{ type: 'Room', id }] }),
    roomMessages: build.query<RoomMessage[], string>({ query: (id) => `study-rooms/${id}/messages`, providesTags: (_r, _e, id) => [{ type: 'Room', id }] }),
    createRoom: build.mutation<StudyRoom, { title: string; courseId?: string }>({ query: (body) => ({ url: 'study-rooms', method: 'POST', body }), invalidatesTags: ['Room'] }),
    updateRoom: build.mutation<StudyRoom, { id: string; title: string }>({ query: ({ id, ...body }) => ({ url: `study-rooms/${id}`, method: 'PATCH', body }), invalidatesTags: ['Room'] }),
    deleteRoom: build.mutation<{ success: boolean }, string>({ query: (id) => ({ url: `study-rooms/${id}`, method: 'DELETE' }), invalidatesTags: ['Room'] }),
    joinRoom: build.mutation<StudyRoom, string>({ query: (id) => ({ url: `study-rooms/${id}/join`, method: 'POST' }), invalidatesTags: ['Room'] }),
    leaveRoom: build.mutation<{ success: boolean }, string>({ query: (id) => ({ url: `study-rooms/${id}/leave`, method: 'POST' }), invalidatesTags: ['Room'] }),
    roomEvents: build.query<Array<{ id: string; eventType: string; payload: unknown; version: number; createdAt: string }>, { id: string; afterVersion?: number }>({ query: ({ id, afterVersion = 0 }) => ({ url: `study-rooms/${id}/events`, params: { afterVersion } }) }),
    explanation: build.mutation<{ title: string; explanation: string; keyPoints: string[]; source: string; label: string }, { topicId: string; lessonId?: string; readingLevel?: string }>({ query: (body) => ({ url: 'ai/explanations', method: 'POST', body }) }),
    tutorChat: build.mutation<{ reply: string; source: 'openrouter' | 'course_material' | 'unavailable'; label: string }, { message: string; courseId?: string; lessonId?: string; history?: Array<{ role: 'user' | 'assistant'; content: string }> }>({ query: (body) => ({ url: 'ai/chat', method: 'POST', body }) }),
    voiceSttToken: build.mutation<{ token: string }, void>({ query: () => ({ url: 'ai/voice/stt-token', method: 'POST' }) }),
    voiceTranscribe: build.mutation<{ text: string; language: string }, FormData>({ query: (body) => ({ url: 'ai/voice/transcribe', method: 'POST', body }) }),
    voiceChat: build.mutation<{ reply: string }, { message: string; history?: Array<{ role: 'user' | 'assistant'; content: string }> }>({ query: (body) => ({ url: 'ai/voice/chat', method: 'POST', body }) }),
    voiceSpeak: build.mutation<string, { text: string }>({ query: (body) => ({ url: 'ai/voice/speak', method: 'POST', body, responseHandler: (response) => response.ok ? response.blob() : response.json() }), transformResponse: (audio: Blob) => URL.createObjectURL(audio) }),
    quizAnswerExplanations: build.mutation<{ label: string; source: 'openrouter' | 'course_material'; explanations: Array<{ questionId: string; explanation: string }> }, { attemptId: string }>({ query: (body) => ({ url: 'ai/quiz-answer-explanations', method: 'POST', body }) }),
    teachBack: build.mutation<{ score: number; strength: string; gaps: string[]; nextStep: string; practiceQuestion: string; label: string; source: 'openrouter' | 'course_material' }, { lessonId: string; explanation: string }>({ query: (body) => ({ url: 'ai/teach-back', method: 'POST', body }) }),
    createLearningMedia: build.mutation<LearningMedia, { lessonId: string; type: LearningMediaType; purpose: LearningMediaPurpose }>({ query: (body) => ({ url: 'ai/learning-media', method: 'POST', body }), invalidatesTags: ['LearningMedia'] }),
    learningMedia: build.query<LearningMedia[], void>({ query: () => 'ai/learning-media', providesTags: ['LearningMedia'] }),
    learningMediaProject: build.query<LearningMedia, string>({ query: (id) => `ai/learning-media/${id}` }),
    questionDrafts: build.mutation<unknown, { lessonId: string; count: number; difficulty: string }>({ query: (body) => ({ url: 'ai/question-drafts', method: 'POST', body }), invalidatesTags: ['Course'] }),
    adminUsers: build.query<PageResult<User & { createdAt: string }>, { page?: number; limit?: number; q?: string; role?: string }>({ query: (params) => ({ url: 'admin/users', params }), providesTags: ['Admin'] }),
    changeUserRole: build.mutation<User, { id: string; role: User['role'] }>({ query: ({ id, role }) => ({ url: `admin/users/${id}/role`, method: 'PATCH', body: { role } }), invalidatesTags: ['Admin'] }),
    auditLogs: build.query<PageResult<Array<{ id: string; action: string; resourceType: string; resourceId: string; metadata: unknown; createdAt: string; actor: { name: string; email: string } }>[number]>, { page?: number; limit?: number }>({ query: (params) => ({ url: 'admin/audit-logs', params }), providesTags: ['Admin'] }),
  }),
});

export const {
  useRegisterMutation, useLoginMutation, useRefreshMutation, useLogoutMutation, useMeQuery, useProfileQuery, useUpdateProfileMutation, useUploadProfileAvatarMutation, usePublicCoursesQuery,
  useCoursesQuery, useCourseQuery, useLessonQuery, useEnrollMutation, useCreateCourseMutation, useUpdateCourseMutation, useArchiveCourseMutation, useGenerateCourseMutation, useCreateTopicMutation, useUpdateTopicMutation, useDeleteTopicMutation, useCreateLessonMutation, useUpdateLessonMutation, useArchiveLessonMutation, useCreateQuestionMutation, useQuestionsQuery, useUpdateQuestionMutation, useArchiveQuestionMutation, useApproveQuestionMutation, useCreateQuizMutation, useUpdateQuizMutation, useArchiveQuizMutation, useRestoreQuizMutation, usePublishQuizMutation,
  useQuizQuery, useStartAttemptMutation, useSubmitAttemptMutation, useResultQuery, useAnalyticsQuery, useMasteryQuery, useGeneratePlanMutation, useCurrentPlanQuery, useUpdatePlanItemMutation, useUpdatePreferencesMutation, useCourseAnalyticsQuery,
  useRoomsQuery, useRoomQuery, useRoomMessagesQuery, useCreateRoomMutation, useUpdateRoomMutation, useDeleteRoomMutation, useJoinRoomMutation, useLeaveRoomMutation, useRoomEventsQuery, useExplanationMutation, useTutorChatMutation, useVoiceSttTokenMutation, useVoiceTranscribeMutation, useVoiceChatMutation, useVoiceSpeakMutation, useQuizAnswerExplanationsMutation, useTeachBackMutation, useCreateLearningMediaMutation, useLearningMediaQuery, useLearningMediaProjectQuery, useQuestionDraftsMutation,
  useAdminUsersQuery, useChangeUserRoleMutation, useAuditLogsQuery,
} = api;
