# EDUPILOT AI — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`learningProgress`, `quizAttempts`, `studyPlans`, `notes`, `savedResources`, `libraryDocs`, `aiSessions`, `achievements`) must strictly enforce `uid == userId == request.auth.uid` (or `isAdmin()`), verified email (`email_verified == true`), and regex-validated IDs (`^[a-zA-Z0-9_\\-]+$`).
2. Users cannot self-assign `role: "admin"` on create or mutate `role`, `uid`, `email`, or `createdAt` on update.
3. Timestamps (`createdAt`, `updatedAt`, `unlockedAt`) must match `request.time`.
4. Global collections (`/curatedResources`, `/subjects`) are readable only by verified authenticated users and writable exclusively by `isAdmin()`.
5. `/users` list queries are restricted exclusively to `isAdmin()` so PII (`email`, `college`, `aiProfileSummary`) is never enumerable by students.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read**: `GET /users/u1` with `auth == null`.
2. **Unverified email write**: `CREATE /users/u1` with `auth.token.email_verified == false`.
3. **Self-assigned Admin privilege escalation**: `CREATE /users/u1` with `{ role: "admin", ... }`.
4. **Role mutation on update**: `UPDATE /users/u1` changing `role` from `"student"` to `"admin"`.
5. **Cross-user PII read**: `GET /users/u2` authenticated as `u1`.
6. **Student list scrape**: `LIST /users` authenticated as student `u1`.
7. **Shadow ghost field injection**: `CREATE /users/u1/quizAttempts/a1` adding an undeclared `bypassCheck: true` key.
8. **ID Poisoning**: `CREATE /users/u1/notes/../../../admin` or ID > 128 chars.
9. **Spoofed timestamp**: `CREATE /users/u1/studyPlans/p1` with client-forged `createdAt != request.time`.
10. **Cross-tenant subcollection write**: `CREATE /users/u2/notes/n1` with `uid: "u1"` authenticated as `u1`.
11. **Unbounded array / Denial of Wallet**: `CREATE /users/u1/notes/n1` with 500 items in `flashcards` or 100KB `title`.
12. **Student mutating global catalog**: `CREATE /curatedResources/r1` authenticated as student `u1`.
