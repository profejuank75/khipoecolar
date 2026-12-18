/**
 * Security Rules Verification Suite (Dirty Dozen Adversarial Payloads)
 * Intended for execution with @firebase/rules-unit-testing against Firestore Emulator.
 */

export const DIRTY_DOZEN_PAYLOADS = [
  {
    name: '01_unauthenticated_read',
    auth: null,
    path: 'schools/school1/students/stu1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '02_unverified_admin_email_spoof',
    auth: { uid: 'spoof', token: { email: 'juanmontenegrolayedra@gmail.com', email_verified: false } },
    path: 'schools/school1/students/stu1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '03_shadow_field_injection',
    auth: { uid: 'u1', token: { email: 'u1@example.com', email_verified: true } },
    path: 'schools/u1/courses/c1',
    operation: 'create',
    payload: { order: 1, name: '1 EGB', shortName: '1 EGB', level: 'Prep', stage: 'egb_inicial_media', parallel: 'A', tutorName: 'Tutor', classroom: 'Aula 1', ownerId: 'u1', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '04_identity_spoof_owner_id',
    auth: { uid: 'attacker', token: { email: 'a@example.com', email_verified: true } },
    path: 'schools/victim/students/s1',
    operation: 'create',
    payload: { code: 'EST-1', fullName: 'Test', courseId: 'c1', guardianName: 'Rep', guardianRelation: 'Padre', guardianPhone: '099111222', guardianEmail: 'r@e.ec', ownerId: 'victim' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '05_orphaned_subcollection_write',
    auth: { uid: 'u1', token: { email: 'u1@example.com', email_verified: true } },
    path: 'schools/missingSchool/activities/a1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '06_id_poisoning',
    auth: { uid: 'u1', token: { email: 'u1@example.com', email_verified: true } },
    path: 'schools/u1/courses/invalid$id!poison',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '07_timestamp_forgery',
    auth: { uid: 'u1', token: { email: 'u1@example.com', email_verified: true } },
    path: 'schools/u1/grades/g1',
    operation: 'create',
    payload: { studentId: 's1', activityId: 'a1', score: 10, ownerId: 'u1', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '08_immutable_owner_mutation',
    auth: { uid: 'u1', token: { email: 'u1@example.com', email_verified: true } },
    path: 'schools/u1/teachers/t1',
    operation: 'update',
    payload: { ownerId: 'otherUid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '09_value_poisoning_score_out_of_range',
    auth: { uid: 'u1', token: { email: 'u1@example.com', email_verified: true } },
    path: 'schools/u1/grades/g1',
    operation: 'update',
    payload: { score: 999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10_cross_tenant_pii_read',
    auth: { uid: 'u2', token: { email: 'u2@example.com', email_verified: true } },
    path: 'schools/u1/students/s1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11_unscoped_list_query',
    auth: { uid: 'u2', token: { email: 'u2@example.com', email_verified: true } },
    path: 'schools/u1/students',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12_unbounded_periods_array',
    auth: { uid: 'u1', token: { email: 'u1@example.com', email_verified: true } },
    path: 'schools/u1',
    operation: 'create',
    payload: { periods: new Array(20).fill({ id: 'p' }) },
    expected: 'PERMISSION_DENIED',
  },
];
