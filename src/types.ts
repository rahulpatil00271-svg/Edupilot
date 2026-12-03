export type LearningStyle = 'Visual' | 'Conceptual' | 'Step-by-Step' | 'Hands-On';
export type SelfProficiency = 'Beginner' | 'Intermediate' | 'Advanced';
export type AIComplexityLevel = 'Foundational' | 'Standard' | 'Rigorous';
export type UserRole = 'student' | 'admin';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  college?: string;
  branch?: string;
  semester?: string;
  subjects?: string[];
  academicGoals?: string;
  learningStyle?: LearningStyle;
  dailyStudyMinutes?: number;
  selfProficiency?: SelfProficiency;
  aiProfileSummary?: string;
  aiComplexityLevel?: AIComplexityLevel;
  aiConfidence?: number;
  xp: number;
  streakDays: number;
  totalStudyMinutes: number;
  lastActiveDate?: string;
  onboardingCompleted: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LearningProgress {
  id?: string;
  uid: string;
  subjectId: string;
  topicId: string;
  topicTitle: string;
  masteryScore: number;
  completionPercent: number;
  minutesSpent: number;
  attemptsCount?: number;
  mistakesCount?: number;
  updatedAt?: unknown;
}

export interface QuizAttempt {
  id?: string;
  uid: string;
  subject: string;
  topic: string;
  difficulty: SelfProficiency;
  score: number;
  totalQuestions: number;
  accuracy: number;
  weakConcepts: string[];
  timeSpentSeconds?: number;
  createdAt?: unknown;
}

export interface StudyPlanTask {
  id: string;
  dayLabel: string;
  title: string;
  durationMinutes: number;
  priority: 'High' | 'Medium';
  completed: boolean;
}

export interface StudyPlan {
  id?: string;
  uid: string;
  subject: string;
  examDate: string;
  dailyHours: number;
  prepLevel: string;
  topics?: string[];
  scheduleMarkdown: string;
  tasks: StudyPlanTask[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudyNoteDefinition {
  term: string;
  definition: string;
}

export interface StudyFlashcard {
  front: string;
  back: string;
}

export interface StudyNote {
  id?: string;
  uid: string;
  subject: string;
  title: string;
  summary: string;
  structuredNotes: string;
  definitions?: StudyNoteDefinition[];
  formulas?: string[];
  flashcards?: StudyFlashcard[];
  createdAt?: unknown;
}

export interface SavedResource {
  id?: string;
  uid: string;
  title: string;
  source: string;
  resourceType?: string;
  url: string;
  description?: string;
  duration?: string;
  difficulty?: string;
  subject: string;
  collectionName?: string;
  createdAt?: unknown;
}

export interface LibraryDoc {
  id?: string;
  uid: string;
  title: string;
  subject: string;
  collectionName: string;
  fileName: string;
  contentText: string;
  createdAt?: unknown;
}

export interface AISession {
  id?: string;
  uid: string;
  sessionType: 'tutor' | 'doubt';
  subject: string;
  topic?: string;
  prompt: string;
  response: string;
  createdAt?: unknown;
}

export interface Achievement {
  id?: string;
  uid: string;
  badgeKey: string;
  title: string;
  description?: string;
  xpAwarded: number;
  unlockedAt?: unknown;
}

export interface CuratedResource {
  id: string;
  title: string;
  source: string;
  resourceType?: string;
  url: string;
  description?: string;
  duration?: string;
  difficulty?: string;
  subject: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface SubjectRecord {
  id: string;
  name: string;
  code: string;
  branch: string;
  description: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface RoadmapTopic {
  id: string;
  title: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  estimatedMinutes: number;
  prerequisites: string[];
  summary: string;
}

export interface RoadmapModule {
  id: string;
  chapterTitle: string;
  topics: RoadmapTopic[];
}

export interface CurriculumSubject {
  id: string;
  name: string;
  code: string;
  branch: string;
  description: string;
  modules: RoadmapModule[];
}

export interface CodingProblem {
  id: string;
  title: string;
  language: 'python' | 'cpp' | 'java';
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  topic: string;
  prompt: string;
  testCases: Array<{ input: string; expectedOutput: string }>;
  starterCode: string;
}

export interface BadgeDefinition {
  badgeKey: string;
  title: string;
  description: string;
  xpAwarded: number;
  requirementLabel: string;
}

export type ActiveTab =
  | 'dashboard'
  | 'ai-hub'
  | 'roadmap'
  | 'resources'
  | 'code-lab'
  | 'library'
  | 'analytics'
  | 'admin';
