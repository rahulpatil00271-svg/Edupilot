// Phase 0 Security Verification Spec for EDUPILOT AI Firestore Rules
// Tests the Dirty Dozen adversarial payloads against firestore.rules expectations.

export const DIRTY_DOZEN_CASES = [
  { name: 'Unauthenticated read on /users/u1', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified email create on /users/u1', expected: 'PERMISSION_DENIED' },
  { name: 'Self-assigned role=admin on /users/u1 create', expected: 'PERMISSION_DENIED' },
  { name: 'Student updating role field on /users/u1', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user read on /users/u2 as u1', expected: 'PERMISSION_DENIED' },
  { name: 'Student listing /users collection', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow field injection on /users/u1/quizAttempts/a1', expected: 'PERMISSION_DENIED' },
  { name: 'Path variable ID poisoning on /users/u1/notes/bad$id', expected: 'PERMISSION_DENIED' },
  { name: 'Client-spoofed createdAt timestamp on /users/u1/studyPlans/p1', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-tenant subcollection write /users/u2/notes/n1 as u1', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized title/array Denial of Wallet on /users/u1/notes/n1', expected: 'PERMISSION_DENIED' },
  { name: 'Non-admin write on /curatedResources/r1', expected: 'PERMISSION_DENIED' },
];
