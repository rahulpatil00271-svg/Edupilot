import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
  onSnapshot,
} from 'firebase/firestore';
import { ADMIN_BOOTSTRAP_EMAIL, db, handleFirestoreError, OperationType } from '../firebase.ts';
import { BADGE_DEFINITIONS } from '../data/curriculumSeed.ts';
import type {
  Achievement,
  AIComplexityLevel,
  AISession,
  CuratedResource,
  LearningProgress,
  LibraryDoc,
  QuizAttempt,
  SavedResource,
  StudyNote,
  StudyPlan,
  StudyPlanTask,
  SubjectRecord,
  UserProfile,
} from '../types.ts';

export function safeDocId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 96);
  return clean.length > 0 ? clean : `doc_${Date.now()}`;
}

export function todayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

export function computeLevelFromXp(xp: number): { level: number; nextLevelXp: number; progressPct: number } {
  const level = Math.floor(xp / 250) + 1;
  const currentFloor = (level - 1) * 250;
  const nextLevelXp = level * 250;
  const progressPct = Math.min(100, Math.round(((xp - currentFloor) / 250) * 100));
  return { level, nextLevelXp, progressPct };
}

export async function ensureUserProfile(firebaseUser: {
  uid: string;
  email: string | null;
  displayName: string | null;
}): Promise<UserProfile> {
  const path = `users/${firebaseUser.uid}`;
  const ref = doc(db, 'users', firebaseUser.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const email = (firebaseUser.email || '').trim().toLowerCase();
    const isAdminEmail = email === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();
    const initialProfile: UserProfile = {
      uid: firebaseUser.uid,
      email: firebaseUser.email || `${firebaseUser.uid}@student.local`,
      displayName: (firebaseUser.displayName || email.split('@')[0] || 'College Learner').slice(0, 120),
      role: isAdminEmail ? 'admin' : 'student',
      xp: 0,
      streakDays: 1,
      totalStudyMinutes: 0,
      lastActiveDate: todayDateString(),
      onboardingCompleted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, initialProfile);
    const createdSnap = await getDoc(ref);
    return createdSnap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      | 'displayName'
      | 'college'
      | 'branch'
      | 'semester'
      | 'subjects'
      | 'academicGoals'
      | 'learningStyle'
      | 'dailyStudyMinutes'
      | 'selfProficiency'
      | 'aiProfileSummary'
      | 'aiComplexityLevel'
      | 'aiConfidence'
      | 'xp'
      | 'streakDays'
      | 'totalStudyMinutes'
      | 'lastActiveDate'
      | 'onboardingCompleted'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };

  for (const [key, value] of Object.entries(updates)) {
    if (value !== undefined) {
      payload[key] = value;
    }
  }

  if (typeof payload.dailyStudyMinutes === 'number') {
    payload.dailyStudyMinutes = Math.min(720, Math.max(15, Math.round(payload.dailyStudyMinutes)));
  }
  if (typeof payload.xp === 'number') {
    payload.xp = Math.min(1000000, Math.max(0, Math.round(payload.xp)));
  }
  if (typeof payload.streakDays === 'number') {
    payload.streakDays = Math.min(3650, Math.max(0, Math.round(payload.streakDays)));
  }
  if (typeof payload.totalStudyMinutes === 'number') {
    payload.totalStudyMinutes = Math.min(10000000, Math.max(0, Math.round(payload.totalStudyMinutes)));
  }

  try {
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function awardXpAndStudyTime(
  uid: string,
  currentProfile: UserProfile,
  xpDelta: number,
  minutesDelta = 0
): Promise<{ newXp: number; newStreak: number }> {
  const today = todayDateString();
  let newStreak = Math.max(1, currentProfile.streakDays || 1);

  if (currentProfile.lastActiveDate && currentProfile.lastActiveDate !== today) {
    const prevMs = Date.parse(currentProfile.lastActiveDate);
    const todayMs = Date.parse(today);
    if (!Number.isNaN(prevMs) && !Number.isNaN(todayMs)) {
      const diffDays = Math.round((todayMs - prevMs) / (1000 * 60 * 60 * 24));
      if (diffDays === 1) {
        newStreak += 1;
      } else if (diffDays > 1) {
        newStreak = 1;
      }
    }
  }

  const newXp = Math.max(0, Math.round((currentProfile.xp || 0) + xpDelta));
  const newMinutes = Math.max(0, Math.round((currentProfile.totalStudyMinutes || 0) + minutesDelta));

  await updateUserProfile(uid, {
    xp: newXp,
    streakDays: newStreak,
    totalStudyMinutes: newMinutes,
    lastActiveDate: today,
  });

  return { newXp, newStreak };
}

export async function unlockBadgeIfNew(
  uid: string,
  badgeKey: string,
  existingBadges: Achievement[],
  currentProfile: UserProfile
): Promise<boolean> {
  if (existingBadges.some((b) => b.badgeKey === badgeKey)) {
    return false;
  }
  const def = BADGE_DEFINITIONS.find((b) => b.badgeKey === badgeKey);
  if (!def) return false;

  const id = safeDocId(badgeKey);
  const path = `users/${uid}/achievements/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'achievements', id), {
      uid,
      badgeKey: def.badgeKey,
      title: def.title,
      description: def.description,
      xpAwarded: Math.round(def.xpAwarded),
      unlockedAt: serverTimestamp(),
    });
    await awardXpAndStudyTime(uid, currentProfile, def.xpAwarded, 0);
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function upsertTopicProgress(
  uid: string,
  input: {
    subjectId: string;
    topicId: string;
    topicTitle: string;
    masteryScore: number;
    completionPercent: number;
    minutesDelta: number;
    mistakesDelta?: number;
  },
  existingRow?: LearningProgress
): Promise<void> {
  const id = safeDocId(input.topicId);
  const path = `users/${uid}/learningProgress/${id}`;
  const ref = doc(db, 'users', uid, 'learningProgress', id);

  const prevMinutes = existingRow?.minutesSpent || 0;
  const prevAttempts = existingRow?.attemptsCount || 0;
  const prevMistakes = existingRow?.mistakesCount || 0;

  try {
    await setDoc(ref, {
      uid,
      subjectId: input.subjectId.slice(0, 80),
      topicId: id,
      topicTitle: input.topicTitle.slice(0, 160),
      masteryScore: Math.min(100, Math.max(0, Math.round(input.masteryScore * 10) / 10)),
      completionPercent: Math.min(100, Math.max(0, Math.round(input.completionPercent))),
      minutesSpent: Math.min(100000, Math.max(0, Math.round(prevMinutes + input.minutesDelta))),
      attemptsCount: Math.round(prevAttempts + 1),
      mistakesCount: Math.round(prevMistakes + (input.mistakesDelta || 0)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function recordQuizAttemptAndAdapt(
  uid: string,
  profile: UserProfile,
  allAttempts: QuizAttempt[],
  existingProgress: LearningProgress[],
  existingBadges: Achievement[],
  attemptInput: {
    subject: string;
    topic: string;
    difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
    score: number;
    totalQuestions: number;
    weakConcepts: string[];
    timeSpentSeconds: number;
  }
): Promise<{
  accuracy: number;
  newComplexity: AIComplexityLevel;
  newConfidence: number;
}> {
  const accuracy = Math.round((attemptInput.score / attemptInput.totalQuestions) * 1000) / 10;
  const path = `users/${uid}/quizAttempts`;
  try {
    await addDoc(collection(db, 'users', uid, 'quizAttempts'), {
      uid,
      subject: attemptInput.subject.slice(0, 100),
      topic: attemptInput.topic.slice(0, 160),
      difficulty: attemptInput.difficulty,
      score: Math.round(attemptInput.score),
      totalQuestions: Math.round(attemptInput.totalQuestions),
      accuracy,
      weakConcepts: attemptInput.weakConcepts.slice(0, 20),
      timeSpentSeconds: Math.min(14400, Math.max(0, Math.round(attemptInput.timeSpentSeconds))),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  // Adaptive Personalization Engine: recalibrate complexity & AI confidence from cumulative evidence
  const combinedAccuracies = [...allAttempts.map((a) => a.accuracy), accuracy];
  const avgAccuracy = combinedAccuracies.reduce((acc, v) => acc + v, 0) / combinedAccuracies.length;

  let newComplexity: AIComplexityLevel = 'Standard';
  if (avgAccuracy >= 82 && combinedAccuracies.length >= 2) {
    newComplexity = 'Rigorous';
  } else if (avgAccuracy < 58) {
    newComplexity = 'Foundational';
  }

  const evidenceWeight = Math.min(0.45, combinedAccuracies.length * 0.08);
  const baseConfidence = profile.aiConfidence ?? 0.45;
  const newConfidence = Math.round(Math.min(0.95, Math.max(0.35, baseConfidence + evidenceWeight * 0.25)) * 100) / 100;

  const xpEarned = 40 + attemptInput.score * 12;
  const minutesAdded = Math.max(2, Math.round(attemptInput.timeSpentSeconds / 60));

  await updateUserProfile(uid, {
    aiComplexityLevel: newComplexity,
    aiConfidence: newConfidence,
  });
  await awardXpAndStudyTime(uid, profile, xpEarned, minutesAdded);

  // Also record topic progress row for this quiz topic
  const topicSlug = safeDocId(`${attemptInput.subject}_${attemptInput.topic}`);
  const matchRow = existingProgress.find((r) => r.topicId === topicSlug);
  const blendedMastery = matchRow
    ? Math.round(((matchRow.masteryScore + accuracy) / 2) * 10) / 10
    : accuracy;

  await upsertTopicProgress(
    uid,
    {
      subjectId: safeDocId(attemptInput.subject),
      topicId: topicSlug,
      topicTitle: attemptInput.topic,
      masteryScore: blendedMastery,
      completionPercent: accuracy >= 75 ? 100 : Math.max(40, Math.round(accuracy)),
      minutesDelta: minutesAdded,
      mistakesDelta: Math.max(0, attemptInput.totalQuestions - attemptInput.score),
    },
    matchRow
  );

  await unlockBadgeIfNew(uid, 'first_quiz', existingBadges, profile);
  if (accuracy >= 80) {
    await unlockBadgeIfNew(uid, 'quiz_ace', existingBadges, profile);
  }

  return { accuracy, newComplexity, newConfidence };
}

export async function createStudyPlanDoc(
  uid: string,
  input: {
    subject: string;
    examDate: string;
    dailyHours: number;
    prepLevel: string;
    topics: string[];
    scheduleMarkdown: string;
    tasks: StudyPlanTask[];
  }
): Promise<string> {
  const path = `users/${uid}/studyPlans`;
  try {
    const ref = await addDoc(collection(db, 'users', uid, 'studyPlans'), {
      uid,
      subject: input.subject.slice(0, 100),
      examDate: input.examDate.slice(0, 30),
      dailyHours: Math.min(16, Math.max(0.5, Number(input.dailyHours))),
      prepLevel: input.prepLevel.slice(0, 40),
      topics: input.topics.slice(0, 25),
      scheduleMarkdown: input.scheduleMarkdown.slice(0, 12000),
      tasks: input.tasks.slice(0, 30),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStudyPlanDoc(
  uid: string,
  planId: string,
  updates: Partial<Pick<StudyPlan, 'examDate' | 'topics' | 'scheduleMarkdown' | 'tasks' | 'dailyHours' | 'prepLevel'>>
): Promise<void> {
  const path = `users/${uid}/studyPlans/${planId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  for (const [k, v] of Object.entries(updates)) {
    if (v !== undefined) payload[k] = v;
  }
  try {
    await updateDoc(doc(db, 'users', uid, 'studyPlans', planId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserSubdoc(
  uid: string,
  subcollection: 'studyPlans' | 'notes' | 'savedResources' | 'libraryDocs' | 'aiSessions',
  docId: string
): Promise<void> {
  const path = `users/${uid}/${subcollection}/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, subcollection, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveStudyNoteDoc(
  uid: string,
  note: Omit<StudyNote, 'id' | 'uid' | 'createdAt'>
): Promise<string> {
  const path = `users/${uid}/notes`;
  try {
    const payload: Record<string, unknown> = {
      uid,
      subject: note.subject.slice(0, 100),
      title: note.title.slice(0, 180),
      summary: note.summary.slice(0, 4000),
      structuredNotes: note.structuredNotes.slice(0, 15000),
      createdAt: serverTimestamp(),
    };
    if (note.definitions) payload.definitions = note.definitions.slice(0, 25);
    if (note.formulas) payload.formulas = note.formulas.slice(0, 25);
    if (note.flashcards) payload.flashcards = note.flashcards.slice(0, 30);

    const ref = await addDoc(collection(db, 'users', uid, 'notes'), payload);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveResourceToLibrary(
  uid: string,
  resource: Omit<SavedResource, 'id' | 'uid' | 'createdAt'>
): Promise<string> {
  const path = `users/${uid}/savedResources`;
  try {
    const payload: Record<string, unknown> = {
      uid,
      title: resource.title.slice(0, 200),
      source: resource.source.slice(0, 120),
      url: resource.url.slice(0, 500),
      subject: resource.subject.slice(0, 100),
      createdAt: serverTimestamp(),
    };
    if (resource.resourceType) payload.resourceType = resource.resourceType.slice(0, 40);
    if (resource.description) payload.description = resource.description.slice(0, 600);
    if (resource.duration) payload.duration = resource.duration.slice(0, 60);
    if (resource.difficulty) payload.difficulty = resource.difficulty.slice(0, 40);
    if (resource.collectionName) payload.collectionName = resource.collectionName.slice(0, 80);

    const ref = await addDoc(collection(db, 'users', uid, 'savedResources'), payload);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveLibraryDoc(
  uid: string,
  docData: Omit<LibraryDoc, 'id' | 'uid' | 'createdAt'>
): Promise<string> {
  const path = `users/${uid}/libraryDocs`;
  try {
    const ref = await addDoc(collection(db, 'users', uid, 'libraryDocs'), {
      uid,
      title: docData.title.slice(0, 180),
      subject: docData.subject.slice(0, 100),
      collectionName: docData.collectionName.slice(0, 80),
      fileName: docData.fileName.slice(0, 180),
      contentText: docData.contentText.slice(0, 45000),
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function logAISession(
  uid: string,
  session: Omit<AISession, 'id' | 'uid' | 'createdAt'>
): Promise<void> {
  const path = `users/${uid}/aiSessions`;
  try {
    const payload: Record<string, unknown> = {
      uid,
      sessionType: session.sessionType,
      subject: session.subject.slice(0, 100),
      prompt: session.prompt.slice(0, 4000),
      response: session.response.slice(0, 16000),
      createdAt: serverTimestamp(),
    };
    if (session.topic) payload.topic = session.topic.slice(0, 160);
    await addDoc(collection(db, 'users', uid, 'aiSessions'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// Subscriptions for real-time student workspace
export function subscribeSubcollection<T>(
  uid: string,
  sub: string,
  orderField: string,
  onData: (rows: T[]) => void,
  maxItems = 50
): Unsubscribe {
  const q = query(
    collection(db, 'users', uid, sub),
    orderBy(orderField, 'desc'),
    limit(maxItems)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `users/${uid}/${sub}`);
    }
  );
}

// Global Admin-Managed Collections
export async function fetchCuratedResources(): Promise<CuratedResource[]> {
  try {
    const q = query(collection(db, 'curatedResources'), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as CuratedResource);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'curatedResources');
  }
}

export async function createCuratedResource(
  adminUid: string,
  input: Omit<CuratedResource, 'id' | 'createdBy' | 'createdAt'>
): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      title: input.title.slice(0, 200),
      source: input.source.slice(0, 120),
      url: input.url.slice(0, 500),
      subject: input.subject.slice(0, 100),
      createdBy: adminUid,
      createdAt: serverTimestamp(),
    };
    if (input.resourceType) payload.resourceType = input.resourceType.slice(0, 40);
    if (input.description) payload.description = input.description.slice(0, 600);
    if (input.duration) payload.duration = input.duration.slice(0, 60);
    if (input.difficulty) payload.difficulty = input.difficulty.slice(0, 40);
    await addDoc(collection(db, 'curatedResources'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'curatedResources');
  }
}

export async function deleteCuratedResource(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'curatedResources', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `curatedResources/${id}`);
  }
}

export async function fetchGlobalSubjects(): Promise<SubjectRecord[]> {
  try {
    const snap = await getDocs(collection(db, 'subjects'));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as SubjectRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'subjects');
  }
}

export async function upsertGlobalSubject(
  adminUid: string,
  subjectId: string,
  input: Omit<SubjectRecord, 'id' | 'updatedBy' | 'updatedAt'>
): Promise<void> {
  const id = safeDocId(subjectId);
  try {
    await setDoc(doc(db, 'subjects', id), {
      name: input.name.slice(0, 120),
      code: input.code.slice(0, 30),
      branch: input.branch.slice(0, 100),
      description: input.description.slice(0, 500),
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `subjects/${id}`);
  }
}

export async function deleteGlobalSubject(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'subjects', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `subjects/${id}`);
  }
}

export async function fetchAllUsersForAdmin(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), orderBy('updatedAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function updateUserRoleByAdmin(targetUid: string, role: 'student' | 'admin'): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }
}
