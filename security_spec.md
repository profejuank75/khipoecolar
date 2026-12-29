# Security Specification — KhipuEscolar Firestore Rules

## 1. Data Invariants
1. Every document under `/schools/{schoolId}/...` belongs to a parent `/schools/{schoolId}` document owned by `ownerId == request.auth.uid` (or accessed by the bootstrapped admin `juanmontenegrolayedra@gmail.com` with `email_verified == true`).
2. All single-document path IDs (`schoolId`, `teacherId`, `courseId`, `subjectId`, `studentId`, `slotId`, `activityId`, `gradeId`, `recordId`, `eventId`) MUST match `^[a-zA-Z0-9_\-]+$` and length `<= 128`.
3. Owner/Admin and member-provisioning write operations require an authenticated, email-verified user (`request.auth != null && request.auth.token.email_verified == true`). Explicitly provisioned active school members (`/schools/{schoolId}/members/{uid}` with `active == true`, created only by a verified school owner or admin) may read and perform teacher-scoped writes in their authorized school subcollections.
4. `ownerId` and `createdAt` are immutable after document creation (`incoming().ownerId == existing().ownerId`, `incoming().createdAt == existing().createdAt`).
5. `createdAt == request.time` on `create`; `updatedAt == request.time` on `create` and `update`.
6. Personally Identifiable Information (`students` guardian phone/email, `teachers` cedula) is strictly readable only by the verified school owner, verified admin, or an explicitly provisioned active school member; no blanket `isSignedIn()` reads or client-delegated list queries are permitted.
7. Every `create` validates exact required and allowed keys (`hasAll` + `hasOnly`), preventing ghost/shadow fields.
8. Every `update` validates `isValid[Entity](incoming())` and uses action-based `affectedKeys().hasOnly(...)` gates.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read/Write**: `request.auth == null` attempting to read `/schools/uid/students/s1` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: `request.auth.token.email == 'juanmontenegrolayedra@gmail.com'` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Ghost / Shadow Field Injection on Create**: Creating a `Course` with extra field `{ isAdmin: true }` -> `PERMISSION_DENIED` (`hasOnly` rejects).
4. **Identity Spoofing on Create**: Creating a `Student` with `ownerId: 'victim-uid'` while signed in as `attacker-uid` -> `PERMISSION_DENIED`.
5. **Orphaned Subcollection Write**: Creating an `Activity` under `/schools/nonexistent-school/activities/a1` -> `PERMISSION_DENIED` (`get()` Master Gate fails).
6. **ID Poisoning**: Creating `/schools/uid/courses/bad$id!with*1500chars...` -> `PERMISSION_DENIED` (`isValidId` fails).
7. **Client Timestamp Forgery**: Creating a `Grade` with `createdAt: Timestamp(2020-01-01)` instead of `request.time` -> `PERMISSION_DENIED`.
8. **Immutable Field Mutation**: Updating `ownerId` or `createdAt` on an existing `Teacher` -> `PERMISSION_DENIED`.
9. **Value Poisoning (1MB String / Out-of-range Score)**: Updating a `Grade` with `score: 999` or `observation: <2000 chars>` -> `PERMISSION_DENIED`.
10. **PII Scraping / Cross-Tenant Get**: Authenticated user B reading user A's `/schools/userA/students/s1` -> `PERMISSION_DENIED`.
11. **Unscoped List Query**: Running `collection('schools/userA/students')` without `where('ownerId', '==', auth.uid)` as user B -> `PERMISSION_DENIED`.
12. **Unbounded Array Injection**: Creating a `School` with `periods` array of 20 items -> `PERMISSION_DENIED` (`periods.size() <= 6`).
