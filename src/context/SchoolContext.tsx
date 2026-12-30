import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  DocumentData,
  DocumentReference,
  DocumentSnapshot,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Activity,
  ActivityType,
  AttendanceRecord,
  AttendanceStatus,
  Course,
  DayOfWeek,
  EarlyAlertCase,
  EarlyAlertDigitalSignature,
  EarlyAlertNotificationLog,
  EvaluationModel,
  GradeEntry,
  GradeImprovementRecord,
  LawPresetId,
  MieeConfig,
  MieeReinforcementMode,
  RealtimeEvent,
  ScheduleSlot,
  SchoolState,
  Student,
  Subject,
  TeacherProfile,
  UserRole,
  isManagementRole,
} from '../types/education';
import { INITIAL_SCHOOL_STATE } from '../data/seedData';
import {
  OFFICIAL_STUDENTS_2026,
  OFFICIAL_TEACHERS_2026,
  buildOfficialStudentsList,
  buildSampleEarlyAlerts,
  matchTeacherByName,
  tokenizePersonName,
} from '../data/officialRoster2026';
import {
  DEFAULT_ANDES_MIEE_CONFIG,
  LAW_PRESETS,
  computeEarlyAlertFinalScore,
  computeRatBlockSimulation,
  generateConflictFreeSchedule,
  getCourseTimeBlocks,
  normalizeSlotIdPart,
  truncateToTwoDecimals,
} from '../utils/evaluation';
import {
  OperationType,
  auth,
  buildCedulaAuthEmail,
  completeGoogleRedirectSignIn,
  db,
  handleFirestoreError,
  isCedulaAuthUser,
  isTrustedCloudUser,
  provisionCedulaAuthAccount,
  signInWithCedulaCredentials,
  signInWithGooglePopup,
  signOutFirebase,
} from '../firebase';

const STORAGE_KEY = 'khipuescolar_state_v4';
const BROADCAST_CHANNEL_NAME = 'khipuescolar_realtime_sync_v4';
const PENDING_SYNC_STORAGE_KEY = 'khipuescolar_pending_sync_v1';

interface PendingSyncOp {
  op: 'upsert' | 'delete';
  subName: string;
  docId: string;
  data?: Record<string, unknown>;
  isCreate?: boolean;
  ts: number;
}

function loadPendingSyncQueue(): PendingSyncOp[] {
  try {
    const raw = localStorage.getItem(PENDING_SYNC_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PendingSyncOp =>
        Boolean(item) &&
        (item.op === 'upsert' || item.op === 'delete') &&
        typeof item.subName === 'string' &&
        typeof item.docId === 'string'
    );
  } catch {
    return [];
  }
}

function savePendingSyncQueue(queue: PendingSyncOp[]): void {
  try {
    if (queue.length === 0) {
      localStorage.removeItem(PENDING_SYNC_STORAGE_KEY);
    } else {
      localStorage.setItem(PENDING_SYNC_STORAGE_KEY, JSON.stringify(queue));
    }
  } catch {
    // ignore storage quota errors on queue
  }
}

function cleanStr(val: string | undefined, maxLen: number, fallback = ''): string {
  const s = (val ?? fallback).trim();
  return s.slice(0, maxLen);
}

function cleanMinStr(val: string | undefined, maxLen: number, fallback: string): string {
  const s = (val ?? '').trim();
  if (s.length < 2) return fallback.slice(0, maxLen);
  return s.slice(0, maxLen);
}

const WEEKDAYS_ES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

function formatEcuadorTimestamp(dateObj: Date = new Date()): {
  dayOfWeek: string;
  date: string;
  time: string;
  isoTimestamp: string;
} {
  const pad = (n: number) => String(n).padStart(2, '0');
  const dayOfWeek = WEEKDAYS_ES[dateObj.getDay()] ?? 'Lunes';
  const date = `${pad(dateObj.getDate())}/${pad(dateObj.getMonth() + 1)}/${dateObj.getFullYear()}`;
  const time = `${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}:${pad(dateObj.getSeconds())}`;
  return {
    dayOfWeek,
    date,
    time,
    isoTimestamp: dateObj.toISOString(),
  };
}

async function computeSha256Hex(payload: string): Promise<string> {
  try {
    if (typeof window !== 'undefined' && window.crypto?.subtle) {
      const encoded = new TextEncoder().encode(payload);
      const digest = await window.crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase();
    }
  } catch {
    // fallback if crypto.subtle unavailable
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}A082EC2026`.toUpperCase();
}

function serializeEarlyAlert(alert: EarlyAlertCase): Record<string, unknown> {
  const safeDays = [0, 1, 2, 3, 4].map((idx) => Boolean(alert.attendanceDays?.[idx]));
  const safePlan = (alert.planItems ?? []).slice(0, 10).map((p) => ({
    id: cleanStr(p.id, 64, `plan-${Date.now()}`),
    destreza: cleanStr(p.destreza, 300),
    objetivo: cleanStr(p.objetivo, 300),
    modalidad: cleanStr(p.modalidad, 80),
    tipoAtencion: cleanStr(p.tipoAtencion, 80),
    duracion: cleanStr(p.duracion, 60),
    estrategia: cleanStr(p.estrategia, 140),
    actividad: cleanStr(p.actividad, 400),
    evidencia: cleanStr(p.evidencia, 300),
  }));

  const safeLogs = Array.isArray(alert.notificationLogs)
    ? alert.notificationLogs.slice(0, 30).map((log) => ({
        id: cleanStr(log.id, 64, `nlog-${Date.now()}`),
        recipient:
          log.recipient === 'estudiante' || log.recipient === 'ambos'
            ? log.recipient
            : 'representante',
        recipientLabel: cleanStr(log.recipientLabel, 120),
        dayOfWeek: cleanStr(log.dayOfWeek, 20),
        date: cleanStr(log.date, 24),
        time: cleanStr(log.time, 20),
        isoTimestamp: cleanStr(log.isoTimestamp, 40),
        channel: cleanStr(log.channel, 100),
        detail: cleanStr(log.detail, 260),
        actorName: cleanStr(log.actorName, 120),
      }))
    : undefined;

  const safeSig = alert.digitalSignature
    ? {
        signerName: cleanStr(alert.digitalSignature.signerName, 140),
        signerCedula: cleanStr(alert.digitalSignature.signerCedula, 20),
        signerRole: cleanStr(alert.digitalSignature.signerRole, 100),
        signedDayOfWeek: cleanStr(alert.digitalSignature.signedDayOfWeek, 20),
        signedDate: cleanStr(alert.digitalSignature.signedDate, 24),
        signedTime: cleanStr(alert.digitalSignature.signedTime, 20),
        signedAtIso: cleanStr(alert.digitalSignature.signedAtIso, 40),
        verificationCode: cleanStr(alert.digitalSignature.verificationCode, 80),
        qrPayload: cleanStr(alert.digitalSignature.qrPayload, 600),
      }
    : undefined;

  const safeActivityId = alert.activityId ? normalizeSlotIdPart(alert.activityId) : '';
  return {
    studentId: normalizeSlotIdPart(alert.studentId),
    courseId: normalizeSlotIdPart(alert.courseId),
    subjectId: normalizeSlotIdPart(alert.subjectId),
    periodId: normalizeSlotIdPart(alert.periodId),
    ...(safeActivityId ? { activityId: safeActivityId } : {}),
    ...(alert.activityTitle ? { activityTitle: cleanStr(alert.activityTitle, 180) } : {}),
    moment: alert.moment,
    evalOrigin: alert.evalOrigin,
    alertNumber: cleanStr(alert.alertNumber, 40, 'RAT-01'),
    reportMonth: cleanStr(alert.reportMonth, 40, 'Octubre'),
    initialScore: Math.max(0, Math.min(10, Number(alert.initialScore) || 0)),
    reinforcementScore:
      alert.reinforcementScore === null || alert.reinforcementScore === undefined
        ? null
        : Math.max(0, Math.min(10, Number(alert.reinforcementScore))),
    finalScore:
      alert.finalScore === null || alert.finalScore === undefined
        ? null
        : Math.max(0, Math.min(10, Number(alert.finalScore))),
    notifStudent: Boolean(alert.notifStudent),
    notifGuardian: Boolean(alert.notifGuardian),
    notifDECE: Boolean(alert.notifDECE),
    nee: alert.nee === 'SI' ? 'SI' : 'NO',
    guardianNameCI: cleanStr(alert.guardianNameCI, 160),
    guardianAgreement: cleanStr(alert.guardianAgreement, 400),
    attendanceDays: safeDays,
    attendanceNote: cleanStr(alert.attendanceNote, 300),
    planItems: safePlan,
    logro: cleanStr(alert.logro, 180),
    dificultad: cleanStr(alert.dificultad, 180),
    sugerencia: cleanStr(alert.sugerencia, 180),
    decision: alert.decision,
    obsNota: cleanStr(alert.obsNota, 120),
    ppffNotifFinal: cleanStr(alert.ppffNotifFinal, 120),
    deceResponsible: cleanStr(alert.deceResponsible, 120),
    directorArea: cleanStr(alert.directorArea, 120),
    authorityName: cleanStr(alert.authorityName, 120),
    consolidatedReport: cleanStr(alert.consolidatedReport, 2000),
    ...(safeLogs ? { notificationLogs: safeLogs } : {}),
    ...(safeSig ? { digitalSignature: safeSig } : {}),
    ...(alert.mieeMode ? { mieeMode: alert.mieeMode } : {}),
    ...(alert.syncedActivityId ? { syncedActivityId: normalizeSlotIdPart(alert.syncedActivityId) } : {}),
    ...(alert.gradebookSyncSummary ? { gradebookSyncSummary: cleanStr(alert.gradebookSyncSummary, 300) } : {}),
    ...(alert.reportEmittedAt ? { reportEmittedAt: cleanStr(alert.reportEmittedAt, 40) } : {}),
    startDate: cleanStr(alert.startDate, 16),
    endDate: cleanStr(alert.endDate, 16),
  };
}

interface SchoolMemberRecord {
  uid: string;
  email: string;
  cedula: string;
  role: UserRole;
  active: boolean;
  studentId?: string;
  courseId?: string;
}

interface SchoolContextValue {
  state: SchoolState;
  lastSyncAt: string;
  authReady: boolean;
  firebaseUser: User | null;
  activeSchoolId: string | null;
  isSchoolMemberView: boolean;
  memberStudentId: string | null;
  memberCourseId: string | null;
  canManageDirectory: boolean;
  membershipReady: boolean;
  schoolMembers: SchoolMemberRecord[];
  cloudConnected: boolean;
  cloudHasData: boolean;
  cloudSyncing: boolean;
  emailPasswordDisabled: boolean;
  cedulaAccessProvisioning: boolean;
  cedulaProvisionError: string | null;
  cedulaProvisionFailedCount: number;
  studentAccessProvisioning: boolean;
  studentProvisionError: string | null;
  studentProvisionFailedCount: number;
  pendingSyncCount: number;
  localSaveWarning: string | null;
  signInGoogle: () => Promise<User>;
  signOutGoogle: () => Promise<void>;
  signInWithCedulaCloud: (
    cedula: string,
    password: string
  ) => Promise<{
    teacher: TeacherProfile | null;
    student?: Student | null;
    role?: UserRole;
    mode: 'cloud' | 'local';
    error?: string;
  }>;
  provisionTeacherAccess: (
    teachersList?: TeacherProfile[],
    options?: { force?: boolean }
  ) => Promise<{
    provisioned: number;
    alreadyActive: number;
    failed: number;
    operationNotAllowed: boolean;
  }>;
  provisionStudentAccess: (
    studentsList?: Student[],
    options?: { force?: boolean }
  ) => Promise<{
    provisioned: number;
    alreadyActive: number;
    failed: number;
    operationNotAllowed: boolean;
  }>;
  authorizeSchoolMember: (input: {
    memberUid: string;
    email: string;
    cedula: string;
    role: UserRole;
    active: boolean;
    studentId?: string;
    courseId?: string;
  }) => Promise<void>;
  syncInitialDataToFirestore: () => Promise<void>;
  refreshTeachersFromCloud: () => Promise<{
    cloudCount: number;
    localCount: number;
    totalCount: number;
    pushedCount: number;
  }>;
  setActivePeriod: (periodId: string) => void;
  updateEvaluationModel: (model: EvaluationModel) => void;
  updateMieeConfig: (miee: MieeConfig) => void;
  applyLawPreset: (presetId: LawPresetId) => void;
  addCourse: (course: Omit<Course, 'id' | 'order'>) => void;
  addSubject: (subject: Omit<Subject, 'id'>) => void;
  assignSubjectTeacher: (subjectId: string, teacherId: string, weeklyHours?: number) => void;
  saveTeacherWorkload: (
    teacherId: string,
    assignments: Array<{ subjectId: string; weeklyHours: number }>,
    newSubject?: Omit<Subject, 'id' | 'teacherId' | 'teacherName'>
  ) => { updatedCount: number; createdSubjectId?: string };
  removeSubjectAssignment: (subjectId: string) => void;
  addTeacher: (teacher: Omit<TeacherProfile, 'id'>) => void;
  updateTeacher: (teacher: TeacherProfile) => void;
  bulkUpsertTeachers: (
    rows: Array<Omit<TeacherProfile, 'id'>>
  ) => Promise<{ createdCount: number; updatedCount: number }>;
  applyOfficialRoster2026: (options?: {
    includeSampleRat?: boolean;
  }) => Promise<{
    teachersUpdated: number;
    teachersCreated: number;
    studentsSynced: number;
    studentsRemoved: number;
    sampleRatAdded: number;
    pendingCedulas: string[];
  }>;
  addStudent: (student: Omit<Student, 'id'>) => void;
  updateStudent: (student: Student) => void;
  regenerateCourseSchedule: (courseId: string) => {
    unplacedHours: { subjectName: string; remaining: number }[];
  };
  regenerateAllSchedules: () => {
    totalPlaced: number;
    unplacedHours: { courseName: string; subjectName: string; remaining: number }[];
  };
  regenerateTeacherSchedule: (teacherId: string) => {
    placedCount: number;
    unplacedHours: { courseName: string; subjectName: string; remaining: number }[];
  };
  updateScheduleSlot: (
    courseId: string,
    day: DayOfWeek,
    blockIndex: number,
    subjectId: string | null
  ) => void;
  createActivity: (activity: Omit<Activity, 'id' | 'createdAt'>) => void;
  toggleActivityPublished: (activityId: string) => void;
  deleteActivity: (activityId: string) => void;
  upsertGrade: (
    studentId: string,
    activityId: string,
    score: number | null,
    observation?: string
  ) => void;
  upsertGradeImprovement: (
    studentId: string,
    activityId: string,
    improvement: GradeImprovementRecord,
    observation?: string
  ) => void;
  toggleStudentSubmission: (studentId: string, activityId: string) => void;
  submitStudentEvidence: (
    studentId: string,
    activityId: string,
    encryptedEvidenceTxt: string
  ) => void;
  markAttendance: (
    courseId: string,
    studentId: string,
    date: string,
    status: AttendanceStatus,
    note?: string
  ) => void;
  markCourseAllPresent: (courseId: string, date: string) => void;
  submitParentJustification: (
    courseId: string,
    studentId: string,
    date: string,
    justificationText: string
  ) => void;
  approveJustification: (recordId: string) => void;
  upsertEarlyAlert: (alertCase: EarlyAlertCase) => void;
  deleteEarlyAlert: (alertId: string) => void;
  notifyEarlyAlertRecipient: (
    alertId: string,
    recipient: 'estudiante' | 'representante' | 'ambos',
    actorName?: string
  ) => EarlyAlertNotificationLog | null;
  notifyGuardianEarlyAlert: (alertId: string) => void;
  signEarlyAlertDigitally: (
    alertId: string,
    signerName: string,
    signerCedula: string,
    signerRole: string
  ) => Promise<EarlyAlertDigitalSignature | null>;
  applyEarlyAlertScoreToGrade: (alertId: string) => void;
  emitEarlyAlertReportAndSyncGrade: (
    alertId: string,
    reinforcementScoreOverride?: number,
    mieeModeOverride?: MieeReinforcementMode,
    actorName?: string
  ) => EarlyAlertCase | null;
  clearSchedule: () => void;
  importBackupState: (payload: unknown) => {
    ok: boolean;
    message: string;
    counts?: { teachers: number; subjects: number; courses: number; schedule: number };
  };
  resetDemoData: () => void;
}

const SchoolContext = createContext<SchoolContextValue | null>(null);

const BELL_MIGRATION_FLAG = 'khipuescolar_bell_40m_v1';
const LOEI_ITEMS_MIGRATION_FLAG = 'khipuescolar_loei_items_v2';

const LEGACY_SCHOOL_NAME = 'Unidad Educativa Andina del Saber';
const DEFAULT_SCHOOL_NAME = 'Unidad Educativa Andes College';

function mergeMandatoryTeachers(teachers: TeacherProfile[]): {
  teachers: TeacherProfile[];
  changed: boolean;
} {
  let changed = false;
  const next = teachers.map((t) => {
    const cleanCedula = (t.cedula ?? '').trim();
    const expectedPass = (t.password || cleanCedula).trim();
    if (t.cedula !== cleanCedula || t.password !== expectedPass) {
      changed = true;
      return { ...t, cedula: cleanCedula, password: expectedPass };
    }
    return t;
  });

  for (const seedTeacher of INITIAL_SCHOOL_STATE.teachers) {
    const existsByCedula = next.some((t) => t.cedula.trim() === seedTeacher.cedula.trim());
    if (!existsByCedula) {
      next.push({
        ...seedTeacher,
        password: seedTeacher.password || seedTeacher.cedula,
      });
      changed = true;
    }
  }

  return { teachers: next, changed };
}

function serializeMieeConfig(miee: MieeConfig): Record<string, unknown> {
  const safeLog = Array.isArray(miee.changeLog)
    ? miee.changeLog
        .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry) && typeof entry === 'object')
        .slice(0, 15)
        .map((entry) => ({
          at: cleanStr(entry.at, 40),
          actor: cleanStr(entry.actor, 120),
          role: entry.role,
          action: cleanStr(entry.action, 80),
          summary: cleanStr(entry.summary, 300),
        }))
    : [];

  return {
    documentTitle: cleanStr(miee.documentTitle, 200),
    actaNumber: cleanStr(miee.actaNumber, 80),
    approvalDate: cleanStr(miee.approvalDate, 20),
    validityPeriod: cleanStr(miee.validityPeriod, 40),
    version: cleanStr(miee.version, 40),
    effectiveDate: cleanStr(miee.effectiveDate, 20),
    levelsSummary: cleanStr(miee.levelsSummary, 200),
    status: miee.status === 'aprobado' ? 'aprobado' : 'borrador',
    ...(miee.approvedBy ? { approvedBy: cleanStr(miee.approvedBy, 120) } : {}),
    ...(miee.approvedAt ? { approvedAt: cleanStr(miee.approvedAt, 40) } : {}),
    ...(miee.updatedBy ? { updatedBy: cleanStr(miee.updatedBy, 120) } : {}),
    ...(miee.updatedAt ? { updatedAt: cleanStr(miee.updatedAt, 40) } : {}),
    projectIncludedInSummative: Boolean(miee.projectIncludedInSummative),
    formativeMaxPerTrimester: Math.max(0, Math.min(20, Number(miee.formativeMaxPerTrimester) || 0)),
    formativeMaxPerYear: Math.max(0, Math.min(60, Number(miee.formativeMaxPerYear) || 0)),
    formativeEvidenceCountMid: Math.max(1, Math.min(10, Number(miee.formativeEvidenceCountMid) || 2)),
    formativeEvidenceCountLow: Math.max(1, Math.min(10, Number(miee.formativeEvidenceCountLow) || 3)),
    summativeDirectMin: Math.max(
      0,
      Math.min(10, Number.isFinite(Number(miee.summativeDirectMin)) ? Number(miee.summativeDirectMin) : 7.01)
    ),
    summativeDirectMax: Math.max(
      0,
      Math.min(10, Number.isFinite(Number(miee.summativeDirectMax)) ? Number(miee.summativeDirectMax) : 8.99)
    ),
    summativeDirectCap: Math.max(0, Math.min(10, Number(miee.summativeDirectCap) || 9.0)),
    summativeDirectMaxPerSubject: Math.max(0, Math.min(10, Number(miee.summativeDirectMaxPerSubject) || 1)),
    summativeDirectMaxOverall: Math.max(0, Math.min(30, Number(miee.summativeDirectMaxOverall) || 3)),
    summativeDirectRequestBusinessDays: Math.max(1, Math.min(30, Number(miee.summativeDirectRequestBusinessDays) || 2)),
    summativeReinfMin: Math.max(
      0,
      Math.min(10, Number.isFinite(Number(miee.summativeReinfMin)) ? Number(miee.summativeReinfMin) : 0.01)
    ),
    summativeReinfMax: Math.max(
      0,
      Math.min(10, Number.isFinite(Number(miee.summativeReinfMax)) ? Number(miee.summativeReinfMax) : 6.99)
    ),
    summativeReinfCap: Math.max(0, Math.min(10, Number(miee.summativeReinfCap) || 7.0)),
    summativeReinfFormula:
      miee.summativeReinfFormula === 'promedio_3_miee_644'
        ? 'promedio_3_miee_644'
        : 'promedio_2',
    summativeReinfMaxPerSubject: Math.max(0, Math.min(10, Number(miee.summativeReinfMaxPerSubject) || 2)),
    summativeReinfMaxOverall: Math.max(0, Math.min(30, Number(miee.summativeReinfMaxOverall) || 6)),
    summativeReinfRequestBusinessDays: Math.max(1, Math.min(30, Number(miee.summativeReinfRequestBusinessDays) || 2)),
    summativeReinfApplyDays: Math.max(1, Math.min(30, Number(miee.summativeReinfApplyDays) || 5)),
    preserveOriginalIfLower: Boolean(miee.preserveOriginalIfLower),
    excludeSupletorio: Boolean(miee.excludeSupletorio),
    exactSevenAction: 'revision_institucional',
    alertMissingConsecutive: Math.max(1, Math.min(20, Number(miee.alertMissingConsecutive) || 2)),
    alertMissingAccumulated: Math.max(1, Math.min(30, Number(miee.alertMissingAccumulated) || 3)),
    alertQualitativeRange: cleanStr(miee.alertQualitativeRange, 40, 'E- a C+'),
    changeLog: safeLog,
  };
}

function serializeImprovement(imp: GradeImprovementRecord): Record<string, unknown> {
  return {
    originalScore: Math.max(0, Math.min(10, Number(imp.originalScore) || 0)),
    procedure: imp.procedure,
    additionalScore:
      imp.additionalScore === null || imp.additionalScore === undefined
        ? null
        : Math.max(0, Math.min(10, Number(imp.additionalScore))),
    finalScore: Math.max(0, Math.min(10, Number(imp.finalScore) || 0)),
    status: imp.status,
    ...(imp.requestDate ? { requestDate: cleanStr(imp.requestDate, 20) } : {}),
    ...(imp.requestedBy ? { requestedBy: cleanStr(imp.requestedBy, 120) } : {}),
    ...(imp.approvedBy ? { approvedBy: cleanStr(imp.approvedBy, 120) } : {}),
    ...(imp.reinforcementEvidence
      ? { reinforcementEvidence: cleanStr(imp.reinforcementEvidence, 300) }
      : {}),
    formulaApplied: cleanStr(imp.formulaApplied, 220),
    ruleVersion: cleanStr(imp.ruleVersion, 40),
    ...(imp.updatedBy ? { updatedBy: cleanStr(imp.updatedBy, 120) } : {}),
    updatedAt: cleanStr(imp.updatedAt, 40),
  };
}

function loadInitialState(): SchoolState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      let parsed = JSON.parse(raw) as SchoolState;
      if (
        parsed &&
        Array.isArray(parsed.courses) &&
        Array.isArray(parsed.teachers) &&
        Array.isArray(parsed.students)
      ) {
        let changed = false;

        // Migrate legacy institution name to Unidad Educativa Andes College
        if (!parsed.institutionName || parsed.institutionName === LEGACY_SCHOOL_NAME) {
          parsed = { ...parsed, institutionName: DEFAULT_SCHOOL_NAME };
          changed = true;
        }

        // Ensure mandatory seed staff (including secretary 0604834788) and passwords exist
        const teacherMerge = mergeMandatoryTeachers(parsed.teachers);
        if (teacherMerge.changed) {
          parsed = { ...parsed, teachers: teacherMerge.teachers };
          changed = true;
        }

        // Ensure teacher avatar is updated to uploaded profile image
        const mainTeacher = parsed.teachers.find((t) => t.id === 'tch-main');
        if (mainTeacher && mainTeacher.avatarUrl !== '/assets/aistudio/image_561dcec4.png') {
          mainTeacher.avatarUrl = '/assets/aistudio/image_561dcec4.png';
          changed = true;
        }

        // Ensure default Andes College MIEE config exists
        if (!parsed.mieeConfig) {
          parsed = { ...parsed, mieeConfig: DEFAULT_ANDES_MIEE_CONFIG };
          changed = true;
        }

        if (!localStorage.getItem(BELL_MIGRATION_FLAG)) {
          let rebuilt: ScheduleSlot[] = [];
          for (const course of parsed.courses) {
            const courseSubjects = parsed.subjects.filter((s) => s.courseId === course.id);
            const { slots } = generateConflictFreeSchedule(
              course.id,
              course.classroom,
              courseSubjects,
              rebuilt,
              course.stage
            );
            rebuilt = [...rebuilt, ...slots];
          }
          parsed = { ...parsed, schedule: rebuilt };
          localStorage.setItem(BELL_MIGRATION_FLAG, '1');
          changed = true;
        }

        if (!localStorage.getItem(LOEI_ITEMS_MIGRATION_FLAG)) {
          const nextModel =
            parsed.evaluationModel?.presetId === 'loei_trimestral_70_30'
              ? LAW_PRESETS.loei_trimestral_70_30
              : parsed.evaluationModel;

          const existingIds = new Set(parsed.activities.map((a) => a.id));
          const extraActivities = INITIAL_SCHOOL_STATE.activities.filter(
            (a) => (a.type === 'taller' || a.type === 'proyecto') && !existingIds.has(a.id)
          );
          const extraActIds = new Set(extraActivities.map((a) => a.id));
          const extraGrades = INITIAL_SCHOOL_STATE.grades.filter((g) =>
            extraActIds.has(g.activityId)
          );

          parsed = {
            ...parsed,
            evaluationModel: nextModel,
            activities: [...parsed.activities, ...extraActivities],
            grades: [...parsed.grades, ...extraGrades],
          };
          localStorage.setItem(LOEI_ITEMS_MIGRATION_FLAG, '1');
          changed = true;
        }

        // Ensure evaluationModel weights always includes interdisciplinar and mieeReinforcementMode
        if (
          parsed.evaluationModel?.weights &&
          (parsed.evaluationModel.weights.interdisciplinar === undefined ||
            !parsed.evaluationModel.mieeReinforcementMode)
        ) {
          parsed = {
            ...parsed,
            evaluationModel: {
              ...parsed.evaluationModel,
              mieeReinforcementMode:
                parsed.evaluationModel.mieeReinforcementMode ?? 'insumo_adicional',
              weights: {
                ...parsed.evaluationModel.weights,
                interdisciplinar: parsed.evaluationModel.weights.interdisciplinar ?? 0,
              },
            },
          };
          changed = true;
        }

        // Normalize schedule slot IDs to ASCII-only so Firestore isValidId passes
        if (Array.isArray(parsed.schedule)) {
          let scheduleNormalized = false;
          const normalizedSchedule = parsed.schedule.map((slot) => {
            const safeId = `slot-${normalizeSlotIdPart(slot.courseId)}-${normalizeSlotIdPart(slot.day)}-${slot.blockIndex}`;
            if (slot.id !== safeId) {
              scheduleNormalized = true;
              return { ...slot, id: safeId };
            }
            return slot;
          });
          if (scheduleNormalized) {
            parsed = { ...parsed, schedule: normalizedSchedule };
            changed = true;
          }
        }

        // Ensure earlyAlerts exists for users migrating from v4 without earlyAlerts
        if (!Array.isArray(parsed.earlyAlerts)) {
          parsed = {
            ...parsed,
            earlyAlerts: INITIAL_SCHOOL_STATE.earlyAlerts,
          };
          changed = true;
        }

        if (changed) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        }
        return parsed;
      }
    }
  } catch {
    // ignore storage parse failures
  }
  try {
    localStorage.setItem(BELL_MIGRATION_FLAG, '1');
    localStorage.setItem(LOEI_ITEMS_MIGRATION_FLAG, '1');
  } catch {
    // ignore
  }
  return INITIAL_SCHOOL_STATE;
}

export const SchoolProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<SchoolState>(loadInitialState);
  const [lastSyncAt, setLastSyncAt] = useState<string>(() => new Date().toISOString());
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [activeSchoolId, setActiveSchoolId] = useState<string | null>(null);
  const [isSchoolMemberView, setIsSchoolMemberView] = useState(false);
  const [memberRole, setMemberRole] = useState<UserRole | null>(null);
  const [memberStudentId, setMemberStudentId] = useState<string | null>(null);
  const [memberCourseId, setMemberCourseId] = useState<string | null>(null);
  const [membershipReady, setMembershipReady] = useState(false);
  const [schoolMembers, setSchoolMembers] = useState<SchoolMemberRecord[]>([]);
  const [schoolMembersLoaded, setSchoolMembersLoaded] = useState(false);
  const [emailPasswordDisabled, setEmailPasswordDisabled] = useState(false);
  const [cedulaAccessProvisioning, setCedulaAccessProvisioning] = useState(false);
  const [cedulaProvisionError, setCedulaProvisionError] = useState<string | null>(null);
  const [cedulaProvisionFailedCount, setCedulaProvisionFailedCount] = useState(0);
  const [studentAccessProvisioning, setStudentAccessProvisioning] = useState(false);
  const [studentProvisionError, setStudentProvisionError] = useState<string | null>(null);
  const [studentProvisionFailedCount, setStudentProvisionFailedCount] = useState(0);
  const canManageDirectory =
    !isSchoolMemberView ||
    memberRole === 'coordinador' ||
    memberRole === 'secretaria' ||
    memberRole === 'rector';
  const canManageDirectoryRef = useRef<boolean>(canManageDirectory);
  canManageDirectoryRef.current = canManageDirectory;
  const memberRoleRef = useRef<UserRole | null>(memberRole);
  memberRoleRef.current = memberRole;
  const memberStudentIdRef = useRef<string | null>(memberStudentId);
  memberStudentIdRef.current = memberStudentId;
  const memberCourseIdRef = useRef<string | null>(memberCourseId);
  memberCourseIdRef.current = memberCourseId;
  const [cloudHasData, setCloudHasData] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(
    () => loadPendingSyncQueue().length
  );
  const [localSaveWarning, setLocalSaveWarning] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const activeSchoolIdRef = useRef<string | null>(activeSchoolId);
  activeSchoolIdRef.current = activeSchoolId;
  const isMemberViewRef = useRef<boolean>(isSchoolMemberView);
  isMemberViewRef.current = isSchoolMemberView;
  const schoolMembersRef = useRef<SchoolMemberRecord[]>(schoolMembers);
  schoolMembersRef.current = schoolMembers;
  const attemptedProvisionKeysRef = useRef<Set<string>>(new Set());
  const attemptedStudentProvisionKeysRef = useRef<Set<string>>(new Set());
  const forceProvisionCedulasRef = useRef<Set<string>>(new Set());
  const emailPasswordDisabledRef = useRef<boolean>(false);

  const pendingSyncOpsRef = useRef<PendingSyncOp[]>(loadPendingSyncQueue());
  const pendingLocalWritesRef = useRef<Map<string, number>>(new Map());
  const flushingQueueRef = useRef<boolean>(false);

  const saveLocalSnapshot = useCallback((next: SchoolState) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setLocalSaveWarning(null);
    } catch (err) {
      console.warn('No se pudo guardar localmente el estado:', err);
      setLocalSaveWarning(
        'El almacenamiento local del navegador está lleno. Conecta la nube para resguardar todos tus datos automáticamente.'
      );
    }
  }, []);

  const persistLocalAndBroadcast = useCallback(
    (next: SchoolState) => {
      saveLocalSnapshot(next);
      setLastSyncAt(new Date().toISOString());
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
        channel.postMessage({ type: 'STATE_SYNC', payload: next });
        channel.close();
      }
    },
    [saveLocalSnapshot]
  );

  const enqueuePendingOp = useCallback((op: PendingSyncOp) => {
    const key = `${op.subName}:${op.docId}`;
    const filtered = pendingSyncOpsRef.current.filter(
      (item) => `${item.subName}:${item.docId}` !== key
    );
    const nextQueue = [...filtered, op];
    pendingSyncOpsRef.current = nextQueue;
    savePendingSyncQueue(nextQueue);
    setPendingSyncCount(nextQueue.length);
  }, []);

  const removePendingOp = useCallback((subName: string, docId: string) => {
    const key = `${subName}:${docId}`;
    const nextQueue = pendingSyncOpsRef.current.filter(
      (item) => `${item.subName}:${item.docId}` !== key
    );
    if (nextQueue.length !== pendingSyncOpsRef.current.length) {
      pendingSyncOpsRef.current = nextQueue;
      savePendingSyncQueue(nextQueue);
      setPendingSyncCount(nextQueue.length);
    }
  }, []);

  const commitLocal = useCallback(
    (updater: (prev: SchoolState) => SchoolState) => {
      setState((prev) => {
        const next = updater(prev);
        stateRef.current = next;
        persistLocalAndBroadcast(next);
        return next;
      });
    },
    [persistLocalAndBroadcast]
  );

  // Firebase Auth Readiness Gate (also finishes redirect sign-in on standalone domains like Vercel)
  useEffect(() => {
    void completeGoogleRedirectSignIn();
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Resolve whether this Firebase user is a school owner/admin or an authorized member (email or cedula)
  useEffect(() => {
    if (!authReady) return;
    if (!isTrustedCloudUser(firebaseUser)) {
      setActiveSchoolId(null);
      setIsSchoolMemberView(false);
      setMemberRole(null);
      setMemberStudentId(null);
      setMemberCourseId(null);
      setSchoolMembers([]);
      setSchoolMembersLoaded(false);
      setMembershipReady(true);
      return;
    }

    const activeUser = firebaseUser!;
    const isCedulaLogin = isCedulaAuthUser(activeUser);
    let cancelled = false;
    setMembershipReady(false);
    (async () => {
      try {
        const memSnap = await getDoc(doc(db, 'userMemberships', activeUser.uid));
        if (cancelled) return;
        if (memSnap.exists()) {
          const data = memSnap.data() as {
            schoolId?: string;
            active?: boolean;
            role?: UserRole;
            studentId?: string;
            courseId?: string;
          };
          if (
            data.active === true &&
            typeof data.schoolId === 'string' &&
            data.schoolId.length > 0 &&
            (data.schoolId !== activeUser.uid || isCedulaLogin)
          ) {
            setActiveSchoolId(data.schoolId);
            setIsSchoolMemberView(true);
            setMemberRole(data.role ?? 'docente');
            setMemberStudentId(typeof data.studentId === 'string' ? data.studentId : null);
            setMemberCourseId(typeof data.courseId === 'string' ? data.courseId : null);
            setMembershipReady(true);
            return;
          }
        }
      } catch {
        // Ignore lookup error and handle fallback below
      }
      if (!cancelled) {
        if (isCedulaLogin) {
          setActiveSchoolId(null);
          setIsSchoolMemberView(false);
          setMemberRole(null);
          setMemberStudentId(null);
          setMemberCourseId(null);
        } else {
          setActiveSchoolId(activeUser.uid);
          setIsSchoolMemberView(false);
          setMemberRole(null);
          setMemberStudentId(null);
          setMemberCourseId(null);
        }
        setMembershipReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser]);

  // Listen to authorized school members list (owner/admin or institutional managers)
  useEffect(() => {
    const canListMembers =
      authReady &&
      membershipReady &&
      isTrustedCloudUser(firebaseUser) &&
      Boolean(activeSchoolId) &&
      (!isSchoolMemberView || (memberRole !== null && isManagementRole(memberRole)));
    if (!canListMembers || !activeSchoolId) {
      setSchoolMembersLoaded(false);
      return;
    }
    const q = query(collection(db, 'schools', activeSchoolId, 'members'), limit(300));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data() as Partial<SchoolMemberRecord>;
          return {
            uid: d.id,
            email: typeof data.email === 'string' ? data.email : '',
            cedula: typeof data.cedula === 'string' ? data.cedula : '',
            role: (data.role as UserRole) ?? 'docente',
            active: data.active !== false,
            ...(typeof data.studentId === 'string' ? { studentId: data.studentId } : {}),
            ...(typeof data.courseId === 'string' ? { courseId: data.courseId } : {}),
          };
        });
        setSchoolMembers(list);
        setSchoolMembersLoaded(true);
      },
      () => {
        setSchoolMembersLoaded(true);
      }
    );
    return unsub;
  }, [authReady, membershipReady, firebaseUser, activeSchoolId, isSchoolMemberView, memberRole]);

  const authorizeSchoolMember = useCallback(
    async (input: {
      memberUid: string;
      email: string;
      cedula: string;
      role: UserRole;
      active: boolean;
      studentId?: string;
      courseId?: string;
    }) => {
      const canAuthStudentAsManager =
        Boolean(firebaseUser) && canManageDirectoryRef.current && input.role === 'estudiante';
      if (
        (!firebaseUser?.emailVerified || isSchoolMemberView) &&
        !canAuthStudentAsManager
      ) {
        throw new Error(
          input.role === 'estudiante'
            ? 'Solo Autoridades (Rector, Coordinador o Secretaría) conectadas a la nube pueden gestionar accesos de estudiantes.'
            : 'Solo el coordinador o administrador conectado puede autorizar correos docentes.'
        );
      }
      if (!activeSchoolId) {
        throw new Error('Conecta la nube institucional antes de gestionar accesos.');
      }
      const cleanUid = input.memberUid.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
      const cleanEmail = input.email.trim().toLowerCase().slice(0, 160);
      const cleanCedula = input.cedula.replace(/\D/g, '').slice(0, 10);
      if (cleanUid.length < 6) {
        throw new Error('Ingresa un UID válido (se muestra al registrar la cuenta).');
      }
      if (!cleanEmail.includes('@') || cleanEmail.length < 5) {
        throw new Error('Ingresa un correo electrónico válido.');
      }
      if (cleanCedula.length !== 10) {
        throw new Error('Ingresa una cédula válida de 10 dígitos.');
      }
      const cleanStudentId = input.studentId ? normalizeSlotIdPart(input.studentId) : undefined;
      const cleanCourseId = input.courseId ? normalizeSlotIdPart(input.courseId) : undefined;
      if (input.role === 'estudiante' && (!cleanStudentId || !cleanCourseId)) {
        throw new Error('El perfil estudiante requiere studentId y courseId válidos.');
      }

      const memberRef = doc(db, 'schools', activeSchoolId, 'members', cleanUid);
      const lookupRef = doc(db, 'userMemberships', cleanUid);
      const [memberSnap, lookupSnap] = await Promise.all([getDoc(memberRef), getDoc(lookupRef)]);
      const batch = writeBatch(db);

      const studentFields =
        input.role === 'estudiante' && cleanStudentId && cleanCourseId
          ? { studentId: cleanStudentId, courseId: cleanCourseId }
          : {};

      if (memberSnap.exists()) {
        batch.update(memberRef, {
          email: cleanEmail,
          cedula: cleanCedula,
          role: input.role,
          active: input.active,
          ...studentFields,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(memberRef, {
          uid: cleanUid,
          email: cleanEmail,
          cedula: cleanCedula,
          role: input.role,
          active: input.active,
          ...studentFields,
          ownerId: activeSchoolId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const lookupSchoolMismatch =
        lookupSnap.exists() && lookupSnap.data()?.schoolId !== activeSchoolId;
      if (lookupSchoolMismatch) {
        await deleteDoc(lookupRef);
      }

      if (lookupSnap.exists() && !lookupSchoolMismatch) {
        batch.update(lookupRef, {
          cedula: cleanCedula,
          role: input.role,
          active: input.active,
          ...studentFields,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(lookupRef, {
          schoolId: activeSchoolId,
          cedula: cleanCedula,
          role: input.role,
          active: input.active,
          ...studentFields,
          ownerId: activeSchoolId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
    },
    [firebaseUser, activeSchoolId, isSchoolMemberView]
  );

  const rootDocInitPromisesRef = useRef<Record<string, Promise<void> | undefined>>({});
  const deletedSubjectIdsRef = useRef<Set<string>>(new Set());
  const deletedSlotIdsRef = useRef<Set<string>>(new Set());
  const clearScheduleGuardUntilRef = useRef<number>(0);

  // Ensure root school doc exists before writing subcollections (deduplicated against concurrent writes)
  const ensureSchoolRootDoc = useCallback(
    async (uid: string, snapshotState: SchoolState) => {
      if (isMemberViewRef.current) return;
      const existingPromise = rootDocInitPromisesRef.current[uid];
      if (existingPromise) {
        return existingPromise;
      }

      const initPromise = (async () => {
        const rootPath = `schools/${uid}`;
        let snapExists = false;
        try {
          const snap = await getDoc(doc(db, 'schools', uid));
          snapExists = snap.exists();
        } catch (err) {
          delete rootDocInitPromisesRef.current[uid];
          handleFirestoreError(err, OperationType.GET, rootPath);
        }

        if (!snapExists) {
          try {
            const safeWeights = {
              tarea: Number(snapshotState.evaluationModel.weights?.tarea ?? 25) || 0,
              leccion: Number(snapshotState.evaluationModel.weights?.leccion ?? 25) || 0,
              taller: Number(snapshotState.evaluationModel.weights?.taller ?? 10) || 0,
              proyecto: Number(snapshotState.evaluationModel.weights?.proyecto ?? 10) || 0,
              interdisciplinar:
                Number(snapshotState.evaluationModel.weights?.interdisciplinar ?? 10) || 0,
              examen: Number(snapshotState.evaluationModel.weights?.examen ?? 20) || 0,
            };
            const safePeriods =
              Array.isArray(snapshotState.periods) && snapshotState.periods.length > 0
                ? snapshotState.periods.slice(0, 6)
                : INITIAL_SCHOOL_STATE.periods.slice(0, 6);
            const safePeriodId =
              normalizeSlotIdPart(snapshotState.activePeriodId || '') ||
              normalizeSlotIdPart(safePeriods[0].id) ||
              'per-t1';
            await setDoc(doc(db, 'schools', uid), {
              institutionName: cleanMinStr(
                snapshotState.institutionName,
                160,
                DEFAULT_SCHOOL_NAME
              ),
              academicYear: cleanMinStr(snapshotState.academicYear, 32, '2026 - 2027'),
              activePeriodId: safePeriodId,
              evaluationModel: {
                presetId: cleanStr(
                  snapshotState.evaluationModel.presetId,
                  40,
                  'loei_trimestral_70_30'
                ),
                lawReferenceName: cleanStr(
                  snapshotState.evaluationModel.lawReferenceName,
                  160,
                  LAW_PRESETS.loei_trimestral_70_30.lawReferenceName
                ),
                regimeLabel: cleanStr(
                  snapshotState.evaluationModel.regimeLabel,
                  160,
                  LAW_PRESETS.loei_trimestral_70_30.regimeLabel
                ),
                scaleMax: Number(snapshotState.evaluationModel.scaleMax) || 10,
                passingScore: Number(snapshotState.evaluationModel.passingScore) || 7,
                mieeReinforcementMode:
                  snapshotState.evaluationModel.mieeReinforcementMode ===
                  'promedio_insumo_tope_7'
                    ? 'promedio_insumo_tope_7'
                    : 'insumo_adicional',
                weights: safeWeights,
              },
              periods: safePeriods,
              mieeConfig: serializeMieeConfig(
                snapshotState.mieeConfig ?? DEFAULT_ANDES_MIEE_CONFIG
              ),
              ownerId: uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            setCloudHasData(true);
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, rootPath);
          } finally {
            delete rootDocInitPromisesRef.current[uid];
          }
        } else {
          delete rootDocInitPromisesRef.current[uid];
        }
      })();

      rootDocInitPromisesRef.current[uid] = initPromise;
      return initPromise;
    },
    []
  );

  // Attach bounded Firestore real-time listeners once authenticated and school membership resolved
  useEffect(() => {
    if (!authReady || !membershipReady || !isTrustedCloudUser(firebaseUser) || !activeSchoolId) {
      setCloudHasData(false);
      return;
    }

    const uid = activeSchoolId;
    const unsubs: (() => void)[] = [];

    // Check root school document first
    const schoolDocRef = doc(db, 'schools', uid);
    unsubs.push(
      onSnapshot(
        schoolDocRef,
        (docSnap) => {
          if (docSnap.exists()) {
            setCloudHasData(true);
            const data = docSnap.data();
            setState((prev) => {
              const rawEvalModel = data.evaluationModel ?? prev.evaluationModel;
              const rawInstName = (data.institutionName as string | undefined) ?? prev.institutionName;
              const normalizedInstName =
                !rawInstName || rawInstName === LEGACY_SCHOOL_NAME
                  ? DEFAULT_SCHOOL_NAME
                  : rawInstName;
              const next: SchoolState = {
                ...prev,
                institutionName: normalizedInstName,
                academicYear: data.academicYear ?? prev.academicYear,
                activePeriodId: data.activePeriodId ?? prev.activePeriodId,
                evaluationModel: {
                  ...rawEvalModel,
                  mieeReinforcementMode:
                    rawEvalModel?.mieeReinforcementMode ?? 'insumo_adicional',
                },
                mieeConfig:
                  (data.mieeConfig as MieeConfig | undefined) ??
                  prev.mieeConfig ??
                  DEFAULT_ANDES_MIEE_CONFIG,
                periods: Array.isArray(data.periods) ? data.periods : prev.periods,
              };
              persistLocalAndBroadcast(next);
              return next;
            });
          } else {
            setCloudHasData(false);
          }
        },
        (error) => {
          handleFirestoreError(error, OperationType.GET, `schools/${uid}`);
        }
      )
    );

    const subscribeSubcollection = <T,>(
      subName: string,
      maxDocs: number,
      applyItems: (items: T[]) => void
    ) => {
      const path = `schools/${uid}/${subName}`;
      const q = query(
        collection(db, 'schools', uid, subName),
        where('ownerId', '==', uid),
        limit(maxDocs)
      );
      const unsub = onSnapshot(
        q,
        (snapshot) => {
          if (snapshot.empty) {
            if (isMemberViewRef.current && (subName === 'scheduleSlots' || subName === 'earlyAlerts')) {
              applyItems([]);
            }
            return;
          }
          const items = snapshot.docs.map((d) => ({
            id: d.id,
            ...d.data(),
          })) as T[];
          applyItems(items);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, path);
        }
      );
      unsubs.push(unsub);
    };

    const isProtectedLocal = (subName: string, id: string): boolean => {
      const safeId = normalizeSlotIdPart(id);
      const key = `${subName}:${safeId}`;
      const ts = pendingLocalWritesRef.current.get(key);
      if (ts && Date.now() - ts < 20000) return true;
      return pendingSyncOpsRef.current.some(
        (op) => op.subName === subName && op.docId === safeId
      );
    };

    const mergeByKey = <T,>(
      subName: string,
      cloudItems: T[],
      prevItems: T[],
      getKey: (item: T) => string,
      deletedSet?: Set<string>
    ): T[] => {
      const cloudMap = new Map<string, T>();
      for (const item of cloudItems) {
        const key = getKey(item);
        if (deletedSet?.has(key)) continue;
        cloudMap.set(key, item);
      }
      const prevMap = new Map<string, T>();
      for (const item of prevItems) {
        prevMap.set(getKey(item), item);
      }
      // For school members, Firestore is authoritative unless this device has pending local edits
      for (const [key, localItem] of prevMap.entries()) {
        if (deletedSet?.has(key)) continue;
        if (isMemberViewRef.current) {
          if (isProtectedLocal(subName, key)) {
            cloudMap.set(key, localItem);
          }
        } else if (!cloudMap.has(key) || isProtectedLocal(subName, key)) {
          cloudMap.set(key, localItem);
        }
      }
      return Array.from(cloudMap.values());
    };

    const mergeById = <T extends { id: string }>(
      subName: string,
      cloudItems: T[],
      prevItems: T[],
      deletedSet?: Set<string>
    ): T[] => mergeByKey(subName, cloudItems, prevItems, (item) => item.id, deletedSet);

    const isStudentScoped =
      isSchoolMemberView &&
      memberRole === 'estudiante' &&
      Boolean(memberStudentId) &&
      Boolean(memberCourseId);

    const subscribeFilteredSubcollection = <T,>(
      subName: string,
      field: string,
      value: string,
      maxDocs: number,
      applyItems: (items: T[]) => void
    ) => {
      const path = `schools/${uid}/${subName}`;
      const q = query(
        collection(db, 'schools', uid, subName),
        where(field, '==', value),
        limit(maxDocs)
      );
      const unsub = onSnapshot(
        q,
        (snapshot) => {
          const items = snapshot.docs.map((d) => ({
            id: d.id,
            ...d.data(),
          })) as T[];
          applyItems(items);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, path);
        }
      );
      unsubs.push(unsub);
    };

    if (isStudentScoped && memberStudentId && memberCourseId) {
      unsubs.push(
        onSnapshot(
          doc(db, 'schools', uid, 'courses', memberCourseId),
          (snap) => {
            if (!snap.exists()) return;
            const courseDoc = { id: snap.id, ...(snap.data() as Omit<Course, 'id'>) } as Course;
            setState((prev) => {
              const next = { ...prev, courses: [courseDoc] };
              saveLocalSnapshot(next);
              return next;
            });
          },
          (error) => {
            handleFirestoreError(error, OperationType.GET, `schools/${uid}/courses/${memberCourseId}`);
          }
        )
      );

      unsubs.push(
        onSnapshot(
          doc(db, 'schools', uid, 'students', memberStudentId),
          (snap) => {
            if (!snap.exists()) return;
            const stuDoc = { id: snap.id, ...(snap.data() as Omit<Student, 'id'>) } as Student;
            setState((prev) => {
              const next = { ...prev, students: [stuDoc] };
              saveLocalSnapshot(next);
              return next;
            });
          },
          (error) => {
            handleFirestoreError(error, OperationType.GET, `schools/${uid}/students/${memberStudentId}`);
          }
        )
      );

      subscribeFilteredSubcollection<Subject>('subjects', 'courseId', memberCourseId, 80, (items) => {
        setState((prev) => {
          const next = { ...prev, subjects: items };
          saveLocalSnapshot(next);
          return next;
        });
      });

      subscribeFilteredSubcollection<ScheduleSlot>('scheduleSlots', 'courseId', memberCourseId, 200, (items) => {
        setState((prev) => {
          const next = { ...prev, schedule: items };
          saveLocalSnapshot(next);
          return next;
        });
      });

      subscribeFilteredSubcollection<Activity>('activities', 'courseId', memberCourseId, 300, (items) => {
        setState((prev) => {
          const next = { ...prev, activities: items };
          saveLocalSnapshot(next);
          return next;
        });
      });

      subscribeFilteredSubcollection<GradeEntry>('grades', 'studentId', memberStudentId, 500, (items) => {
        setState((prev) => {
          const merged = mergeByKey(
            'grades',
            items,
            prev.grades.filter((g) => g.studentId === memberStudentId),
            (g) => `${g.studentId}_${g.activityId}`
          );
          const next = { ...prev, grades: merged };
          saveLocalSnapshot(next);
          return next;
        });
      });

      subscribeFilteredSubcollection<AttendanceRecord>('attendance', 'studentId', memberStudentId, 300, (items) => {
        setState((prev) => {
          const next = { ...prev, attendance: items };
          saveLocalSnapshot(next);
          return next;
        });
      });

      subscribeFilteredSubcollection<RealtimeEvent>('realtimeEvents', 'targetStudentId', memberStudentId, 35, (items) => {
        setState((prev) => {
          const sorted = items
            .sort((a, b) => (b.timestamp ?? '').localeCompare(a.timestamp ?? ''))
            .slice(0, 35);
          const next = { ...prev, realtimeEvents: sorted };
          saveLocalSnapshot(next);
          return next;
        });
      });

      return () => {
        unsubs.forEach((u) => u());
      };
    }

    subscribeSubcollection<Course>('courses', 100, (items) => {
      setState((prev) => {
        const merged = mergeById('courses', items, prev.courses).sort(
          (a, b) => a.order - b.order
        );
        const next = { ...prev, courses: merged };
        saveLocalSnapshot(next);
        return next;
      });
    });

    subscribeSubcollection<Subject>('subjects', 350, (items) => {
      setState((prev) => {
        const merged = mergeById(
          'subjects',
          items,
          prev.subjects,
          deletedSubjectIdsRef.current
        );
        const next = { ...prev, subjects: merged };
        saveLocalSnapshot(next);
        return next;
      });
    });

    subscribeSubcollection<TeacherProfile>('teachers', 200, (items) => {
      setState((prev) => {
        const cloudWithPasswords = items.map((t) => ({
          ...t,
          cedula: (t.cedula ?? '').trim(),
          password: (t.password || t.cedula || '').trim(),
        }));
        const cloudIds = new Set(cloudWithPasswords.map((t) => t.id));
        const cloudCedulas = new Set(
          cloudWithPasswords.map((t) => t.cedula).filter((c) => c.length > 0)
        );
        const localOnly = prev.teachers.filter((t) => {
          const cleanCedula = (t.cedula ?? '').trim();
          return !cloudIds.has(t.id) && (!cleanCedula || !cloudCedulas.has(cleanCedula));
        });
        const mergedRaw = cloudWithPasswords.map((ct) => {
          if (isProtectedLocal('teachers', ct.id)) {
            const localMatch = prev.teachers.find((lt) => lt.id === ct.id);
            if (localMatch) return localMatch;
          }
          return ct;
        });
        const { teachers: merged } = mergeMandatoryTeachers([
          ...mergedRaw,
          ...localOnly,
        ]);
        const next = { ...prev, teachers: merged };
        saveLocalSnapshot(next);
        return next;
      });
    });

    subscribeSubcollection<Student>('students', 500, (items) => {
      setState((prev) => {
        const localPassById = new Map<string, string>();
        for (const ls of prev.students) {
          if (ls.password) localPassById.set(ls.id, ls.password);
        }
        const normalizedCloud = items.map((cs) => {
          const localPass = localPassById.get(cs.id);
          return localPass ? { ...cs, password: localPass } : cs;
        });
        const merged = mergeById('students', normalizedCloud, prev.students);
        const next = { ...prev, students: merged };
        saveLocalSnapshot(next);
        return next;
      });
    });

    subscribeSubcollection<ScheduleSlot>('scheduleSlots', 1000, (items) => {
      if (Date.now() < clearScheduleGuardUntilRef.current) return;
      setState((prev) => {
        const merged = mergeById(
          'scheduleSlots',
          items,
          prev.schedule,
          deletedSlotIdsRef.current
        );
        const next = { ...prev, schedule: merged };
        saveLocalSnapshot(next);
        return next;
      });
    });

    subscribeSubcollection<Activity>('activities', 500, (items) => {
      setState((prev) => {
        const merged = mergeById('activities', items, prev.activities);
        const next = { ...prev, activities: merged };
        saveLocalSnapshot(next);
        return next;
      });
    });

    subscribeSubcollection<GradeEntry>('grades', 2000, (items) => {
      setState((prev) => {
        const merged = mergeByKey(
          'grades',
          items,
          prev.grades,
          (g) => `${g.studentId}_${g.activityId}`
        );
        const next = { ...prev, grades: merged };
        saveLocalSnapshot(next);
        return next;
      });
    });

    subscribeSubcollection<AttendanceRecord>('attendance', 1000, (items) => {
      setState((prev) => {
        const merged = mergeById('attendance', items, prev.attendance);
        const next = { ...prev, attendance: merged };
        saveLocalSnapshot(next);
        return next;
      });
    });

    subscribeSubcollection<RealtimeEvent>('realtimeEvents', 35, (items) => {
      setState((prev) => {
        const sorted = mergeById('realtimeEvents', items, prev.realtimeEvents)
          .sort((a, b) => (b.timestamp ?? '').localeCompare(a.timestamp ?? ''))
          .slice(0, 35);
        const next = { ...prev, realtimeEvents: sorted };
        saveLocalSnapshot(next);
        return next;
      });
    });

    subscribeSubcollection<EarlyAlertCase>('earlyAlerts', 200, (items) => {
      const normalized = items.map((item) => {
        const rawUpdated = item.updatedAt as unknown as { toDate?: () => Date } | string;
        const updatedAt =
          rawUpdated && typeof rawUpdated === 'object' && typeof rawUpdated.toDate === 'function'
            ? rawUpdated.toDate().toISOString().slice(0, 10)
            : typeof rawUpdated === 'string'
              ? rawUpdated
              : new Date().toISOString().slice(0, 10);
        return {
          ...item,
          updatedAt,
        };
      });
      setState((prev) => {
        const sorted = mergeById('earlyAlerts', normalized, prev.earlyAlerts).sort((a, b) =>
          (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '')
        );
        const next = { ...prev, earlyAlerts: sorted };
        saveLocalSnapshot(next);
        return next;
      });
    });

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [
    authReady,
    membershipReady,
    firebaseUser,
    activeSchoolId,
    isSchoolMemberView,
    memberRole,
    memberStudentId,
    memberCourseId,
    persistLocalAndBroadcast,
    saveLocalSnapshot,
  ]);

  // One-time safe cloud backfill (outside onSnapshot) for secretary account & Andes College name migration
  const migrationRanRef = useRef<string | null>(null);
  useEffect(() => {
    if (!authReady || !membershipReady || !firebaseUser?.emailVerified || !cloudHasData || isSchoolMemberView) return;
    const uid = activeSchoolId ?? firebaseUser.uid;
    if (migrationRanRef.current === uid) return;
    migrationRanRef.current = uid;

    (async () => {
      const rootRef = doc(db, 'schools', uid);
      try {
        const rootSnap = await getDoc(rootRef);
        if (rootSnap.exists()) {
          const rootData = rootSnap.data() as Record<string, unknown>;
          const allowedSchoolKeys = new Set([
            'institutionName',
            'academicYear',
            'activePeriodId',
            'evaluationModel',
            'mieeConfig',
            'periods',
            'ownerId',
            'createdAt',
            'updatedAt',
          ]);
          const hasUnknownRootKeys = Object.keys(rootData).some((k) => !allowedSchoolKeys.has(k));
          const hasValidCreatedAt =
            Boolean(rootData.createdAt) &&
            typeof rootData.createdAt === 'object' &&
            typeof (rootData.createdAt as { toMillis?: unknown }).toMillis === 'function';
          const rawEval =
            rootData.evaluationModel && typeof rootData.evaluationModel === 'object'
              ? (rootData.evaluationModel as Record<string, unknown>)
              : {};
          const rawWeights =
            rawEval.weights && typeof rawEval.weights === 'object'
              ? (rawEval.weights as Record<string, unknown>)
              : {};
          const allowedEvalKeys = new Set([
            'presetId',
            'lawReferenceName',
            'regimeLabel',
            'scaleMax',
            'passingScore',
            'weights',
            'mieeReinforcementMode',
          ]);
          const requiredWeightKeys = [
            'tarea',
            'leccion',
            'taller',
            'proyecto',
            'interdisciplinar',
            'examen',
          ];
          const isFiniteNum = (v: unknown): v is number =>
            typeof v === 'number' && Number.isFinite(v);
          const hasValidEvalModel =
            Object.keys(rawEval).every((k) => allowedEvalKeys.has(k)) &&
            typeof rawEval.presetId === 'string' &&
            rawEval.presetId.length <= 40 &&
            typeof rawEval.lawReferenceName === 'string' &&
            rawEval.lawReferenceName.length <= 160 &&
            typeof rawEval.regimeLabel === 'string' &&
            rawEval.regimeLabel.length <= 160 &&
            isFiniteNum(rawEval.scaleMax) &&
            rawEval.scaleMax > 0 &&
            rawEval.scaleMax <= 100 &&
            isFiniteNum(rawEval.passingScore) &&
            rawEval.passingScore >= 0 &&
            rawEval.passingScore <= 100 &&
            (!('mieeReinforcementMode' in rawEval) ||
              rawEval.mieeReinforcementMode === 'insumo_adicional' ||
              rawEval.mieeReinforcementMode === 'promedio_insumo_tope_7') &&
            Object.keys(rawWeights).length === requiredWeightKeys.length &&
            requiredWeightKeys.every((k) => isFiniteNum(rawWeights[k]));

          const rawPeriods = Array.isArray(rootData.periods) ? rootData.periods : [];
          const hasValidPeriods =
            rawPeriods.length >= 1 &&
            rawPeriods.length <= 6 &&
            Boolean(rawPeriods[0]) &&
            typeof rawPeriods[0] === 'object';
          const rawActivePeriodId =
            typeof rootData.activePeriodId === 'string' ? rootData.activePeriodId : '';
          const hasValidActivePeriod =
            /^[a-zA-Z0-9_-]+$/.test(rawActivePeriodId) && rawActivePeriodId.length <= 128;
          const rawAcademicYear =
            typeof rootData.academicYear === 'string' ? rootData.academicYear.trim() : '';
          const hasValidAcademicYear = rawAcademicYear.length >= 4 && rawAcademicYear.length <= 32;
          const rawInstName =
            typeof rootData.institutionName === 'string' ? rootData.institutionName.trim() : '';
          const needsInstNameFix =
            rawInstName.length < 2 || rawInstName === LEGACY_SCHOOL_NAME;
          const hasValidOwner = rootData.ownerId === uid;
          const rawMiee =
            rootData.mieeConfig &&
            typeof rootData.mieeConfig === 'object' &&
            !Array.isArray(rootData.mieeConfig)
              ? (rootData.mieeConfig as Record<string, unknown>)
              : null;
          const needsMieeBackfill = !rawMiee;
          const requiredMieeKeys = [
            'documentTitle',
            'actaNumber',
            'approvalDate',
            'validityPeriod',
            'version',
            'effectiveDate',
            'levelsSummary',
            'status',
            'projectIncludedInSummative',
            'formativeMaxPerTrimester',
            'formativeMaxPerYear',
            'formativeEvidenceCountMid',
            'formativeEvidenceCountLow',
            'summativeDirectMin',
            'summativeDirectMax',
            'summativeDirectCap',
            'summativeDirectMaxPerSubject',
            'summativeDirectMaxOverall',
            'summativeDirectRequestBusinessDays',
            'summativeReinfMin',
            'summativeReinfMax',
            'summativeReinfCap',
            'summativeReinfFormula',
            'summativeReinfMaxPerSubject',
            'summativeReinfMaxOverall',
            'summativeReinfRequestBusinessDays',
            'summativeReinfApplyDays',
            'preserveOriginalIfLower',
            'excludeSupletorio',
            'exactSevenAction',
            'alertMissingConsecutive',
            'alertMissingAccumulated',
            'alertQualitativeRange',
            'changeLog',
          ];
          const allowedMieeKeys = new Set([
            ...requiredMieeKeys,
            'approvedBy',
            'approvedAt',
            'updatedBy',
            'updatedAt',
          ]);
          const hasValidMieeConfig =
            !rawMiee ||
            (requiredMieeKeys.every((k) => k in rawMiee) &&
              Object.keys(rawMiee).every((k) => allowedMieeKeys.has(k)) &&
              (rawMiee.status === 'borrador' || rawMiee.status === 'aprobado') &&
              (rawMiee.summativeReinfFormula === 'promedio_2' ||
                rawMiee.summativeReinfFormula === 'promedio_3_miee_644') &&
              rawMiee.exactSevenAction === 'revision_institucional' &&
              Array.isArray(rawMiee.changeLog) &&
              rawMiee.changeLog.length <= 15 &&
              (rawMiee.changeLog.length === 0 ||
                (Boolean(rawMiee.changeLog[0]) &&
                  typeof rawMiee.changeLog[0] === 'object' &&
                  !Array.isArray(rawMiee.changeLog[0]))));

          const needsFullRewrite =
            hasUnknownRootKeys ||
            !hasValidCreatedAt ||
            !hasValidEvalModel ||
            !hasValidPeriods ||
            !hasValidActivePeriod ||
            !hasValidAcademicYear ||
            !hasValidOwner ||
            !hasValidMieeConfig ||
            (needsInstNameFix && Boolean(rawMiee));

          if (needsFullRewrite) {
            const fallbackModel = LAW_PRESETS.loei_trimestral_70_30;
            const safePeriods = hasValidPeriods
              ? rawPeriods.slice(0, 6)
              : INITIAL_SCHOOL_STATE.periods.slice(0, 6);
            const firstPeriodId =
              safePeriods[0] && typeof safePeriods[0] === 'object'
                ? String((safePeriods[0] as Record<string, unknown>).id ?? '')
                : '';
            const safePeriodId = hasValidActivePeriod
              ? rawActivePeriodId
              : normalizeSlotIdPart(firstPeriodId) || 'per-t1';
            const canonicalMiee = serializeMieeConfig(
              rawMiee
                ? {
                    ...DEFAULT_ANDES_MIEE_CONFIG,
                    ...(rawMiee as Partial<MieeConfig>),
                  }
                : DEFAULT_ANDES_MIEE_CONFIG
            );

            await setDoc(rootRef, {
              institutionName: needsInstNameFix
                ? DEFAULT_SCHOOL_NAME
                : cleanMinStr(rawInstName, 160, DEFAULT_SCHOOL_NAME),
              academicYear: hasValidAcademicYear ? rawAcademicYear : '2026 - 2027',
              activePeriodId: safePeriodId,
              evaluationModel: {
                presetId: cleanStr(
                  typeof rawEval.presetId === 'string' ? rawEval.presetId : undefined,
                  40,
                  fallbackModel.presetId
                ),
                lawReferenceName: cleanStr(
                  typeof rawEval.lawReferenceName === 'string'
                    ? rawEval.lawReferenceName
                    : undefined,
                  160,
                  fallbackModel.lawReferenceName
                ),
                regimeLabel: cleanStr(
                  typeof rawEval.regimeLabel === 'string' ? rawEval.regimeLabel : undefined,
                  160,
                  fallbackModel.regimeLabel
                ),
                scaleMax:
                  isFiniteNum(rawEval.scaleMax) &&
                  rawEval.scaleMax > 0 &&
                  rawEval.scaleMax <= 100
                    ? rawEval.scaleMax
                    : fallbackModel.scaleMax,
                passingScore:
                  isFiniteNum(rawEval.passingScore) &&
                  rawEval.passingScore >= 0 &&
                  rawEval.passingScore <= 100
                    ? rawEval.passingScore
                    : fallbackModel.passingScore,
                mieeReinforcementMode:
                  rawEval.mieeReinforcementMode === 'promedio_insumo_tope_7'
                    ? 'promedio_insumo_tope_7'
                    : 'insumo_adicional',
                weights: {
                  tarea: isFiniteNum(rawWeights.tarea) ? rawWeights.tarea : 25,
                  leccion: isFiniteNum(rawWeights.leccion) ? rawWeights.leccion : 25,
                  taller: isFiniteNum(rawWeights.taller) ? rawWeights.taller : 10,
                  proyecto: isFiniteNum(rawWeights.proyecto) ? rawWeights.proyecto : 10,
                  interdisciplinar: isFiniteNum(rawWeights.interdisciplinar)
                    ? rawWeights.interdisciplinar
                    : 10,
                  examen: isFiniteNum(rawWeights.examen) ? rawWeights.examen : 20,
                },
              },
              mieeConfig: canonicalMiee,
              periods: safePeriods,
              ownerId: uid,
              createdAt: hasValidCreatedAt ? rootData.createdAt : serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            const patch: Record<string, unknown> = {};
            if (needsInstNameFix) {
              patch.institutionName = DEFAULT_SCHOOL_NAME;
            }
            if (needsMieeBackfill) {
              patch.mieeConfig = serializeMieeConfig(DEFAULT_ANDES_MIEE_CONFIG);
            }
            if (Object.keys(patch).length > 0) {
              await updateDoc(rootRef, {
                ...patch,
                updatedAt: serverTimestamp(),
              });
            }
          }
        }
      } catch (err) {
        console.warn('School root migration failed:', {
          uid,
          error: err instanceof Error ? err.message : String(err),
        });
        console.error(
          'Firestore migration error: ',
          JSON.stringify({
            operationType: OperationType.UPDATE,
            path: `schools/${uid}`,
            error: err instanceof Error ? err.message : String(err),
          })
        );
      }

      const secSeed = INITIAL_SCHOOL_STATE.teachers.find((t) => t.id === 'tch-sec');
      if (secSeed) {
        const secPath = `schools/${uid}/teachers/${secSeed.id}`;
        try {
          const secRef = doc(db, 'schools', uid, 'teachers', secSeed.id);
          const secSnap = await getDoc(secRef);
          if (!secSnap.exists()) {
            await setDoc(secRef, {
              cedula: cleanStr(secSeed.cedula, 10),
              fullName: cleanMinStr(secSeed.fullName, 120, 'Secretaria General'),
              title: cleanMinStr(secSeed.title, 120, 'Secretaria General'),
              specialty: cleanMinStr(
                secSeed.specialty,
                160,
                'Gestión Documental, Archivo y Matriz Institucional'
              ),
              roles: secSeed.roles,
              ownerId: uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, secPath);
        }
      }
    })();
  }, [authReady, firebaseUser, cloudHasData]);

  // Cross-tab BroadcastChannel sync for instant local updates too
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      channel.onmessage = (event) => {
        if (event.data?.type === 'STATE_SYNC' && event.data.payload) {
          setState(event.data.payload as SchoolState);
          setLastSyncAt(new Date().toISOString());
        }
      };
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          setState(JSON.parse(e.newValue) as SchoolState);
          setLastSyncAt(new Date().toISOString());
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener('storage', onStorage);
    return () => {
      channel?.close();
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const syncInitialDataToFirestore = useCallback(async () => {
    if (!firebaseUser || !firebaseUser.emailVerified || isMemberViewRef.current) return;
    const uid = activeSchoolIdRef.current ?? firebaseUser.uid;
    const current = stateRef.current;
    setCloudSyncing(true);

    try {
      await ensureSchoolRootDoc(uid, current);

      // Write collections in clean 350-op batches
      type Op = { path: [string, string, string, string]; data: Record<string, unknown> };
      const ops: Op[] = [];

      for (const t of current.teachers) {
        const cleanCedula = (t.cedula ?? '').replace(/\D/g, '').slice(0, 10);
        if (cleanCedula.length !== 10) continue;
        ops.push({
          path: ['schools', uid, 'teachers', normalizeSlotIdPart(t.id)],
          data: {
            cedula: cleanCedula,
            fullName: cleanMinStr(t.fullName, 120, 'Docente Institucional'),
            title: cleanMinStr(t.title, 120, 'Docente de Planta'),
            specialty: cleanMinStr(t.specialty, 160, 'Educación General'),
            roles: Array.isArray(t.roles) && t.roles.length > 0 ? t.roles.slice(0, 7) : ['docente'],
            ...(t.tutorCourseId ? { tutorCourseId: normalizeSlotIdPart(t.tutorCourseId) } : {}),
            ...(t.avatarUrl ? { avatarUrl: cleanStr(t.avatarUrl, 300) } : {}),
            ownerId: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      for (const c of current.courses) {
        ops.push({
          path: ['schools', uid, 'courses', c.id],
          data: {
            order: c.order,
            name: cleanStr(c.name, 80),
            shortName: cleanStr(c.shortName, 40),
            level: cleanStr(c.level, 80),
            stage: c.stage,
            parallel: cleanStr(c.parallel, 10),
            tutorName: cleanStr(c.tutorName, 120),
            classroom: cleanStr(c.classroom, 80),
            ownerId: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      for (const s of current.subjects) {
        ops.push({
          path: ['schools', uid, 'subjects', s.id],
          data: {
            courseId: s.courseId,
            name: cleanStr(s.name, 100),
            shortCode: cleanStr(s.shortCode, 10),
            teacherId: s.teacherId,
            teacherName: cleanStr(s.teacherName, 120),
            weeklyHours: s.weeklyHours,
            accentColor: cleanStr(s.accentColor, 24, '#1d4ed8'),
            illustrationType: s.illustrationType,
            ownerId: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      for (const st of current.students) {
        const cleanStuCedula = (st.cedula ?? '').replace(/\D/g, '').slice(0, 10);
        ops.push({
          path: ['schools', uid, 'students', st.id],
          data: {
            code: cleanStr(st.code, 40),
            ...(cleanStuCedula.length === 10 ? { cedula: cleanStuCedula } : {}),
            fullName: cleanStr(st.fullName, 120),
            courseId: st.courseId,
            guardianName: cleanStr(st.guardianName, 120),
            guardianRelation: cleanStr(st.guardianRelation, 40),
            guardianPhone: cleanStr(st.guardianPhone, 30),
            guardianEmail: cleanStr(st.guardianEmail, 120),
            ...(st.avatarUrl ? { avatarUrl: cleanStr(st.avatarUrl, 300) } : {}),
            ownerId: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      for (const act of current.activities) {
        ops.push({
          path: ['schools', uid, 'activities', act.id],
          data: {
            courseId: act.courseId,
            subjectId: act.subjectId,
            periodId: act.periodId,
            title: cleanStr(act.title, 180),
            description: cleanStr(act.description, 800),
            type: act.type,
            dueDate: cleanStr(act.dueDate, 10),
            maxScore: act.maxScore,
            published: act.published,
            ownerId: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      for (const g of current.grades) {
        const gradeId = `${g.studentId}_${g.activityId}`;
        ops.push({
          path: ['schools', uid, 'grades', gradeId],
          data: {
            studentId: g.studentId,
            activityId: g.activityId,
            score: g.score,
            ...(g.observation ? { observation: cleanStr(g.observation, 300) } : {}),
            ...(g.submittedByStudent !== undefined
              ? { submittedByStudent: g.submittedByStudent }
              : {}),
            ...(g.submissionEvidenceTxt
              ? { submissionEvidenceTxt: g.submissionEvidenceTxt.slice(0, 450000) }
              : {}),
            ...(g.improvement ? { improvement: serializeImprovement(g.improvement) } : {}),
            ownerId: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      for (const att of current.attendance) {
        ops.push({
          path: ['schools', uid, 'attendance', att.id],
          data: {
            courseId: att.courseId,
            studentId: att.studentId,
            date: cleanStr(att.date, 10),
            status: att.status,
            ...(att.note ? { note: cleanStr(att.note, 300) } : {}),
            ...(att.justificationRequest
              ? { justificationRequest: cleanStr(att.justificationRequest, 400) }
              : {}),
            ...(att.justificationStatus
              ? { justificationStatus: att.justificationStatus }
              : {}),
            ownerId: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      for (const sl of current.schedule) {
        const safeSlotId = `slot-${normalizeSlotIdPart(sl.courseId)}-${normalizeSlotIdPart(sl.day)}-${sl.blockIndex}`;
        ops.push({
          path: ['schools', uid, 'scheduleSlots', safeSlotId],
          data: {
            courseId: sl.courseId,
            day: sl.day,
            blockIndex: sl.blockIndex,
            subjectId: sl.subjectId,
            teacherName: cleanStr(sl.teacherName, 120),
            room: cleanStr(sl.room, 80),
            ownerId: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      for (const alert of current.earlyAlerts ?? []) {
        const safeAlertId = normalizeSlotIdPart(alert.id);
        ops.push({
          path: ['schools', uid, 'earlyAlerts', safeAlertId],
          data: {
            ...serializeEarlyAlert(alert),
            ownerId: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      // Check existing IDs per subcollection so updates NEVER overwrite immutable ownerId/createdAt
      const subNames = Array.from(new Set(ops.map((item) => item.path[2])));
      const existingBySub = new Map<string, Set<string>>();
      await Promise.all(
        subNames.map(async (subName) => {
          const snap = await getDocs(
            query(
              collection(db, 'schools', uid, subName),
              where('ownerId', '==', uid),
              limit(subName === 'scheduleSlots' ? 1000 : 500)
            )
          );
          existingBySub.set(subName, new Set(snap.docs.map((d) => d.id)));
        })
      );

      for (let i = 0; i < ops.length; i += 350) {
        const batch = writeBatch(db);
        const chunk = ops.slice(i, i + 350);
        for (const item of chunk) {
          const subName = item.path[2];
          const docId = item.path[3];
          const docRef = doc(db, ...item.path);
          if (existingBySub.get(subName)?.has(docId)) {
            const updatePayload: Record<string, unknown> = { ...item.data };
            delete updatePayload.ownerId;
            delete updatePayload.createdAt;
            updatePayload.updatedAt = serverTimestamp();
            batch.update(docRef, updatePayload);
          } else {
            batch.set(docRef, item.data);
          }
        }
        await batch.commit();
      }
      setCloudHasData(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `schools/${uid}`);
    } finally {
      setCloudSyncing(false);
    }
  }, [firebaseUser, ensureSchoolRootDoc]);

  const refreshTeachersFromCloud = useCallback(async () => {
    if (memberRoleRef.current === 'estudiante') {
      return { cloudCount: 0, localCount: 0, totalCount: 0, pushedCount: 0 };
    }
    let activeUser = firebaseUser;
    if (!isTrustedCloudUser(activeUser)) {
      activeUser = await signInWithGooglePopup();
    }
    const uid = activeSchoolIdRef.current ?? activeUser!.uid;
    setCloudSyncing(true);
    try {
      const [teachersSnap, subjectsSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'schools', uid, 'teachers'),
            where('ownerId', '==', uid),
            limit(200)
          )
        ),
        getDocs(
          query(
            collection(db, 'schools', uid, 'subjects'),
            where('ownerId', '==', uid),
            limit(350)
          )
        ),
      ]);

      const cloudTeachers = teachersSnap.docs.map((d) => {
        const data = d.data() as TeacherProfile;
        const cleanCedula = (data.cedula ?? '').trim();
        return {
          ...data,
          id: d.id,
          cedula: cleanCedula,
          password: (data.password || cleanCedula).trim(),
        };
      });

      const cloudSubjects = subjectsSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Subject, 'id'>),
      })) as Subject[];

      const current = stateRef.current;
      const cloudTeacherIds = new Set(cloudTeachers.map((t) => t.id));
      const cloudCedulas = new Set(
        cloudTeachers.map((t) => t.cedula).filter((c) => c.length > 0)
      );
      const localOnlyTeachers = current.teachers.filter((t) => {
        const cleanCedula = (t.cedula ?? '').trim();
        return (
          !cloudTeacherIds.has(t.id) &&
          (!cleanCedula || !cloudCedulas.has(cleanCedula))
        );
      });

      const { teachers: mergedTeachers } = mergeMandatoryTeachers([
        ...cloudTeachers,
        ...localOnlyTeachers,
      ]);

      const cloudSubjectIds = new Set(cloudSubjects.map((s) => s.id));
      const localOnlySubjects = current.subjects.filter(
        (s) => !cloudSubjectIds.has(s.id) && !deletedSubjectIdsRef.current.has(s.id)
      );
      const mergedSubjects = [...cloudSubjects, ...localOnlySubjects];

      // Push any local-only teachers/subjects/scheduleSlots back up so nothing stays orphaned locally
      const VALID_ROLES = new Set(['docente', 'coordinador', 'secretaria', 'tutor', 'rector', 'inspector', 'dece']);
      const VALID_ILLUSTRATIONS = new Set(['computacion', 'robotica', 'matematica', 'lengua', 'ciencias', 'general']);
      const VALID_DAYS = new Set(['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes']);
      const isSafeFirestoreId = (v: unknown): v is string =>
        typeof v === 'string' && v.length >= 1 && v.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(v);

      let pushedCount = 0;
      const toPushTeachers = mergedTeachers.filter(
        (t) => !cloudTeacherIds.has(t.id) && !cloudCedulas.has((t.cedula ?? '').trim())
      );

      let localOnlySlots: ScheduleSlot[] = [];
      try {
        const slotsSnap = await getDocs(
          query(
            collection(db, 'schools', uid, 'scheduleSlots'),
            where('ownerId', '==', uid),
            limit(1000)
          )
        );
        const cloudSlotIds = new Set(slotsSnap.docs.map((d) => d.id));
        localOnlySlots = current.schedule.filter((sl) => {
          const safeSlotId = `slot-${normalizeSlotIdPart(sl.courseId)}-${normalizeSlotIdPart(sl.day)}-${sl.blockIndex}`;
          return !cloudSlotIds.has(safeSlotId) && !deletedSlotIdsRef.current.has(safeSlotId);
        });
      } catch {
        localOnlySlots = [];
      }

      const pushTeachers = isMemberViewRef.current ? [] : toPushTeachers;
      const pushSubjects = isMemberViewRef.current ? [] : localOnlySubjects;
      if (pushTeachers.length > 0 || pushSubjects.length > 0 || localOnlySlots.length > 0) {
        await ensureSchoolRootDoc(uid, {
          ...current,
          teachers: mergedTeachers,
          subjects: mergedSubjects,
        });
        const ops: Array<{ ref: ReturnType<typeof doc>; data: Record<string, unknown> }> = [];
        for (const t of pushTeachers) {
          const cleanCedula = (t.cedula ?? '').replace(/\D/g, '').slice(0, 10);
          if (cleanCedula.length !== 10) continue;
          const docId = normalizeSlotIdPart(t.id);
          if (!isSafeFirestoreId(docId) || cloudTeacherIds.has(docId)) continue;
          const safeRoles = Array.isArray(t.roles)
            ? t.roles.filter((r) => VALID_ROLES.has(r)).slice(0, 7)
            : [];
          const safeTutorCourseId = t.tutorCourseId ? normalizeSlotIdPart(t.tutorCourseId) : '';
          const safeAvatarUrl = typeof t.avatarUrl === 'string' && t.avatarUrl.trim().length > 0
            ? t.avatarUrl.trim().slice(0, 300)
            : '';
          ops.push({
            ref: doc(db, 'schools', uid, 'teachers', docId),
            data: {
              cedula: cleanCedula,
              fullName: cleanMinStr(t.fullName, 120, 'Docente Institucional'),
              title: cleanMinStr(t.title, 120, 'Docente de Planta'),
              specialty: cleanMinStr(t.specialty, 160, 'Educación General'),
              roles: safeRoles.length > 0 ? safeRoles : ['docente'],
              ...(isSafeFirestoreId(safeTutorCourseId) ? { tutorCourseId: safeTutorCourseId } : {}),
              ...(safeAvatarUrl ? { avatarUrl: safeAvatarUrl } : {}),
              ownerId: uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
          });
        }
        for (const s of pushSubjects) {
          const docId = normalizeSlotIdPart(s.id);
          const safeCourseId = normalizeSlotIdPart(s.courseId);
          const safeTeacherId = normalizeSlotIdPart(s.teacherId);
          if (!isSafeFirestoreId(docId) || !isSafeFirestoreId(safeCourseId) || !isSafeFirestoreId(safeTeacherId) || cloudSubjectIds.has(docId)) {
            continue;
          }
          const safeShortCode = cleanStr(s.shortCode, 10, 'MAT') || 'MAT';
          const safeAccent = cleanMinStr(s.accentColor, 24, '#1d4ed8');
          const safeIll = VALID_ILLUSTRATIONS.has(s.illustrationType) ? s.illustrationType : 'general';
          ops.push({
            ref: doc(db, 'schools', uid, 'subjects', docId),
            data: {
              courseId: safeCourseId,
              name: cleanMinStr(s.name, 100, 'Asignatura'),
              shortCode: safeShortCode,
              teacherId: safeTeacherId,
              teacherName: cleanMinStr(s.teacherName, 120, 'Docente'),
              weeklyHours: Math.max(1, Math.min(20, Number(s.weeklyHours) || 2)),
              accentColor: safeAccent.length >= 4 ? safeAccent : '#1d4ed8',
              illustrationType: safeIll,
              ownerId: uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
          });
        }
        for (const sl of localOnlySlots) {
          const safeCourseId = normalizeSlotIdPart(sl.courseId);
          const safeSubjectId = normalizeSlotIdPart(sl.subjectId);
          const safeBlock = Math.max(0, Math.min(12, Math.floor(Number(sl.blockIndex) || 0)));
          if (!isSafeFirestoreId(safeCourseId) || !isSafeFirestoreId(safeSubjectId) || !VALID_DAYS.has(sl.day)) {
            continue;
          }
          const safeSlotId = `slot-${safeCourseId}-${normalizeSlotIdPart(sl.day)}-${safeBlock}`;
          ops.push({
            ref: doc(db, 'schools', uid, 'scheduleSlots', safeSlotId),
            data: {
              courseId: safeCourseId,
              day: sl.day,
              blockIndex: safeBlock,
              subjectId: safeSubjectId,
              teacherName: cleanMinStr(sl.teacherName, 120, 'Docente'),
              room: cleanMinStr(sl.room, 80, 'Aula'),
              ownerId: uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
          });
        }
        for (let i = 0; i < ops.length; i += 350) {
          const chunk = ops.slice(i, i + 350);
          try {
            const batch = writeBatch(db);
            for (const op of chunk) {
              batch.set(op.ref, op.data);
            }
            await batch.commit();
            pushedCount += chunk.length;
          } catch {
            // Fallback per-doc so a single rejected record never blocks the rest
            for (const op of chunk) {
              try {
                await setDoc(op.ref, op.data);
                pushedCount += 1;
              } catch (singleErr) {
                console.warn('Registro omitido al subir a Firestore:', op.ref.path, singleErr);
              }
            }
          }
        }
      }

      // Also pull ALL remaining school collections so Horarios, Cursos, Alumnos, Notas, Asistencia y RAT stay in sync on every click
      let mergedCourses = current.courses;
      let mergedStudents = current.students;
      let mergedSchedule = current.schedule;
      let mergedActivities = current.activities;
      let mergedGrades = current.grades;
      let mergedAttendance = current.attendance;
      let mergedAlerts = current.earlyAlerts ?? [];

      try {
        const [
          coursesSnap,
          studentsSnap,
          slotsSnapFull,
          activitiesSnap,
          gradesSnap,
          attendanceSnap,
          alertsSnap,
        ] = await Promise.all([
          getDocs(query(collection(db, 'schools', uid, 'courses'), where('ownerId', '==', uid), limit(100))),
          getDocs(query(collection(db, 'schools', uid, 'students'), where('ownerId', '==', uid), limit(500))),
          getDocs(query(collection(db, 'schools', uid, 'scheduleSlots'), where('ownerId', '==', uid), limit(1000))),
          getDocs(query(collection(db, 'schools', uid, 'activities'), where('ownerId', '==', uid), limit(500))),
          getDocs(query(collection(db, 'schools', uid, 'grades'), where('ownerId', '==', uid), limit(2000))),
          getDocs(query(collection(db, 'schools', uid, 'attendance'), where('ownerId', '==', uid), limit(1000))),
          getDocs(query(collection(db, 'schools', uid, 'earlyAlerts'), where('ownerId', '==', uid), limit(200))),
        ]);

        const mergeKeepLocal = <T,>(cloudList: T[], localList: T[], getKey: (x: T) => string, deleted?: Set<string>): T[] => {
          const map = new Map<string, T>();
          for (const item of cloudList) {
            const k = getKey(item);
            if (deleted?.has(k)) continue;
            map.set(k, item);
          }
          for (const item of localList) {
            const k = getKey(item);
            if (deleted?.has(k)) continue;
            if (!map.has(k)) map.set(k, item);
          }
          return Array.from(map.values());
        };

        if (!coursesSnap.empty) {
          const cloudCourses = coursesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Course, 'id'>) })) as Course[];
          mergedCourses = mergeKeepLocal(cloudCourses, current.courses, (c) => c.id).sort((a, b) => a.order - b.order);
        }
        if (!studentsSnap.empty) {
          const cloudStudents = studentsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Student, 'id'>) })) as Student[];
          mergedStudents = mergeKeepLocal(cloudStudents, current.students, (s) => s.id);
        }
        if (!slotsSnapFull.empty) {
          const cloudSlots = slotsSnapFull.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ScheduleSlot, 'id'>) })) as ScheduleSlot[];
          mergedSchedule = mergeKeepLocal(cloudSlots, current.schedule, (s) => s.id, deletedSlotIdsRef.current);
        }
        if (!activitiesSnap.empty) {
          const cloudActivities = activitiesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Activity, 'id'>) })) as Activity[];
          mergedActivities = mergeKeepLocal(cloudActivities, current.activities, (a) => a.id);
        }
        if (!gradesSnap.empty) {
          const cloudGrades = gradesSnap.docs.map((d) => d.data() as GradeEntry);
          mergedGrades = mergeKeepLocal(cloudGrades, current.grades, (g) => `${g.studentId}_${g.activityId}`);
        }
        if (!attendanceSnap.empty) {
          const cloudAttendance = attendanceSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) })) as AttendanceRecord[];
          mergedAttendance = mergeKeepLocal(cloudAttendance, current.attendance, (a) => a.id);
        }
        if (!alertsSnap.empty) {
          const cloudAlerts = alertsSnap.docs.map((d) => {
            const raw = d.data() as Record<string, unknown>;
            const rawUpdated = raw.updatedAt;
            let updatedAt = new Date().toISOString().slice(0, 10);
            if (rawUpdated && typeof rawUpdated === 'object' && 'toDate' in rawUpdated && typeof (rawUpdated as { toDate?: unknown }).toDate === 'function') {
              updatedAt = (rawUpdated as { toDate: () => Date }).toDate().toISOString().slice(0, 10);
            } else if (typeof rawUpdated === 'string') {
              updatedAt = rawUpdated;
            }
            return { ...raw, id: d.id, updatedAt } as EarlyAlertCase;
          });
          mergedAlerts = mergeKeepLocal(cloudAlerts, current.earlyAlerts ?? [], (a) => a.id);
        }
      } catch (pullErr) {
        console.warn('Sincronización complementaria parcial:', pullErr);
      }

      commitLocal((prev) => ({
        ...prev,
        teachers: mergedTeachers,
        subjects: mergedSubjects,
        courses: mergedCourses,
        students: mergedStudents,
        schedule: mergedSchedule,
        activities: mergedActivities,
        grades: mergedGrades,
        attendance: mergedAttendance,
        earlyAlerts: mergedAlerts,
      }));
      if (cloudTeachers.length > 0 || pushedCount > 0) {
        setCloudHasData(true);
      }

      return {
        cloudCount: cloudTeachers.length,
        localCount: localOnlyTeachers.length,
        totalCount: mergedTeachers.length,
        pushedCount,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `schools/${uid}/teachers`);
    } finally {
      setCloudSyncing(false);
    }
  }, [firebaseUser, commitLocal, ensureSchoolRootDoc]);

  // Real-time Firestore sync for Cronograma Institucional & Avisos de Secretaría
  useEffect(() => {
    if (!authReady || !membershipReady || !isTrustedCloudUser(firebaseUser) || !activeSchoolId) return;
    const uid = activeSchoolId;
    const MODULES: Array<{ id: 'cronograma' | 'avisos'; storageKey: string; channelName: string }> = [
      { id: 'cronograma', storageKey: 'khipuescolar_cronograma_v1', channelName: 'khipuescolar_cronograma_sync_v1' },
      { id: 'avisos', storageKey: 'khipuescolar_avisos_secretaria_v1', channelName: 'khipuescolar_avisos_secretaria_sync_v1' },
    ];
    const unsubs: Array<() => void> = [];
    const channels: BroadcastChannel[] = [];
    const suppressPush = new Set<string>();

    const pushModule = async (id: 'cronograma' | 'avisos', storageKey: string) => {
      if (suppressPush.has(id)) return;
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (!raw || raw.length < 2 || raw.length > 250000) return;
        const ref = doc(db, 'schools', uid, 'institutionalData', id);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, { kind: id, payload: raw, updatedAt: serverTimestamp() });
        } else {
          await setDoc(ref, {
            kind: id,
            payload: raw,
            ownerId: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        console.warn(`Sincronización pendiente (${id}):`, err);
      }
    };

    for (const mod of MODULES) {
      const ref = doc(db, 'schools', uid, 'institutionalData', mod.id);
      unsubs.push(
        onSnapshot(
          ref,
          (snap) => {
            if (snap.exists()) {
              const payload = (snap.data() as { payload?: string }).payload;
              if (typeof payload === 'string' && payload.length >= 2) {
                try {
                  const localRaw = window.localStorage.getItem(mod.storageKey);
                  if (localRaw !== payload) {
                    suppressPush.add(mod.id);
                    window.localStorage.setItem(mod.storageKey, payload);
                    if (typeof BroadcastChannel !== 'undefined') {
                      const ch = new BroadcastChannel(mod.channelName);
                      try {
                        const parsed = JSON.parse(payload);
                        if (mod.id === 'cronograma' && Array.isArray(parsed)) {
                          ch.postMessage({ type: 'UPDATED', events: parsed });
                        } else if (mod.id === 'avisos' && Array.isArray(parsed)) {
                          ch.postMessage({ type: 'NOTICES_UPDATED', notices: parsed });
                        }
                      } catch {
                        // ignore parse error
                      }
                      ch.close();
                    }
                    try {
                      window.dispatchEvent(new StorageEvent('storage', { key: mod.storageKey, newValue: payload }));
                    } catch {
                      // ignore restricted StorageEvent constructor
                    }
                    window.setTimeout(() => suppressPush.delete(mod.id), 300);
                  }
                } catch {
                  suppressPush.delete(mod.id);
                }
              }
            } else if (!isMemberViewRef.current) {
              void pushModule(mod.id, mod.storageKey);
            }
          },
          () => {
            // silent when offline
          }
        )
      );

      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel(mod.channelName);
        ch.onmessage = () => {
          void pushModule(mod.id, mod.storageKey);
        };
        channels.push(ch);
      }
    }

    const handleLocalInstitutionalSave = (ev: Event) => {
      const storageKey = (ev as CustomEvent<{ storageKey?: string }>).detail?.storageKey;
      const mod = MODULES.find((m) => m.storageKey === storageKey);
      if (mod) {
        void pushModule(mod.id, mod.storageKey);
      }
    };
    window.addEventListener('khipu_institutional_local_save', handleLocalInstitutionalSave);

    return () => {
      unsubs.forEach((u) => u());
      channels.forEach((c) => c.close());
      window.removeEventListener('khipu_institutional_local_save', handleLocalInstitutionalSave);
    };
  }, [authReady, membershipReady, firebaseUser, activeSchoolId]);

  // One-time automatic backfill: when signed in on a browser that already has local-only records
  // (e.g. teachers/subjects/schedule saved before cloud sync), push ONLY missing records to Firestore.
  const autoBackfillRanRef = useRef<string | null>(null);
  useEffect(() => {
    if (!authReady || !membershipReady || !firebaseUser?.emailVerified || isSchoolMemberView) return;
    const uid = activeSchoolId ?? firebaseUser.uid;
    if (autoBackfillRanRef.current === uid) return;
    autoBackfillRanRef.current = uid;

    (async () => {
      try {
        const current = stateRef.current;
        const [teachersSnap, subjectsSnap, slotsSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, 'schools', uid, 'teachers'),
              where('ownerId', '==', uid),
              limit(200)
            )
          ),
          getDocs(
            query(
              collection(db, 'schools', uid, 'subjects'),
              where('ownerId', '==', uid),
              limit(350)
            )
          ),
          getDocs(
            query(
              collection(db, 'schools', uid, 'scheduleSlots'),
              where('ownerId', '==', uid),
              limit(1000)
            )
          ),
        ]);

        const cloudTeacherIds = new Set(teachersSnap.docs.map((d) => d.id));
        const cloudCedulas = new Set(
          teachersSnap.docs
            .map((d) => String((d.data() as { cedula?: string }).cedula ?? '').trim())
            .filter((c) => c.length > 0)
        );
        const cloudSubjectIds = new Set(subjectsSnap.docs.map((d) => d.id));
        const cloudSlotIds = new Set(slotsSnap.docs.map((d) => d.id));

        const missingTeachers = current.teachers.filter((t) => {
          const cleanCedula = (t.cedula ?? '').replace(/\D/g, '').slice(0, 10);
          return (
            cleanCedula.length === 10 &&
            !cloudTeacherIds.has(normalizeSlotIdPart(t.id)) &&
            !cloudCedulas.has(cleanCedula)
          );
        });
        const missingSubjects = current.subjects.filter((s) => {
          const docId = normalizeSlotIdPart(s.id);
          return !cloudSubjectIds.has(docId) && !deletedSubjectIdsRef.current.has(s.id);
        });
        const missingSlots = current.schedule.filter((sl) => {
          const safeSlotId = `slot-${normalizeSlotIdPart(sl.courseId)}-${normalizeSlotIdPart(sl.day)}-${sl.blockIndex}`;
          return !cloudSlotIds.has(safeSlotId) && !deletedSlotIdsRef.current.has(safeSlotId);
        });

        // Only auto-backfill when this browser actually holds teachers/subjects/slots missing in Firestore
        // and avoid pushing default seed teachers when Firestore already has them by cedula.
        if (missingTeachers.length === 0 && missingSubjects.length === 0 && missingSlots.length === 0) {
          return;
        }

        // Wait until school doc exists or ensure it cleanly
        await ensureSchoolRootDoc(uid, current);

        const VALID_ROLES = new Set(['docente', 'coordinador', 'secretaria', 'tutor', 'rector', 'inspector', 'dece']);
        const VALID_ILLUSTRATIONS = new Set(['computacion', 'robotica', 'matematica', 'lengua', 'ciencias', 'general']);
        const VALID_DAYS = new Set(['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes']);
        const isSafeFirestoreId = (v: unknown): v is string =>
          typeof v === 'string' && v.length >= 1 && v.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(v);

        const ops: Array<{ ref: ReturnType<typeof doc>; data: Record<string, unknown> }> = [];
        for (const t of missingTeachers) {
          const cleanCedula = (t.cedula ?? '').replace(/\D/g, '').slice(0, 10);
          const docId = normalizeSlotIdPart(t.id);
          if (cleanCedula.length !== 10 || !isSafeFirestoreId(docId)) continue;
          const safeRoles = Array.isArray(t.roles)
            ? t.roles.filter((r) => VALID_ROLES.has(r)).slice(0, 7)
            : [];
          const safeTutorCourseId = t.tutorCourseId ? normalizeSlotIdPart(t.tutorCourseId) : '';
          const safeAvatarUrl =
            typeof t.avatarUrl === 'string' && t.avatarUrl.trim().length > 0
              ? t.avatarUrl.trim().slice(0, 300)
              : '';
          ops.push({
            ref: doc(db, 'schools', uid, 'teachers', docId),
            data: {
              cedula: cleanCedula,
              fullName: cleanMinStr(t.fullName, 120, 'Docente Institucional'),
              title: cleanMinStr(t.title, 120, 'Docente de Planta'),
              specialty: cleanMinStr(t.specialty, 160, 'Educación General'),
              roles: safeRoles.length > 0 ? safeRoles : ['docente'],
              ...(isSafeFirestoreId(safeTutorCourseId) ? { tutorCourseId: safeTutorCourseId } : {}),
              ...(safeAvatarUrl ? { avatarUrl: safeAvatarUrl } : {}),
              ownerId: uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
          });
        }
        // Only backfill missing subjects automatically when this browser also has custom teachers
        // OR when Firestore has zero subjects. Always backfill missing user-created schedule slots
        // because initial seed data has zero schedule slots.
        const canPushSubjects = missingTeachers.length > 0 || cloudSubjectIds.size === 0;
        const canPushSlots = missingSlots.length > 0;

        if (canPushSubjects) {
          for (const s of missingSubjects) {
            const docId = normalizeSlotIdPart(s.id);
            const safeCourseId = normalizeSlotIdPart(s.courseId);
            const safeTeacherId = normalizeSlotIdPart(s.teacherId);
            if (!isSafeFirestoreId(docId) || !isSafeFirestoreId(safeCourseId) || !isSafeFirestoreId(safeTeacherId)) {
              continue;
            }
            const safeShortCode = cleanStr(s.shortCode, 10, 'MAT') || 'MAT';
            const safeAccent = cleanMinStr(s.accentColor, 24, '#1d4ed8');
            const safeIll = VALID_ILLUSTRATIONS.has(s.illustrationType) ? s.illustrationType : 'general';
            ops.push({
              ref: doc(db, 'schools', uid, 'subjects', docId),
              data: {
                courseId: safeCourseId,
                name: cleanMinStr(s.name, 100, 'Asignatura'),
                shortCode: safeShortCode,
                teacherId: safeTeacherId,
                teacherName: cleanMinStr(s.teacherName, 120, 'Docente'),
                weeklyHours: Math.max(1, Math.min(20, Number(s.weeklyHours) || 2)),
                accentColor: safeAccent.length >= 4 ? safeAccent : '#1d4ed8',
                illustrationType: safeIll,
                ownerId: uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              },
            });
          }
        }
        if (canPushSlots) {
          for (const sl of missingSlots) {
            const safeCourseId = normalizeSlotIdPart(sl.courseId);
            const safeSubjectId = normalizeSlotIdPart(sl.subjectId);
            const safeBlock = Math.max(0, Math.min(12, Math.floor(Number(sl.blockIndex) || 0)));
            if (!isSafeFirestoreId(safeCourseId) || !isSafeFirestoreId(safeSubjectId) || !VALID_DAYS.has(sl.day)) {
              continue;
            }
            const safeSlotId = `slot-${safeCourseId}-${normalizeSlotIdPart(sl.day)}-${safeBlock}`;
            ops.push({
              ref: doc(db, 'schools', uid, 'scheduleSlots', safeSlotId),
              data: {
                courseId: safeCourseId,
                day: sl.day,
                blockIndex: safeBlock,
                subjectId: safeSubjectId,
                teacherName: cleanMinStr(sl.teacherName, 120, 'Docente'),
                room: cleanMinStr(sl.room, 80, 'Aula'),
                ownerId: uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              },
            });
          }
        }

        if (ops.length === 0) return;

        let succeeded = 0;
        for (let i = 0; i < ops.length; i += 350) {
          const chunk = ops.slice(i, i + 350);
          try {
            const batch = writeBatch(db);
            for (const op of chunk) {
              batch.set(op.ref, op.data);
            }
            await batch.commit();
            succeeded += chunk.length;
          } catch {
            for (const op of chunk) {
              try {
                await setDoc(op.ref, op.data);
                succeeded += 1;
              } catch (singleErr) {
                console.warn('Registro omitido en auto-respaldo:', op.ref.path, singleErr);
              }
            }
          }
        }
        if (succeeded > 0) {
          setCloudHasData(true);
        }
      } catch (err) {
        console.warn('Auto-respaldo inicial pendiente:', err);
      }
    })();
  }, [authReady, firebaseUser, ensureSchoolRootDoc]);

  // Helper to write a single doc to Firestore if signed in (safe upsert + persistent offline queue)
  const writeCloudDoc = useCallback(
    async (subName: string, docId: string, data: Record<string, unknown>, isCreate = true) => {
      const safeDocId = normalizeSlotIdPart(docId);
      const localKey = `${subName}:${safeDocId}`;
      pendingLocalWritesRef.current.set(localKey, Date.now());
      if (subName === 'scheduleSlots') {
        deletedSlotIdsRef.current.delete(safeDocId);
      }

      if (!isTrustedCloudUser(firebaseUser)) {
        enqueuePendingOp({
          op: 'upsert',
          subName,
          docId: safeDocId,
          data,
          isCreate,
          ts: Date.now(),
        });
        return;
      }

      const uid = activeSchoolIdRef.current ?? firebaseUser!.uid;
      const path = `schools/${uid}/${subName}/${safeDocId}`;
      try {
        await ensureSchoolRootDoc(uid, stateRef.current);
        const ref = doc(db, 'schools', uid, subName, safeDocId);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, {
            ...data,
            updatedAt: serverTimestamp(),
          });
        } else if (isCreate) {
          await setDoc(ref, {
            ...data,
            ownerId: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        removePendingOp(subName, safeDocId);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (
          (typeof navigator !== 'undefined' && navigator.onLine === false) ||
          msg.includes('offline') ||
          msg.includes('unavailable') ||
          msg.includes('network')
        ) {
          enqueuePendingOp({
            op: 'upsert',
            subName,
            docId: safeDocId,
            data,
            isCreate,
            ts: Date.now(),
          });
          return;
        }
        handleFirestoreError(err, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
      }
    },
    [firebaseUser, ensureSchoolRootDoc, enqueuePendingOp, removePendingOp]
  );

  // Automatically flush queued local changes to Firestore whenever Admin or Member is connected & online
  const flushPendingSyncQueue = useCallback(async () => {
    if (
      flushingQueueRef.current ||
      !isTrustedCloudUser(firebaseUser) ||
      !activeSchoolIdRef.current ||
      pendingSyncOpsRef.current.length === 0
    ) {
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    flushingQueueRef.current = true;
    const uid = activeSchoolIdRef.current ?? firebaseUser!.uid;
    try {
      await ensureSchoolRootDoc(uid, stateRef.current);
      const snapshotOps = [...pendingSyncOpsRef.current];
      for (const op of snapshotOps) {
        try {
          const ref = doc(db, 'schools', uid, op.subName, op.docId);
          if (op.op === 'delete') {
            await deleteDoc(ref);
          } else if (op.data) {
            const snap = await getDoc(ref);
            if (snap.exists()) {
              await updateDoc(ref, {
                ...op.data,
                updatedAt: serverTimestamp(),
              });
            } else if (op.isCreate !== false) {
              await setDoc(ref, {
                ...op.data,
                ownerId: uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          }
          removePendingOp(op.subName, op.docId);
        } catch (err) {
          console.warn('No se pudo sincronizar operación pendiente:', op.subName, op.docId, err);
        }
      }
    } finally {
      flushingQueueRef.current = false;
    }
  }, [firebaseUser, ensureSchoolRootDoc, removePendingOp]);

  useEffect(() => {
    if (!authReady || !membershipReady || !isTrustedCloudUser(firebaseUser) || !activeSchoolId) return;
    flushPendingSyncQueue();
    const onOnline = () => {
      flushPendingSyncQueue();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [authReady, membershipReady, firebaseUser, activeSchoolId, flushPendingSyncQueue]);

  const pushEvent = (
    prev: SchoolState,
    event: Omit<RealtimeEvent, 'id' | 'timestamp'>
  ): { events: RealtimeEvent[]; newEvent: RealtimeEvent } => {
    const entry: RealtimeEvent = {
      ...event,
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
    };
    return {
      events: [entry, ...prev.realtimeEvents].slice(0, 35),
      newEvent: entry,
    };
  };

  const setActivePeriod = useCallback(
    (periodId: string) => {
      commitLocal((prev) => {
        const nextPeriods = prev.periods.map((p) => ({ ...p, isActive: p.id === periodId }));
        if (firebaseUser?.emailVerified && !isMemberViewRef.current) {
          const uid = activeSchoolIdRef.current ?? firebaseUser.uid;
          ensureSchoolRootDoc(uid, prev).then(() =>
            updateDoc(doc(db, 'schools', uid), {
              activePeriodId: periodId,
              periods: nextPeriods,
              updatedAt: serverTimestamp(),
            }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `schools/${uid}`))
          );
        }
        return { ...prev, activePeriodId: periodId, periods: nextPeriods };
      });
    },
    [commitLocal, firebaseUser, ensureSchoolRootDoc]
  );

  const updateEvaluationModel = useCallback(
    (model: EvaluationModel) => {
      const sanitizedModel: EvaluationModel = {
        presetId: model.presetId,
        lawReferenceName: cleanStr(model.lawReferenceName, 160),
        regimeLabel: cleanStr(model.regimeLabel, 160),
        scaleMax: model.scaleMax ?? 10,
        passingScore: model.passingScore ?? 7,
        mieeReinforcementMode: model.mieeReinforcementMode ?? 'insumo_adicional',
        weights: {
          tarea: Number(model.weights.tarea) || 0,
          leccion: Number(model.weights.leccion) || 0,
          taller: Number(model.weights.taller) || 0,
          proyecto: Number(model.weights.proyecto) || 0,
          interdisciplinar: Number(model.weights.interdisciplinar) || 0,
          examen: Number(model.weights.examen) || 0,
        },
      };
      commitLocal((prev) => {
        if (firebaseUser?.emailVerified && !isMemberViewRef.current) {
          const uid = activeSchoolIdRef.current ?? firebaseUser.uid;
          ensureSchoolRootDoc(uid, prev).then(() =>
            updateDoc(doc(db, 'schools', uid), {
              evaluationModel: sanitizedModel,
              updatedAt: serverTimestamp(),
            }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `schools/${uid}`))
          );
        }
        return { ...prev, evaluationModel: sanitizedModel };
      });
    },
    [commitLocal, firebaseUser, ensureSchoolRootDoc]
  );

  const updateMieeConfig = useCallback(
    (miee: MieeConfig) => {
      const sanitized = serializeMieeConfig(miee) as unknown as MieeConfig;
      commitLocal((prev) => {
        if (firebaseUser?.emailVerified && !isMemberViewRef.current) {
          const uid = activeSchoolIdRef.current ?? firebaseUser.uid;
          ensureSchoolRootDoc(uid, prev).then(() =>
            updateDoc(doc(db, 'schools', uid), {
              mieeConfig: serializeMieeConfig(sanitized),
              updatedAt: serverTimestamp(),
            }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `schools/${uid}`))
          );
        }
        return { ...prev, mieeConfig: sanitized };
      });
    },
    [commitLocal, firebaseUser, ensureSchoolRootDoc]
  );

  const applyLawPreset = useCallback(
    (presetId: LawPresetId) => {
      const currentMode =
        stateRef.current.evaluationModel.mieeReinforcementMode ?? 'insumo_adicional';
      updateEvaluationModel({
        ...LAW_PRESETS[presetId],
        mieeReinforcementMode: currentMode,
      });
    },
    [updateEvaluationModel]
  );

  const addCourse = useCallback(
    (course: Omit<Course, 'id' | 'order'>) => {
      const id = `cur-${Date.now()}`;
      commitLocal((prev) => {
        const newCourse: Course = { ...course, id, order: prev.courses.length + 1 };
        writeCloudDoc('courses', id, {
          order: newCourse.order,
          name: cleanStr(newCourse.name, 80),
          shortName: cleanStr(newCourse.shortName, 40),
          level: cleanStr(newCourse.level, 80),
          stage: newCourse.stage,
          parallel: cleanStr(newCourse.parallel, 10),
          tutorName: cleanStr(newCourse.tutorName, 120),
          classroom: cleanStr(newCourse.classroom, 80),
        });
        return { ...prev, courses: [...prev.courses, newCourse] };
      });
    },
    [commitLocal, writeCloudDoc]
  );

  const addSubject = useCallback(
    (subject: Omit<Subject, 'id'>) => {
      const id = `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const safeName = cleanStr(subject.name, 100);
      if (safeName.length < 2) return;
      const safeShortCode = cleanStr(subject.shortCode, 10, safeName.slice(0, 4).toUpperCase()) || 'MAT';
      const safeTeacherName = cleanStr(subject.teacherName, 120, 'Docente');
      const safeHours = Math.max(1, Math.min(20, Math.round(Number(subject.weeklyHours) || 2)));
      commitLocal((prev) => {
        const newSub: Subject = {
          ...subject,
          id,
          name: safeName,
          shortCode: safeShortCode,
          teacherName: safeTeacherName,
          weeklyHours: safeHours,
          accentColor: cleanStr(subject.accentColor, 24, '#1d4ed8'),
        };
        writeCloudDoc('subjects', id, {
          courseId: newSub.courseId,
          name: newSub.name,
          shortCode: newSub.shortCode,
          teacherId: newSub.teacherId,
          teacherName: newSub.teacherName,
          weeklyHours: newSub.weeklyHours,
          accentColor: newSub.accentColor,
          illustrationType: newSub.illustrationType,
        });
        return { ...prev, subjects: [...prev.subjects, newSub] };
      });
    },
    [commitLocal, writeCloudDoc]
  );

  const assignSubjectTeacher = useCallback(
    (subjectId: string, teacherId: string, weeklyHours?: number) => {
      const cloudOps: Array<{
        subName: string;
        docId: string;
        data: Record<string, unknown>;
      }> = [];

      commitLocal((prev) => {
        const teacher = prev.teachers.find((t) => t.id === teacherId);
        const targetSub = prev.subjects.find((s) => s.id === subjectId);
        if (!teacher || !targetSub) return prev;
        const safeHours = Math.max(
          1,
          Math.min(20, Math.round(weeklyHours ?? targetSub.weeklyHours))
        );

        cloudOps.push({
          subName: 'subjects',
          docId: subjectId,
          data: {
            courseId: targetSub.courseId,
            name: cleanStr(targetSub.name, 100),
            shortCode: cleanStr(targetSub.shortCode, 10),
            teacherId: teacher.id,
            teacherName: cleanStr(teacher.fullName, 120),
            weeklyHours: safeHours,
            accentColor: cleanStr(targetSub.accentColor, 24, '#1d4ed8'),
            illustrationType: targetSub.illustrationType,
          },
        });

        const nextSchedule = prev.schedule.map((slot) => {
          if (slot.subjectId !== subjectId) return slot;
          const updatedSlot = { ...slot, teacherName: teacher.fullName };
          cloudOps.push({
            subName: 'scheduleSlots',
            docId: slot.id,
            data: {
              courseId: updatedSlot.courseId,
              day: updatedSlot.day,
              blockIndex: updatedSlot.blockIndex,
              subjectId: updatedSlot.subjectId,
              teacherName: cleanStr(teacher.fullName, 120),
              room: cleanStr(updatedSlot.room, 80),
            },
          });
          return updatedSlot;
        });

        return {
          ...prev,
          subjects: prev.subjects.map((sub) =>
            sub.id === subjectId
              ? {
                  ...sub,
                  teacherId: teacher.id,
                  teacherName: teacher.fullName,
                  weeklyHours: safeHours,
                }
              : sub
          ),
          schedule: nextSchedule,
        };
      });

      for (const op of cloudOps) {
        writeCloudDoc(op.subName, op.docId, op.data, true);
      }
    },
    [commitLocal, writeCloudDoc]
  );

  const saveTeacherWorkload = useCallback(
    (
      teacherId: string,
      assignments: Array<{ subjectId: string; weeklyHours: number }>,
      newSubject?: Omit<Subject, 'id' | 'teacherId' | 'teacherName'>
    ) => {
      const prev = stateRef.current;
      const teacher = prev.teachers.find((t) => t.id === teacherId);
      if (!teacher) return { updatedCount: 0, createdSubjectId: undefined };

      const updatesMap = new Map(
        assignments.map((a) => [
          a.subjectId,
          Math.max(1, Math.min(20, Math.round(a.weeklyHours))),
        ])
      );

      let updatedCount = 0;
      let createdSubjectId: string | undefined;
      const affectedSubjectIds = new Set<string>();
      const cloudOps: Array<{
        subName: string;
        docId: string;
        data: Record<string, unknown>;
      }> = [];

      const nextSubjects = prev.subjects.map((sub) => {
        if (!updatesMap.has(sub.id)) return sub;
        const nextHours = updatesMap.get(sub.id) ?? sub.weeklyHours;
        const changed =
          sub.teacherId !== teacher.id ||
          sub.weeklyHours !== nextHours ||
          sub.teacherName !== teacher.fullName;
        if (!changed) return sub;

        updatedCount += 1;
        affectedSubjectIds.add(sub.id);
        cloudOps.push({
          subName: 'subjects',
          docId: sub.id,
          data: {
            courseId: sub.courseId,
            name: cleanStr(sub.name, 100),
            shortCode: cleanStr(sub.shortCode, 10),
            teacherId: teacher.id,
            teacherName: cleanStr(teacher.fullName, 120),
            weeklyHours: nextHours,
            accentColor: cleanStr(sub.accentColor, 24, '#1d4ed8'),
            illustrationType: sub.illustrationType,
          },
        });
        return {
          ...sub,
          teacherId: teacher.id,
          teacherName: teacher.fullName,
          weeklyHours: nextHours,
        };
      });

      if (newSubject && newSubject.name.trim()) {
        const newId = `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        createdSubjectId = newId;
        const created: Subject = {
          ...newSubject,
          id: newId,
          teacherId: teacher.id,
          teacherName: teacher.fullName,
          weeklyHours: Math.max(1, Math.min(20, Math.round(newSubject.weeklyHours || 2))),
        };
        nextSubjects.push(created);
        updatedCount += 1;
        cloudOps.push({
          subName: 'subjects',
          docId: newId,
          data: {
            courseId: created.courseId,
            name: cleanStr(created.name, 100),
            shortCode: cleanStr(created.shortCode, 10),
            teacherId: created.teacherId,
            teacherName: cleanStr(created.teacherName, 120),
            weeklyHours: created.weeklyHours,
            accentColor: cleanStr(created.accentColor, 24, '#1d4ed8'),
            illustrationType: created.illustrationType,
          },
        });
      }

      const nextSchedule = prev.schedule.map((slot) => {
        if (!affectedSubjectIds.has(slot.subjectId)) return slot;
        const updatedSlot = { ...slot, teacherName: teacher.fullName };
        cloudOps.push({
          subName: 'scheduleSlots',
          docId: slot.id,
          data: {
            courseId: updatedSlot.courseId,
            day: updatedSlot.day,
            blockIndex: updatedSlot.blockIndex,
            subjectId: updatedSlot.subjectId,
            teacherName: cleanStr(teacher.fullName, 120),
            room: cleanStr(updatedSlot.room, 80),
          },
        });
        return updatedSlot;
      });

      commitLocal((curr) => ({
        ...curr,
        subjects: nextSubjects,
        schedule: nextSchedule,
      }));

      for (const op of cloudOps) {
        writeCloudDoc(op.subName, op.docId, op.data, true);
      }

      return { updatedCount, createdSubjectId };
    },
    [commitLocal, writeCloudDoc]
  );

  const removeSubjectAssignment = useCallback(
    (subjectId: string) => {
      const safeSubId = normalizeSlotIdPart(subjectId);
      deletedSubjectIdsRef.current.add(subjectId);
      deletedSubjectIdsRef.current.add(safeSubId);
      const removedSlots = stateRef.current.schedule.filter(
        (slot) => slot.subjectId === subjectId
      );
      for (const slot of removedSlots) {
        deletedSlotIdsRef.current.add(normalizeSlotIdPart(slot.id));
      }

      commitLocal((prev) => ({
        ...prev,
        subjects: prev.subjects.filter((s) => s.id !== subjectId),
        schedule: prev.schedule.filter((slot) => slot.subjectId !== subjectId),
      }));

      if (firebaseUser?.emailVerified && !isMemberViewRef.current) {
        const uid = activeSchoolIdRef.current ?? firebaseUser.uid;
        deleteDoc(doc(db, 'schools', uid, 'subjects', safeSubId)).catch((err) =>
          handleFirestoreError(err, OperationType.DELETE, `schools/${uid}/subjects/${subjectId}`)
        );
        for (const slot of removedSlots) {
          deleteDoc(doc(db, 'schools', uid, 'scheduleSlots', normalizeSlotIdPart(slot.id))).catch(
            (err) =>
              handleFirestoreError(
                err,
                OperationType.DELETE,
                `schools/${uid}/scheduleSlots/${slot.id}`
              )
          );
        }
      } else {
        enqueuePendingOp({
          op: 'delete',
          subName: 'subjects',
          docId: safeSubId,
          ts: Date.now(),
        });
        for (const slot of removedSlots) {
          enqueuePendingOp({
            op: 'delete',
            subName: 'scheduleSlots',
            docId: normalizeSlotIdPart(slot.id),
            ts: Date.now(),
          });
        }
      }
    },
    [commitLocal, firebaseUser, enqueuePendingOp]
  );

  const addTeacher = useCallback(
    (teacher: Omit<TeacherProfile, 'id'>) => {
      const id = `tch-${Date.now()}`;
      commitLocal((prev) => {
        const validTutorCourseId =
          teacher.roles.includes('tutor') &&
          teacher.tutorCourseId &&
          prev.courses.some((c) => c.id === teacher.tutorCourseId)
            ? teacher.tutorCourseId
            : undefined;
        const newT: TeacherProfile = {
          ...teacher,
          id,
          password: teacher.password || teacher.cedula,
          tutorCourseId: validTutorCourseId,
        };

        if (isTrustedCloudUser(firebaseUser) && canManageDirectoryRef.current) {
          writeCloudDoc('teachers', id, {
            cedula: cleanStr(newT.cedula, 10),
            fullName: cleanStr(newT.fullName, 120),
            title: cleanStr(newT.title, 120),
            specialty: cleanStr(newT.specialty, 160),
            roles: newT.roles,
            ...(validTutorCourseId ? { tutorCourseId: normalizeSlotIdPart(validTutorCourseId) } : {}),
          });
        }

        const nextCourses = validTutorCourseId
          ? prev.courses.map((c) => {
              if (c.id !== validTutorCourseId) return c;
              const updatedCourse = { ...c, tutorName: newT.fullName };
              if (isTrustedCloudUser(firebaseUser) && canManageDirectoryRef.current) {
                writeCloudDoc(
                  'courses',
                  c.id,
                  {
                    order: updatedCourse.order,
                    name: cleanStr(updatedCourse.name, 80),
                    shortName: cleanStr(updatedCourse.shortName, 40),
                    level: cleanStr(updatedCourse.level, 80),
                    stage: updatedCourse.stage,
                    parallel: cleanStr(updatedCourse.parallel, 10),
                    tutorName: cleanStr(updatedCourse.tutorName, 120),
                    classroom: cleanStr(updatedCourse.classroom, 80),
                  },
                  true
                );
              }
              return updatedCourse;
            })
          : prev.courses;

        return {
          ...prev,
          teachers: [...prev.teachers, newT],
          courses: nextCourses,
        };
      });
    },
    [commitLocal, writeCloudDoc, firebaseUser]
  );

  const updateTeacher = useCallback(
    (teacher: TeacherProfile) => {
      const existingSnap = stateRef.current.teachers.find((t) => t.id === teacher.id);
      if (existingSnap) {
        const prevPass = (existingSnap.password || existingSnap.cedula || '').trim();
        const nextPass = (teacher.password || existingSnap.password || existingSnap.cedula || '').trim();
        const nextCedulaClean = (teacher.cedula || existingSnap.cedula || '')
          .replace(/\D/g, '')
          .slice(0, 10);
        if (nextCedulaClean.length === 10 && prevPass !== nextPass) {
          forceProvisionCedulasRef.current.add(nextCedulaClean);
        }
      }
      commitLocal((prev) => {
        const existing = prev.teachers.find((t) => t.id === teacher.id);
        if (!existing) return prev;

        const validTutorCourseId =
          teacher.roles.includes('tutor') &&
          teacher.tutorCourseId &&
          prev.courses.some((c) => c.id === teacher.tutorCourseId)
            ? teacher.tutorCourseId
            : undefined;

        const normalized: TeacherProfile = {
          ...existing,
          ...teacher,
          password: teacher.password || existing.password || existing.cedula,
          tutorCourseId: validTutorCourseId,
        };

        const nameChanged = existing.fullName !== normalized.fullName;

        if (isTrustedCloudUser(firebaseUser) && canManageDirectoryRef.current) {
          const uid = activeSchoolIdRef.current ?? firebaseUser!.uid;
          const tRef = doc(db, 'schools', uid, 'teachers', normalizeSlotIdPart(normalized.id));
          ensureSchoolRootDoc(uid, prev)
            .then(async () => {
              const snap = await getDoc(tRef);
              if (snap.exists()) {
                await updateDoc(tRef, {
                  ...(/^\d{10}$/.test(normalized.cedula) ? { cedula: normalized.cedula } : {}),
                  fullName: cleanStr(normalized.fullName, 120),
                  title: cleanStr(normalized.title, 120),
                  specialty: cleanStr(normalized.specialty, 160),
                  roles: normalized.roles,
                  tutorCourseId: validTutorCourseId
                    ? normalizeSlotIdPart(validTutorCourseId)
                    : deleteField(),
                  updatedAt: serverTimestamp(),
                });
              } else {
                await setDoc(tRef, {
                  cedula: cleanStr(normalized.cedula, 10),
                  fullName: cleanStr(normalized.fullName, 120),
                  title: cleanStr(normalized.title, 120),
                  specialty: cleanStr(normalized.specialty, 160),
                  roles: normalized.roles,
                  ...(validTutorCourseId
                    ? { tutorCourseId: normalizeSlotIdPart(validTutorCourseId) }
                    : {}),
                  ...(normalized.avatarUrl ? { avatarUrl: cleanStr(normalized.avatarUrl, 300) } : {}),
                  ownerId: uid,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }
            })
            .catch((err) =>
              handleFirestoreError(err, OperationType.WRITE, `schools/${uid}/teachers/${normalized.id}`)
            );
        }

        const affectedSubIds = new Set<string>();
        const nextSubjects = nameChanged
          ? prev.subjects.map((sub) => {
              if (sub.teacherId !== normalized.id) return sub;
              affectedSubIds.add(sub.id);
              writeCloudDoc(
                'subjects',
                sub.id,
                {
                  courseId: sub.courseId,
                  name: cleanStr(sub.name, 100),
                  shortCode: cleanStr(sub.shortCode, 10),
                  teacherId: sub.teacherId,
                  teacherName: cleanStr(normalized.fullName, 120),
                  weeklyHours: sub.weeklyHours,
                  accentColor: cleanStr(sub.accentColor, 24, '#1d4ed8'),
                  illustrationType: sub.illustrationType,
                },
                true
              );
              return { ...sub, teacherName: normalized.fullName };
            })
          : prev.subjects;

        const nextSchedule =
          nameChanged && affectedSubIds.size > 0
            ? prev.schedule.map((slot) => {
                if (!affectedSubIds.has(slot.subjectId)) return slot;
                writeCloudDoc(
                  'scheduleSlots',
                  slot.id,
                  {
                    courseId: slot.courseId,
                    day: slot.day,
                    blockIndex: slot.blockIndex,
                    subjectId: slot.subjectId,
                    teacherName: cleanStr(normalized.fullName, 120),
                    room: cleanStr(slot.room, 80),
                  },
                  true
                );
                return { ...slot, teacherName: normalized.fullName };
              })
            : prev.schedule;

        const nextCourses = validTutorCourseId
          ? prev.courses.map((c) => {
              if (c.id !== validTutorCourseId) return c;
              const updatedCourse = { ...c, tutorName: normalized.fullName };
              writeCloudDoc(
                'courses',
                c.id,
                {
                  order: updatedCourse.order,
                  name: cleanStr(updatedCourse.name, 80),
                  shortName: cleanStr(updatedCourse.shortName, 40),
                  level: cleanStr(updatedCourse.level, 80),
                  stage: updatedCourse.stage,
                  parallel: cleanStr(updatedCourse.parallel, 10),
                  tutorName: cleanStr(updatedCourse.tutorName, 120),
                  classroom: cleanStr(updatedCourse.classroom, 80),
                },
                true
              );
              return updatedCourse;
            })
          : prev.courses;

        return {
          ...prev,
          teachers: prev.teachers.map((t) => (t.id === normalized.id ? normalized : t)),
          subjects: nextSubjects,
          schedule: nextSchedule,
          courses: nextCourses,
        };
      });
    },
    [commitLocal, writeCloudDoc, firebaseUser, ensureSchoolRootDoc]
  );

  const bulkUpsertTeachers = useCallback(
    async (
      rows: Array<Omit<TeacherProfile, 'id'>>
    ): Promise<{ createdCount: number; updatedCount: number }> => {
      if (rows.length === 0) return { createdCount: 0, updatedCount: 0 };

      let createdCount = 0;
      let updatedCount = 0;
      const upsertedTeachers: TeacherProfile[] = [];
      const updatedCourses: Course[] = [];
      const renamedTeacherNames = new Map<string, string>();

      commitLocal((prev) => {
        const nextTeachers = [...prev.teachers];
        const nextCourses = [...prev.courses];

        rows.forEach((row, idx) => {
          const cedulaClean = cleanStr(row.cedula, 10);
          const validTutorCourseId =
            row.roles.includes('tutor') &&
            row.tutorCourseId &&
            nextCourses.some((c) => c.id === row.tutorCourseId)
              ? row.tutorCourseId
              : undefined;

          const existingIdx = nextTeachers.findIndex((t) => t.cedula === cedulaClean);
          if (existingIdx >= 0) {
            const existing = nextTeachers[existingIdx];
            const merged: TeacherProfile = {
              ...existing,
              fullName: row.fullName,
              title: row.title,
              specialty: row.specialty,
              roles: row.roles,
              password: row.password || existing.password || cedulaClean,
              tutorCourseId: validTutorCourseId,
            };
            if (existing.fullName !== merged.fullName) {
              renamedTeacherNames.set(merged.id, merged.fullName);
            }
            nextTeachers[existingIdx] = merged;
            upsertedTeachers.push(merged);
            updatedCount += 1;
          } else {
            const created: TeacherProfile = {
              id: `tch-${cedulaClean}-${idx}`,
              cedula: cedulaClean,
              password: row.password || cedulaClean,
              fullName: row.fullName,
              title: row.title,
              specialty: row.specialty,
              roles: row.roles,
              tutorCourseId: validTutorCourseId,
            };
            nextTeachers.push(created);
            upsertedTeachers.push(created);
            createdCount += 1;
          }

          if (validTutorCourseId) {
            const cIdx = nextCourses.findIndex((c) => c.id === validTutorCourseId);
            if (cIdx >= 0) {
              nextCourses[cIdx] = { ...nextCourses[cIdx], tutorName: row.fullName };
              if (!updatedCourses.some((uc) => uc.id === nextCourses[cIdx].id)) {
                updatedCourses.push(nextCourses[cIdx]);
              }
            }
          }
        });

        const affectedSubjectIds = new Set<string>();
        const nextSubjects =
          renamedTeacherNames.size > 0
            ? prev.subjects.map((sub) => {
                const newName = renamedTeacherNames.get(sub.teacherId);
                if (!newName) return sub;
                affectedSubjectIds.add(sub.id);
                return { ...sub, teacherName: newName };
              })
            : prev.subjects;

        const nextSchedule =
          affectedSubjectIds.size > 0
            ? prev.schedule.map((slot) => {
                if (!affectedSubjectIds.has(slot.subjectId)) return slot;
                const matchedSub = nextSubjects.find((s) => s.id === slot.subjectId);
                return matchedSub ? { ...slot, teacherName: matchedSub.teacherName } : slot;
              })
            : prev.schedule;

        return {
          ...prev,
          teachers: nextTeachers,
          courses: nextCourses,
          subjects: nextSubjects,
          schedule: nextSchedule,
        };
      });

      if (firebaseUser?.emailVerified && upsertedTeachers.length > 0 && !isMemberViewRef.current) {
        const uid = activeSchoolIdRef.current ?? firebaseUser.uid;
        try {
          await ensureSchoolRootDoc(uid, stateRef.current);
          const existingSnap = await getDocs(
            query(
              collection(db, 'schools', uid, 'teachers'),
              where('ownerId', '==', uid),
              limit(200)
            )
          );
          const existingIds = new Set(existingSnap.docs.map((d) => d.id));

          type BatchOp = {
            kind: 'set' | 'update';
            ref: ReturnType<typeof doc>;
            data: Record<string, unknown>;
          };
          const ops: BatchOp[] = [];

          for (const t of upsertedTeachers) {
            const docId = normalizeSlotIdPart(t.id);
            const tRef = doc(db, 'schools', uid, 'teachers', docId);
            if (existingIds.has(docId)) {
              ops.push({
                kind: 'update',
                ref: tRef,
                data: {
                  fullName: cleanMinStr(t.fullName, 120, 'Docente Institucional'),
                  title: cleanMinStr(t.title, 120, 'Docente de Planta'),
                  specialty: cleanMinStr(t.specialty, 160, 'Educación General'),
                  roles: Array.isArray(t.roles) && t.roles.length > 0 ? t.roles.slice(0, 7) : ['docente'],
                  tutorCourseId: t.tutorCourseId
                    ? normalizeSlotIdPart(t.tutorCourseId)
                    : deleteField(),
                  updatedAt: serverTimestamp(),
                },
              });
            } else {
              ops.push({
                kind: 'set',
                ref: tRef,
                data: {
                  cedula: cleanStr(t.cedula, 10),
                  fullName: cleanMinStr(t.fullName, 120, 'Docente Institucional'),
                  title: cleanMinStr(t.title, 120, 'Docente de Planta'),
                  specialty: cleanMinStr(t.specialty, 160, 'Educación General'),
                  roles: Array.isArray(t.roles) && t.roles.length > 0 ? t.roles.slice(0, 7) : ['docente'],
                  ...(t.tutorCourseId
                    ? { tutorCourseId: normalizeSlotIdPart(t.tutorCourseId) }
                    : {}),
                  ownerId: uid,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                },
              });
            }
          }

          for (const c of updatedCourses) {
            const cRef = doc(db, 'schools', uid, 'courses', normalizeSlotIdPart(c.id));
            const cSnap = await getDoc(cRef);
            if (cSnap.exists()) {
              ops.push({
                kind: 'update',
                ref: cRef,
                data: {
                  tutorName: cleanStr(c.tutorName, 120),
                  updatedAt: serverTimestamp(),
                },
              });
            } else {
              ops.push({
                kind: 'set',
                ref: cRef,
                data: {
                  order: c.order,
                  name: cleanStr(c.name, 80),
                  shortName: cleanStr(c.shortName, 40),
                  level: cleanStr(c.level, 80),
                  stage: c.stage,
                  parallel: cleanStr(c.parallel, 10),
                  tutorName: cleanStr(c.tutorName, 120),
                  classroom: cleanStr(c.classroom, 80),
                  ownerId: uid,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                },
              });
            }
          }

          for (let i = 0; i < ops.length; i += 350) {
            const batch = writeBatch(db);
            for (const op of ops.slice(i, i + 350)) {
              if (op.kind === 'update') {
                batch.update(op.ref, op.data);
              } else {
                batch.set(op.ref, op.data);
              }
            }
            await batch.commit();
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `schools/${uid}/teachers`);
        }
      } else if (upsertedTeachers.length > 0) {
        // Queue CSV teacher imports locally so they auto-upload as soon as the cloud connects
        const now = Date.now();
        for (const t of upsertedTeachers) {
          const docId = normalizeSlotIdPart(t.id);
          enqueuePendingOp({
            op: 'upsert',
            subName: 'teachers',
            docId,
            data: {
              cedula: cleanStr(t.cedula, 10),
              fullName: cleanMinStr(t.fullName, 120, 'Docente Institucional'),
              title: cleanMinStr(t.title, 120, 'Docente de Planta'),
              specialty: cleanMinStr(t.specialty, 160, 'Educación General'),
              roles: Array.isArray(t.roles) && t.roles.length > 0 ? t.roles.slice(0, 7) : ['docente'],
              ...(t.tutorCourseId ? { tutorCourseId: normalizeSlotIdPart(t.tutorCourseId) } : {}),
            },
            isCreate: true,
            ts: now,
          });
        }
        for (const c of updatedCourses) {
          enqueuePendingOp({
            op: 'upsert',
            subName: 'courses',
            docId: normalizeSlotIdPart(c.id),
            data: {
              order: c.order,
              name: cleanStr(c.name, 80),
              shortName: cleanStr(c.shortName, 40),
              level: cleanStr(c.level, 80),
              stage: c.stage,
              parallel: cleanStr(c.parallel, 10),
              tutorName: cleanStr(c.tutorName, 120),
              classroom: cleanStr(c.classroom, 80),
            },
            isCreate: true,
            ts: now,
          });
        }
      }

      return { createdCount, updatedCount };
    },
    [commitLocal, firebaseUser, ensureSchoolRootDoc, enqueuePendingOp]
  );

  const applyOfficialRoster2026 = useCallback(
    async (options?: { includeSampleRat?: boolean }) => {
      const includeSampleRat = options?.includeSampleRat ?? true;
      const officialCourseIds = new Set(OFFICIAL_STUDENTS_2026.map((g) => g.courseId));
      const pendingCedulas: string[] = [];
      const changedTeachers: TeacherProfile[] = [];
      const createdTeachers: TeacherProfile[] = [];
      let studentsSynced = 0;
      let removedStudentIds: string[] = [];
      let syncedStudents: Student[] = [];
      let sampleRatCases: EarlyAlertCase[] = [];
      let createdActivities: Activity[] = [];
      let upsertedGrades: GradeEntry[] = [];

      const todayISO = new Date().toISOString().slice(0, 10);
      const yesterdayISO = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      const inThreeDaysISO = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
      const inSixDaysISO = new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10);

      const prev = stateRef.current;
      const nextTeachers = prev.teachers.map((t) => ({ ...t }));

      for (const entry of OFFICIAL_TEACHERS_2026) {
        if (!entry.cedula) {
          pendingCedulas.push(
            `${entry.displayName} (9 dígitos en archivo: ${entry.rawCedula})`
          );
          continue;
        }

        const byName = matchTeacherByName(nextTeachers, entry.fullName);
        const byCedula = nextTeachers.find((t) => t.cedula === entry.cedula);
        const target = byName ?? byCedula;

        if (target) {
          const idx = nextTeachers.findIndex((t) => t.id === target.id);
          const current = nextTeachers[idx];
          if (current.cedula !== entry.cedula) {
            const updated: TeacherProfile = {
              ...current,
              cedula: entry.cedula,
              password:
                !current.password || current.password === current.cedula
                  ? entry.cedula
                  : current.password,
            };
            nextTeachers[idx] = updated;
            changedTeachers.push(updated);
          }
        } else {
          const newTeacher: TeacherProfile = {
            id: `tch-ofi-${entry.cedula}`,
            cedula: entry.cedula,
            password: entry.cedula,
            fullName: entry.displayName,
            title: 'Docente de Planta',
            specialty: 'Educación General',
            roles: ['docente'],
          };
          nextTeachers.push(newTeacher);
          createdTeachers.push(newTeacher);
        }
      }

      // Keep students in courses outside the 11 official courses (e.g. 1.º / 2.º EGB)
      const untouchedStudents = prev.students.filter(
        (st) => !officialCourseIds.has(st.courseId)
      );
      const previousOfficialStudents = prev.students.filter((st) =>
        officialCourseIds.has(st.courseId)
      );

      const freshOfficial = buildOfficialStudentsList().map((st) => {
        const stTokens = tokenizePersonName(st.fullName).sort().join(' ');
        const matchPrev = previousOfficialStudents.find(
          (old) =>
            old.courseId === st.courseId &&
            tokenizePersonName(old.fullName).sort().join(' ') === stTokens
        );
        if (matchPrev) {
          return {
            ...st,
            guardianName: matchPrev.guardianName || st.guardianName,
            guardianRelation: matchPrev.guardianRelation || st.guardianRelation,
            guardianPhone: matchPrev.guardianPhone || st.guardianPhone,
            guardianEmail: matchPrev.guardianEmail || st.guardianEmail,
            avatarUrl: matchPrev.avatarUrl,
          };
        }
        return st;
      });

      const freshIds = new Set(freshOfficial.map((s) => s.id));
      removedStudentIds = previousOfficialStudents
        .filter((s) => !freshIds.has(s.id))
        .map((s) => s.id);
      syncedStudents = freshOfficial;
      studentsSynced = freshOfficial.length;

      const nextStudents = [...untouchedStudents, ...freshOfficial];

      let nextActivities = prev.activities;
      let nextGrades = prev.grades.filter(
        (g) => !removedStudentIds.includes(g.studentId)
      );
      let nextAlerts = prev.earlyAlerts ?? [];

      if (includeSampleRat) {
        const sampleRaw = buildSampleEarlyAlerts(
          todayISO,
          yesterdayISO,
          inThreeDaysISO,
          inSixDaysISO
        );
        const nextActList = [...prev.activities];
        const gradeMap = new Map<string, GradeEntry>(
          nextGrades.map((g) => [`${g.studentId}::${g.activityId}`, g])
        );

        sampleRatCases = sampleRaw.map((sample) => {
          const existingAct =
            nextActList.find((a) => a.id === sample.activityId) ??
            nextActList.find(
              (a) =>
                a.courseId === sample.courseId &&
                a.periodId === 'per-t1' &&
                (sample.moment === 'cierre_sumativa'
                  ? a.type === 'examen'
                  : a.type === 'leccion')
            );

          const fallbackActId = sample.activityId ?? `act-${sample.courseId}-${sample.moment === 'cierre_sumativa' ? 'ex1' : 'l1'}`;
          const fallbackActTitle = sample.activityTitle ?? 'Evaluación de ejemplo';
          let resolvedActId: string = existingAct?.id ?? fallbackActId;
          let resolvedActTitle: string = existingAct?.title ?? fallbackActTitle;
          const courseSub =
            prev.subjects.find((s) => s.courseId === sample.courseId) ??
            prev.subjects.find((s) => s.id === sample.subjectId);
          const resolvedSubId = courseSub?.id ?? sample.subjectId;

          if (!existingAct && courseSub) {
            const newAct: Activity = {
              id: fallbackActId,
              courseId: sample.courseId,
              subjectId: resolvedSubId,
              periodId: 'per-t1',
              title: fallbackActTitle,
              description: 'Actividad de ejemplo para revisión y posterior eliminación.',
              type: sample.moment === 'cierre_sumativa' ? 'examen' : 'leccion',
              dueDate: sample.endDate,
              maxScore: 10,
              published: true,
              createdAt: yesterdayISO,
            };
            nextActList.push(newAct);
            createdActivities.push(newAct);
            resolvedActId = newAct.id;
            resolvedActTitle = newAct.title;
          }

          // Ensure coherent < 7.00 sample grade for this RAT case
          const gKey = `${sample.studentId}::${resolvedActId}`;
          const sampleGrade: GradeEntry = {
            studentId: sample.studentId,
            activityId: resolvedActId,
            score: sample.initialScore,
            updatedAt: todayISO,
          };
          gradeMap.set(gKey, sampleGrade);
          upsertedGrades.push(sampleGrade);

          // Also ensure classmates have realistic sample grades if missing on that activity
          const courseStus = freshOfficial.filter(
            (s) => s.courseId === sample.courseId && s.id !== sample.studentId
          );
          courseStus.forEach((stu, i) => {
            const key = `${stu.id}::${resolvedActId}`;
            if (!gradeMap.has(key)) {
              const entry: GradeEntry = {
                studentId: stu.id,
                activityId: resolvedActId,
                score: [9.2, 8.4, 7.8, 8.9, 7.6][i % 5],
                updatedAt: todayISO,
              };
              gradeMap.set(key, entry);
              upsertedGrades.push(entry);
            }
          });

          return {
            ...sample,
            subjectId: resolvedSubId,
            activityId: resolvedActId,
            activityTitle: resolvedActTitle,
          };
        });

        nextActivities = nextActList;
        nextGrades = Array.from(gradeMap.values());

        const sampleIds = new Set(sampleRatCases.map((a) => a.id));
        nextAlerts = [
          ...sampleRatCases,
          ...nextAlerts.filter((a) => !sampleIds.has(a.id)),
        ];
      }

      commitLocal((cur) => ({
        ...cur,
        teachers: nextTeachers,
        students: nextStudents,
        activities: nextActivities,
        grades: nextGrades,
        earlyAlerts: nextAlerts,
      }));

      if (isTrustedCloudUser(firebaseUser) && canManageDirectoryRef.current) {
        const uid = activeSchoolIdRef.current ?? firebaseUser!.uid;
        try {
          await ensureSchoolRootDoc(uid, stateRef.current);

          for (const t of [...changedTeachers, ...createdTeachers]) {
            await writeCloudDoc(
              'teachers',
              t.id,
              {
                cedula: cleanStr(t.cedula, 10),
                fullName: cleanStr(t.fullName, 120),
                title: cleanStr(t.title, 120),
                specialty: cleanStr(t.specialty, 160),
                roles: t.roles,
                ...(t.tutorCourseId
                  ? { tutorCourseId: normalizeSlotIdPart(t.tutorCourseId) }
                  : {}),
                ...(t.avatarUrl ? { avatarUrl: cleanStr(t.avatarUrl, 300) } : {}),
              },
              true
            );
          }

          for (const stu of syncedStudents) {
            const cleanStuCedula = (stu.cedula ?? '').replace(/\D/g, '').slice(0, 10);
            await writeCloudDoc(
              'students',
              stu.id,
              {
                code: cleanStr(stu.code, 40),
                ...(cleanStuCedula.length === 10 ? { cedula: cleanStuCedula } : {}),
                fullName: cleanStr(stu.fullName, 120),
                courseId: stu.courseId,
                guardianName: cleanStr(stu.guardianName, 120),
                guardianRelation: cleanStr(stu.guardianRelation, 40),
                guardianPhone: cleanStr(stu.guardianPhone, 30),
                guardianEmail: cleanStr(stu.guardianEmail, 120),
                ...(stu.avatarUrl ? { avatarUrl: cleanStr(stu.avatarUrl, 300) } : {}),
              },
              true
            );
          }

          if (!isMemberViewRef.current) {
            for (const oldId of removedStudentIds) {
              const safeOldId = normalizeSlotIdPart(oldId);
              await deleteDoc(doc(db, 'schools', uid, 'students', safeOldId)).catch(() => {});
            }
          }

          if (includeSampleRat) {
            for (const act of createdActivities) {
              await writeCloudDoc(
                'activities',
                act.id,
                {
                  courseId: act.courseId,
                  subjectId: act.subjectId,
                  periodId: act.periodId,
                  title: cleanStr(act.title, 160),
                  description: cleanStr(act.description, 600),
                  type: act.type,
                  dueDate: act.dueDate,
                  maxScore: act.maxScore,
                  published: act.published,
                },
                true
              );
            }

            for (const g of upsertedGrades) {
              const gDocId = `${normalizeSlotIdPart(g.studentId)}__${normalizeSlotIdPart(g.activityId)}`;
              await writeCloudDoc(
                'grades',
                gDocId,
                {
                  studentId: g.studentId,
                  activityId: g.activityId,
                  score: g.score,
                  ...(g.submittedByStudent !== undefined
                    ? { submittedByStudent: g.submittedByStudent }
                    : {}),
                },
                true
              );
            }

            for (const alertCase of sampleRatCases) {
              await writeCloudDoc(
                'earlyAlerts',
                alertCase.id,
                serializeEarlyAlert(alertCase),
                true
              );
            }
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `schools/${uid}/teachers`);
        }
      }

      return {
        teachersUpdated: changedTeachers.length,
        teachersCreated: createdTeachers.length,
        studentsSynced,
        studentsRemoved: removedStudentIds.length,
        sampleRatAdded: sampleRatCases.length,
        pendingCedulas,
      };
    },
    [commitLocal, firebaseUser, ensureSchoolRootDoc, writeCloudDoc]
  );

  const addStudent = useCallback(
    (student: Omit<Student, 'id'>) => {
      const id = `stu-${Date.now()}`;
      const cleanStuCedula = (student.cedula ?? '').replace(/\D/g, '').slice(0, 10);
      const newStu: Student = {
        ...student,
        id,
        ...(cleanStuCedula.length === 10 ? { cedula: cleanStuCedula } : {}),
      };
      commitLocal((prev) => {
        if (isTrustedCloudUser(firebaseUser) && canManageDirectoryRef.current) {
          writeCloudDoc('students', id, {
            code: cleanStr(newStu.code, 40),
            ...(cleanStuCedula.length === 10 ? { cedula: cleanStuCedula } : {}),
            fullName: cleanStr(newStu.fullName, 120),
            courseId: newStu.courseId,
            guardianName: cleanStr(newStu.guardianName, 120),
            guardianRelation: cleanStr(newStu.guardianRelation, 40),
            guardianPhone: cleanStr(newStu.guardianPhone, 30),
            guardianEmail: cleanStr(newStu.guardianEmail, 120),
          });
        }
        return { ...prev, students: [...prev.students, newStu] };
      });
    },
    [commitLocal, writeCloudDoc, firebaseUser]
  );

  const updateStudent = useCallback(
    (student: Student) => {
      const cleanStuCedula = (student.cedula ?? '').replace(/\D/g, '').slice(0, 10);
      const cleanStu: Student = {
        ...student,
        cedula: cleanStuCedula.length === 10 ? cleanStuCedula : undefined,
      };
      commitLocal((prev) => {
        if (isTrustedCloudUser(firebaseUser) && canManageDirectoryRef.current) {
          writeCloudDoc(
            'students',
            cleanStu.id,
            {
              code: cleanStr(cleanStu.code, 40),
              ...(cleanStuCedula.length === 10
                ? { cedula: cleanStuCedula }
                : { cedula: deleteField() }),
              fullName: cleanStr(cleanStu.fullName, 120),
              courseId: cleanStu.courseId,
              guardianName: cleanStr(cleanStu.guardianName, 120),
              guardianRelation: cleanStr(cleanStu.guardianRelation, 40),
              guardianPhone: cleanStr(cleanStu.guardianPhone, 30),
              guardianEmail: cleanStr(cleanStu.guardianEmail, 120),
            },
            true
          );
        }
        return {
          ...prev,
          students: prev.students.map((s) => (s.id === cleanStu.id ? cleanStu : s)),
        };
      });
    },
    [commitLocal, writeCloudDoc, firebaseUser]
  );

  const regenerateCourseSchedule = useCallback(
    (courseId: string) => {
      let unplacedResult: { subjectName: string; remaining: number }[] = [];
      commitLocal((prev) => {
        const course = prev.courses.find((c) => c.id === courseId);
        if (!course) return prev;
        const courseSubjects = prev.subjects.filter((s) => s.courseId === courseId);
        const otherSlots = prev.schedule.filter((s) => s.courseId !== courseId);
        const { slots, unplacedHours } = generateConflictFreeSchedule(
          courseId,
          course.classroom,
          courseSubjects,
          otherSlots,
          course.stage
        );
        unplacedResult = unplacedHours;

        if (isTrustedCloudUser(firebaseUser)) {
          const uid = activeSchoolIdRef.current ?? firebaseUser!.uid;
          ensureSchoolRootDoc(uid, prev)
            .then(async () => {
              const existingSnap = await getDocs(
                query(
                  collection(db, 'schools', uid, 'scheduleSlots'),
                  where('ownerId', '==', uid),
                  limit(1000)
                )
              );
              const existingForCourse = new Set<string>();
              const newSlotIds = new Set(slots.map((s) => s.id));
              const batch = writeBatch(db);

              for (const d of existingSnap.docs) {
                if (d.data().courseId === courseId) {
                  if (newSlotIds.has(d.id)) {
                    existingForCourse.add(d.id);
                  } else {
                    batch.delete(d.ref);
                  }
                }
              }

              for (const sl of slots) {
                const ref = doc(db, 'schools', uid, 'scheduleSlots', sl.id);
                if (existingForCourse.has(sl.id)) {
                  batch.update(ref, {
                    day: sl.day,
                    blockIndex: sl.blockIndex,
                    subjectId: sl.subjectId,
                    teacherName: cleanStr(sl.teacherName, 120),
                    room: cleanStr(sl.room, 80),
                    updatedAt: serverTimestamp(),
                  });
                } else {
                  batch.set(ref, {
                    courseId: sl.courseId,
                    day: sl.day,
                    blockIndex: sl.blockIndex,
                    subjectId: sl.subjectId,
                    teacherName: cleanStr(sl.teacherName, 120),
                    room: cleanStr(sl.room, 80),
                    ownerId: uid,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                  });
                }
              }
              await batch.commit();
            })
            .catch((err) =>
              handleFirestoreError(err, OperationType.WRITE, `schools/${uid}/scheduleSlots`)
            );
        }

        const { events } = pushEvent(prev, {
          targetStudentId: 'all',
          courseId,
          category: 'horario',
          title: `Horario actualizado · ${course.name}`,
          detail: `Distribución semanal sin choques docentes (${slots.length} horas asignadas).`,
        });

        return {
          ...prev,
          schedule: [...otherSlots, ...slots],
          realtimeEvents: events,
        };
      });
      return { unplacedHours: unplacedResult };
    },
    [commitLocal, firebaseUser, ensureSchoolRootDoc]
  );

  const regenerateAllSchedules = useCallback(() => {
    const current = stateRef.current;
    const orderedCourses = [...current.courses].sort((a, b) => a.order - b.order);
    let accumulatedSlots: ScheduleSlot[] = [];
    const allUnplaced: { courseName: string; subjectName: string; remaining: number }[] = [];

    for (const course of orderedCourses) {
      const courseSubjects = current.subjects.filter((s) => s.courseId === course.id);
      if (courseSubjects.length === 0) continue;
      const { slots, unplacedHours } = generateConflictFreeSchedule(
        course.id,
        course.classroom,
        courseSubjects,
        accumulatedSlots,
        course.stage
      );
      accumulatedSlots = [...accumulatedSlots, ...slots];
      for (const u of unplacedHours) {
        allUnplaced.push({
          courseName: course.shortName || course.name,
          subjectName: u.subjectName,
          remaining: u.remaining,
        });
      }
    }

    commitLocal((prev) => ({
      ...prev,
      schedule: accumulatedSlots,
    }));

    if (isTrustedCloudUser(firebaseUser)) {
      const uid = activeSchoolIdRef.current ?? firebaseUser!.uid;
      ensureSchoolRootDoc(uid, stateRef.current)
        .then(async () => {
          const existingSnap = await getDocs(
            query(
              collection(db, 'schools', uid, 'scheduleSlots'),
              where('ownerId', '==', uid),
              limit(1000)
            )
          );
          const existingById = new Set(existingSnap.docs.map((d) => d.id));
          const nextById = new Set(accumulatedSlots.map((s) => s.id));
          const ops: Array<
            | { kind: 'delete'; ref: ReturnType<typeof doc> }
            | { kind: 'update'; ref: ReturnType<typeof doc>; data: Record<string, unknown> }
            | { kind: 'set'; ref: ReturnType<typeof doc>; data: Record<string, unknown> }
          > = [];

          for (const d of existingSnap.docs) {
            if (!nextById.has(d.id)) {
              ops.push({ kind: 'delete', ref: d.ref });
            }
          }
          for (const sl of accumulatedSlots) {
            const ref = doc(db, 'schools', uid, 'scheduleSlots', sl.id);
            if (existingById.has(sl.id)) {
              ops.push({
                kind: 'update',
                ref,
                data: {
                  day: sl.day,
                  blockIndex: sl.blockIndex,
                  subjectId: sl.subjectId,
                  teacherName: cleanStr(sl.teacherName, 120),
                  room: cleanStr(sl.room, 80, 'Aula'),
                  updatedAt: serverTimestamp(),
                },
              });
            } else {
              ops.push({
                kind: 'set',
                ref,
                data: {
                  courseId: sl.courseId,
                  day: sl.day,
                  blockIndex: sl.blockIndex,
                  subjectId: sl.subjectId,
                  teacherName: cleanStr(sl.teacherName, 120),
                  room: cleanStr(sl.room, 80, 'Aula'),
                  ownerId: uid,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                },
              });
            }
          }

          for (let i = 0; i < ops.length; i += 350) {
            const batch = writeBatch(db);
            for (const op of ops.slice(i, i + 350)) {
              if (op.kind === 'delete') batch.delete(op.ref);
              else if (op.kind === 'update') batch.update(op.ref, op.data);
              else batch.set(op.ref, op.data);
            }
            await batch.commit();
          }
        })
        .catch((err) =>
          handleFirestoreError(err, OperationType.WRITE, `schools/${uid}/scheduleSlots`)
        );
    }

    return { totalPlaced: accumulatedSlots.length, unplacedHours: allUnplaced };
  }, [commitLocal, firebaseUser, ensureSchoolRootDoc]);

  const regenerateTeacherSchedule = useCallback(
    (teacherId: string) => {
      const current = stateRef.current;
      const teacher = current.teachers.find((t) => t.id === teacherId);
      if (!teacher) return { placedCount: 0, unplacedHours: [] };

      const teacherSubjects = current.subjects.filter((s) => s.teacherId === teacherId);
      if (teacherSubjects.length === 0) return { placedCount: 0, unplacedHours: [] };

      const teacherSubjectIds = new Set(teacherSubjects.map((s) => s.id));
      // Keep other teachers' slots untouched so a teacher never wipes colleagues' schedules
      const preservedSlots = current.schedule.filter(
        (sl) => !teacherSubjectIds.has(sl.subjectId)
      );
      const removedSlotIds = current.schedule
        .filter((sl) => teacherSubjectIds.has(sl.subjectId))
        .map((sl) => sl.id);

      const courseOccupied = new Set(
        preservedSlots.map((sl) => `${sl.courseId}::${sl.day}::${sl.blockIndex}`)
      );
      const teacherBusy = new Set<string>();
      const placedForTeacher: ScheduleSlot[] = [];
      const unplacedHours: { courseName: string; subjectName: string; remaining: number }[] = [];

      const orderedDays: DayOfWeek[] = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
      const sortedSubs = [...teacherSubjects].sort((a, b) => b.weeklyHours - a.weeklyHours);

      for (const sub of sortedSubs) {
        const course = current.courses.find((c) => c.id === sub.courseId);
        if (!course) continue;
        const validBlocks = getCourseTimeBlocks(course.stage).filter((b) => b.kind === 'class');
        let remaining = Math.max(1, Math.min(20, Math.round(sub.weeklyHours)));
        const dayCount: Record<DayOfWeek, number> = {
          Lunes: 0,
          Martes: 0,
          Miércoles: 0,
          Jueves: 0,
          Viernes: 0,
        };

        for (let maxPerDay = 1; maxPerDay <= 4 && remaining > 0; maxPerDay++) {
          const daysByLoad = [...orderedDays].sort((d1, d2) => dayCount[d1] - dayCount[d2]);
          for (const day of daysByLoad) {
            if (remaining <= 0) break;
            if (dayCount[day] >= maxPerDay) continue;
            for (const block of validBlocks) {
              if (remaining <= 0) break;
              if (dayCount[day] >= maxPerDay) break;
              const cKey = `${course.id}::${day}::${block.index}`;
              const tKey = `${day}::${block.index}`;
              if (!courseOccupied.has(cKey) && !teacherBusy.has(tKey)) {
                courseOccupied.add(cKey);
                teacherBusy.add(tKey);
                dayCount[day] += 1;
                remaining -= 1;
                placedForTeacher.push({
                  id: `slot-${normalizeSlotIdPart(course.id)}-${normalizeSlotIdPart(day)}-${block.index}`,
                  courseId: course.id,
                  day,
                  blockIndex: block.index,
                  subjectId: sub.id,
                  teacherName: teacher.fullName,
                  room: cleanStr(course.classroom, 80, 'Aula'),
                });
              }
            }
          }
        }

        if (remaining > 0) {
          unplacedHours.push({
            courseName: course.shortName || course.name,
            subjectName: sub.name,
            remaining,
          });
        }
      }

      const nextSchedule = [...preservedSlots, ...placedForTeacher];
      commitLocal((prev) => ({
        ...prev,
        schedule: nextSchedule,
      }));

      if (isTrustedCloudUser(firebaseUser)) {
        const uid = activeSchoolIdRef.current ?? firebaseUser!.uid;
        ensureSchoolRootDoc(uid, stateRef.current)
          .then(async () => {
            const existingSnap = await getDocs(
              query(
                collection(db, 'schools', uid, 'scheduleSlots'),
                where('ownerId', '==', uid),
                limit(1000)
              )
            );
            const existingIds = new Set(existingSnap.docs.map((d) => d.id));
            const newIds = new Set(placedForTeacher.map((s) => s.id));
            const ops: Array<
              | { kind: 'delete'; ref: ReturnType<typeof doc> }
              | { kind: 'update'; ref: ReturnType<typeof doc>; data: Record<string, unknown> }
              | { kind: 'set'; ref: ReturnType<typeof doc>; data: Record<string, unknown> }
            > = [];

            for (const oldId of removedSlotIds) {
              if (!newIds.has(oldId) && existingIds.has(oldId)) {
                ops.push({ kind: 'delete', ref: doc(db, 'schools', uid, 'scheduleSlots', oldId) });
              }
            }
            for (const sl of placedForTeacher) {
              const ref = doc(db, 'schools', uid, 'scheduleSlots', sl.id);
              if (existingIds.has(sl.id)) {
                ops.push({
                  kind: 'update',
                  ref,
                  data: {
                    day: sl.day,
                    blockIndex: sl.blockIndex,
                    subjectId: sl.subjectId,
                    teacherName: cleanStr(sl.teacherName, 120),
                    room: cleanStr(sl.room, 80, 'Aula'),
                    updatedAt: serverTimestamp(),
                  },
                });
              } else {
                ops.push({
                  kind: 'set',
                  ref,
                  data: {
                    courseId: sl.courseId,
                    day: sl.day,
                    blockIndex: sl.blockIndex,
                    subjectId: sl.subjectId,
                    teacherName: cleanStr(sl.teacherName, 120),
                    room: cleanStr(sl.room, 80, 'Aula'),
                    ownerId: uid,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                  },
                });
              }
            }

            for (let i = 0; i < ops.length; i += 350) {
              const batch = writeBatch(db);
              for (const op of ops.slice(i, i + 350)) {
                if (op.kind === 'delete') batch.delete(op.ref);
                else if (op.kind === 'update') batch.update(op.ref, op.data);
                else batch.set(op.ref, op.data);
              }
              await batch.commit();
            }
          })
          .catch((err) =>
            handleFirestoreError(err, OperationType.WRITE, `schools/${uid}/scheduleSlots`)
          );
      }

      return { placedCount: placedForTeacher.length, unplacedHours };
    },
    [commitLocal, firebaseUser, ensureSchoolRootDoc]
  );

  const updateScheduleSlot = useCallback(
    (courseId: string, day: DayOfWeek, blockIndex: number, subjectId: string | null) => {
      const slotId = `slot-${normalizeSlotIdPart(courseId)}-${normalizeSlotIdPart(day)}-${blockIndex}`;
      if (!subjectId) {
        deletedSlotIdsRef.current.add(slotId);
        commitLocal((prev) => ({
          ...prev,
          schedule: prev.schedule.filter(
            (s) => !(s.courseId === courseId && s.day === day && s.blockIndex === blockIndex)
          ),
        }));
        if (isTrustedCloudUser(firebaseUser)) {
          const uid = activeSchoolIdRef.current ?? firebaseUser!.uid;
          deleteDoc(doc(db, 'schools', uid, 'scheduleSlots', slotId)).catch(() => {});
        } else {
          enqueuePendingOp({
            op: 'delete',
            subName: 'scheduleSlots',
            docId: slotId,
            ts: Date.now(),
          });
        }
        return;
      }

      const prev = stateRef.current;
      const subject = prev.subjects.find((s) => s.id === subjectId);
      const course = prev.courses.find((c) => c.id === courseId);
      if (!subject || !course) return;

      deletedSlotIdsRef.current.delete(slotId);
      const newSlot: ScheduleSlot = {
        id: slotId,
        courseId,
        day,
        blockIndex,
        subjectId: subject.id,
        teacherName: subject.teacherName,
        room: course.classroom,
      };

      commitLocal((curr) => {
        const filtered = curr.schedule.filter(
          (s) => !(s.courseId === courseId && s.day === day && s.blockIndex === blockIndex)
        );
        const { events } = pushEvent(curr, {
          targetStudentId: 'all',
          courseId,
          category: 'horario',
          title: `Cambio de horario · ${course.name}`,
          detail: `${day} · ${subject.name} con ${subject.teacherName}.`,
        });
        return {
          ...curr,
          schedule: [...filtered, newSlot],
          realtimeEvents: events,
        };
      });

      writeCloudDoc('scheduleSlots', slotId, {
        courseId,
        day,
        blockIndex,
        subjectId: subject.id,
        teacherName: cleanStr(subject.teacherName, 120),
        room: cleanStr(course.classroom, 80),
      });
    },
    [commitLocal, firebaseUser, writeCloudDoc, enqueuePendingOp]
  );

  const createActivity = useCallback(
    (activity: Omit<Activity, 'id' | 'createdAt'>) => {
      const id = `act-${Date.now()}`;
      const now = new Date().toISOString().slice(0, 10);
      commitLocal((prev) => {
        const subject = prev.subjects.find((s) => s.id === activity.subjectId);
        const newAct: Activity = { ...activity, id, createdAt: now };
        writeCloudDoc('activities', id, {
          courseId: newAct.courseId,
          subjectId: newAct.subjectId,
          periodId: newAct.periodId,
          title: cleanStr(newAct.title, 180),
          description: cleanStr(newAct.description, 800),
          type: newAct.type,
          dueDate: cleanStr(newAct.dueDate, 10),
          maxScore: newAct.maxScore,
          published: newAct.published,
        });

        let nextEvents = prev.realtimeEvents;
        if (activity.published) {
          const pushed = pushEvent(prev, {
            targetStudentId: 'all',
            courseId: activity.courseId,
            category: 'tarea',
            title: `Nueva actividad en ${subject?.name ?? 'Asignatura'}`,
            detail: `${activity.title} · Fecha límite: ${activity.dueDate}`,
          });
          nextEvents = pushed.events;
          writeCloudDoc('realtimeEvents', pushed.newEvent.id, {
            targetStudentId: pushed.newEvent.targetStudentId,
            courseId: pushed.newEvent.courseId,
            category: pushed.newEvent.category,
            title: cleanStr(pushed.newEvent.title, 160),
            detail: cleanStr(pushed.newEvent.detail, 300),
          });
        }

        return {
          ...prev,
          activities: [newAct, ...prev.activities],
          realtimeEvents: nextEvents,
        };
      });
    },
    [commitLocal, writeCloudDoc]
  );

  const toggleActivityPublished = useCallback(
    (activityId: string) => {
      commitLocal((prev) => {
        const target = prev.activities.find((a) => a.id === activityId);
        if (target && cloudHasData) {
          writeCloudDoc('activities', activityId, { published: !target.published }, false);
        }
        return {
          ...prev,
          activities: prev.activities.map((a) =>
            a.id === activityId ? { ...a, published: !a.published } : a
          ),
        };
      });
    },
    [commitLocal, writeCloudDoc, cloudHasData]
  );

  const deleteActivity = useCallback(
    (activityId: string) => {
      commitLocal((prev) => {
        if (isTrustedCloudUser(firebaseUser)) {
          deleteDoc(doc(db, 'schools', activeSchoolIdRef.current ?? firebaseUser!.uid, 'activities', activityId)).catch(() => {});
        }
        return {
          ...prev,
          activities: prev.activities.filter((a) => a.id !== activityId),
          grades: prev.grades.filter((g) => g.activityId !== activityId),
        };
      });
    },
    [commitLocal, firebaseUser]
  );

  const upsertGrade = useCallback(
    (studentId: string, activityId: string, score: number | null, observation?: string) => {
      commitLocal((prev) => {
        const now = new Date().toISOString().slice(0, 10);
        const existingIdx = prev.grades.findIndex(
          (g) => g.studentId === studentId && g.activityId === activityId
        );
        const updatedGrades = [...prev.grades];
        const prevEntry = existingIdx >= 0 ? updatedGrades[existingIdx] : undefined;
        const nextEntry: GradeEntry = {
          studentId,
          activityId,
          score,
          observation: observation ?? prevEntry?.observation,
          submittedByStudent: prevEntry?.submittedByStudent,
          ...(prevEntry?.submissionEvidenceTxt
            ? { submissionEvidenceTxt: prevEntry.submissionEvidenceTxt }
            : {}),
          ...(prevEntry?.improvement ? { improvement: prevEntry.improvement } : {}),
          updatedAt: now,
        };

        if (existingIdx >= 0) {
          updatedGrades[existingIdx] = nextEntry;
        } else {
          updatedGrades.push(nextEntry);
        }

        const gradeDocId = `${studentId}_${activityId}`;
        writeCloudDoc('grades', gradeDocId, {
          studentId,
          activityId,
          score,
          ...(nextEntry.observation
            ? { observation: cleanStr(nextEntry.observation, 300) }
            : {}),
          ...(nextEntry.submittedByStudent !== undefined
            ? { submittedByStudent: nextEntry.submittedByStudent }
            : {}),
          ...(nextEntry.submissionEvidenceTxt
            ? { submissionEvidenceTxt: nextEntry.submissionEvidenceTxt.slice(0, 450000) }
            : {}),
        });

        const act = prev.activities.find((a) => a.id === activityId);
        const subj = prev.subjects.find((s) => s.id === act?.subjectId);
        let events = prev.realtimeEvents;
        if (score !== null && act) {
          const pushed = pushEvent(prev, {
            targetStudentId: studentId,
            courseId: act.courseId,
            category: 'nota',
            title: `Nota registrada en ${subj?.name ?? 'Materia'}`,
            detail: `${act.title}: ${score.toFixed(2)} / ${act.maxScore}`,
          });
          events = pushed.events;
          writeCloudDoc('realtimeEvents', pushed.newEvent.id, {
            targetStudentId: pushed.newEvent.targetStudentId,
            courseId: pushed.newEvent.courseId,
            category: pushed.newEvent.category,
            title: cleanStr(pushed.newEvent.title, 160),
            detail: cleanStr(pushed.newEvent.detail, 300),
          });
        }

        return {
          ...prev,
          grades: updatedGrades,
          realtimeEvents: events,
        };
      });
    },
    [commitLocal, writeCloudDoc]
  );

  const upsertGradeImprovement = useCallback(
    (
      studentId: string,
      activityId: string,
      improvement: GradeImprovementRecord,
      observation?: string
    ) => {
      commitLocal((prev) => {
        const now = new Date().toISOString().slice(0, 10);
        const existingIdx = prev.grades.findIndex(
          (g) => g.studentId === studentId && g.activityId === activityId
        );
        const updatedGrades = [...prev.grades];
        const prevEntry = existingIdx >= 0 ? updatedGrades[existingIdx] : undefined;
        const safeObs = cleanStr(
          observation ??
            `Mejora (${improvement.procedure}): Orig. ${improvement.originalScore.toFixed(2)} -> Final ${improvement.finalScore.toFixed(2)}`,
          300
        );
        const nextEntry: GradeEntry = {
          studentId,
          activityId,
          score: improvement.finalScore,
          observation: safeObs,
          submittedByStudent: prevEntry?.submittedByStudent,
          ...(prevEntry?.submissionEvidenceTxt
            ? { submissionEvidenceTxt: prevEntry.submissionEvidenceTxt }
            : {}),
          improvement,
          updatedAt: now,
        };

        if (existingIdx >= 0) {
          updatedGrades[existingIdx] = nextEntry;
        } else {
          updatedGrades.push(nextEntry);
        }

        const gradeDocId = `${studentId}_${activityId}`;
        writeCloudDoc('grades', gradeDocId, {
          studentId,
          activityId,
          score: improvement.finalScore,
          observation: safeObs,
          improvement: serializeImprovement(improvement),
          ...(nextEntry.submittedByStudent !== undefined
            ? { submittedByStudent: nextEntry.submittedByStudent }
            : {}),
          ...(nextEntry.submissionEvidenceTxt
            ? { submissionEvidenceTxt: nextEntry.submissionEvidenceTxt.slice(0, 450000) }
            : {}),
        });

        const act = prev.activities.find((a) => a.id === activityId);
        const subj = prev.subjects.find((s) => s.id === act?.subjectId);
        let events = prev.realtimeEvents;
        if (act) {
          const pushed = pushEvent(prev, {
            targetStudentId: studentId,
            courseId: act.courseId,
            category: 'nota',
            title: `Mejora registrada en ${subj?.name ?? 'Materia'}`,
            detail: `${act.title}: Orig. ${improvement.originalScore.toFixed(2)} -> Final ${improvement.finalScore.toFixed(2)} / ${act.maxScore}`,
          });
          events = pushed.events;
          writeCloudDoc('realtimeEvents', pushed.newEvent.id, {
            targetStudentId: pushed.newEvent.targetStudentId,
            courseId: pushed.newEvent.courseId,
            category: pushed.newEvent.category,
            title: cleanStr(pushed.newEvent.title, 160),
            detail: cleanStr(pushed.newEvent.detail, 300),
          });
        }

        return {
          ...prev,
          grades: updatedGrades,
          realtimeEvents: events,
        };
      });
    },
    [commitLocal, writeCloudDoc]
  );

  const toggleStudentSubmission = useCallback(
    (studentId: string, activityId: string) => {
      commitLocal((prev) => {
        const now = new Date().toISOString().slice(0, 10);
        const existingIdx = prev.grades.findIndex(
          (g) => g.studentId === studentId && g.activityId === activityId
        );
        const updatedGrades = [...prev.grades];
        let nextSubmitted = true;
        if (existingIdx >= 0) {
          nextSubmitted = !updatedGrades[existingIdx].submittedByStudent;
          updatedGrades[existingIdx] = {
            ...updatedGrades[existingIdx],
            submittedByStudent: nextSubmitted,
            updatedAt: now,
          };
        } else {
          updatedGrades.push({
            studentId,
            activityId,
            score: null,
            submittedByStudent: true,
            updatedAt: now,
          });
        }

        const entry = updatedGrades[existingIdx >= 0 ? existingIdx : updatedGrades.length - 1];
        writeCloudDoc('grades', `${studentId}_${activityId}`, {
          studentId,
          activityId,
          score: entry.score,
          submittedByStudent: nextSubmitted,
        });

        const act = prev.activities.find((a) => a.id === activityId);
        const student = prev.students.find((s) => s.id === studentId);
        let events = prev.realtimeEvents;
        if (nextSubmitted && act && student) {
          const pushed = pushEvent(prev, {
            targetStudentId: studentId,
            courseId: act.courseId,
            category: 'tarea',
            title: `Entrega enviada por estudiante`,
            detail: `${student.fullName} marcó como entregada "${act.title}".`,
          });
          events = pushed.events;
        }

        return {
          ...prev,
          grades: updatedGrades,
          realtimeEvents: events,
        };
      });
    },
    [commitLocal, writeCloudDoc]
  );

  const submitStudentEvidence = useCallback(
    (studentId: string, activityId: string, encryptedEvidenceTxt: string) => {
      const safeTxt = encryptedEvidenceTxt.slice(0, 450000);
      commitLocal((prev) => {
        const now = new Date().toISOString().slice(0, 10);
        const existingIdx = prev.grades.findIndex(
          (g) => g.studentId === studentId && g.activityId === activityId
        );
        const updatedGrades = [...prev.grades];
        const prevEntry = existingIdx >= 0 ? updatedGrades[existingIdx] : undefined;
        const nextEntry: GradeEntry = {
          studentId,
          activityId,
          score: prevEntry?.score ?? null,
          ...(prevEntry?.observation ? { observation: prevEntry.observation } : {}),
          submittedByStudent: true,
          submissionEvidenceTxt: safeTxt,
          ...(prevEntry?.improvement ? { improvement: prevEntry.improvement } : {}),
          updatedAt: now,
        };

        if (existingIdx >= 0) {
          updatedGrades[existingIdx] = nextEntry;
        } else {
          updatedGrades.push(nextEntry);
        }

        const safeDocId = normalizeSlotIdPart(`${studentId}_${activityId}`);
        if (isTrustedCloudUser(firebaseUser) && activeSchoolIdRef.current) {
          const uid = activeSchoolIdRef.current;
          const ref = doc(db, 'schools', uid, 'grades', safeDocId);
          pendingLocalWritesRef.current.set(`grades:${safeDocId}`, Date.now());
          void (async () => {
            try {
              const snap = await getDoc(ref);
              if (snap.exists()) {
                await updateDoc(ref, {
                  submittedByStudent: true,
                  submissionEvidenceTxt: safeTxt,
                  updatedAt: serverTimestamp(),
                });
              } else {
                await setDoc(ref, {
                  studentId,
                  activityId,
                  score: null,
                  submittedByStudent: true,
                  submissionEvidenceTxt: safeTxt,
                  ownerId: uid,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }
              removePendingOp('grades', safeDocId);
            } catch (err) {
              handleFirestoreError(err, OperationType.WRITE, `schools/${uid}/grades/${safeDocId}`);
            }
          })();
        } else {
          writeCloudDoc('grades', `${studentId}_${activityId}`, {
            studentId,
            activityId,
            score: nextEntry.score,
            ...(nextEntry.observation
              ? { observation: cleanStr(nextEntry.observation, 300) }
              : {}),
            submittedByStudent: true,
            submissionEvidenceTxt: safeTxt,
          });
        }

        const act = prev.activities.find((a) => a.id === activityId);
        const student = prev.students.find((s) => s.id === studentId);
        let events = prev.realtimeEvents;
        if (act && student) {
          const pushed = pushEvent(prev, {
            targetStudentId: studentId,
            courseId: act.courseId,
            category: 'tarea',
            title: `Evidencia entregada por estudiante`,
            detail: `${student.fullName} envió evidencia cifrada en "${act.title}".`,
          });
          events = pushed.events;
          writeCloudDoc('realtimeEvents', pushed.newEvent.id, {
            targetStudentId: pushed.newEvent.targetStudentId,
            courseId: pushed.newEvent.courseId,
            category: pushed.newEvent.category,
            title: cleanStr(pushed.newEvent.title, 160),
            detail: cleanStr(pushed.newEvent.detail, 300),
          });
        }

        return {
          ...prev,
          grades: updatedGrades,
          realtimeEvents: events,
        };
      });
    },
    [commitLocal, writeCloudDoc, firebaseUser, removePendingOp]
  );

  const markAttendance = useCallback(
    (
      courseId: string,
      studentId: string,
      date: string,
      status: AttendanceStatus,
      note?: string
    ) => {
      commitLocal((prev) => {
        const id = `att-${studentId}-${date}`;
        const existingIdx = prev.attendance.findIndex((r) => r.id === id);
        const nextRecord: AttendanceRecord = {
          id,
          courseId,
          studentId,
          date,
          status,
          note: note ?? (existingIdx >= 0 ? prev.attendance[existingIdx].note : undefined),
          justificationRequest:
            existingIdx >= 0 ? prev.attendance[existingIdx].justificationRequest : undefined,
          justificationStatus:
            existingIdx >= 0 ? prev.attendance[existingIdx].justificationStatus : undefined,
          updatedAt: new Date().toISOString(),
        };

        const nextAttendance = [...prev.attendance];
        if (existingIdx >= 0) {
          nextAttendance[existingIdx] = nextRecord;
        } else {
          nextAttendance.unshift(nextRecord);
        }

        writeCloudDoc('attendance', id, {
          courseId,
          studentId,
          date: cleanStr(date, 10),
          status,
          ...(nextRecord.note ? { note: cleanStr(nextRecord.note, 300) } : {}),
          ...(nextRecord.justificationRequest
            ? { justificationRequest: cleanStr(nextRecord.justificationRequest, 400) }
            : {}),
          ...(nextRecord.justificationStatus
            ? { justificationStatus: nextRecord.justificationStatus }
            : {}),
        });

        const statusLabels: Record<AttendanceStatus, string> = {
          presente: 'Asistencia confirmada (Presente)',
          atraso: 'Atraso registrado',
          justificada: 'Falta justificada',
          injustificada: 'Falta injustificada registrada',
        };

        const pushed = pushEvent(prev, {
          targetStudentId: studentId,
          courseId,
          category: 'asistencia',
          title: statusLabels[status],
          detail: `Fecha ${date}${note ? ` · ${note}` : ''}`,
        });

        return {
          ...prev,
          attendance: nextAttendance,
          realtimeEvents: pushed.events,
        };
      });
    },
    [commitLocal, writeCloudDoc]
  );

  const markCourseAllPresent = useCallback(
    (courseId: string, date: string) => {
      commitLocal((prev) => {
        const courseStudents = prev.students.filter((s) => s.courseId === courseId);
        const nextAttendance = [...prev.attendance];
        for (const student of courseStudents) {
          const id = `att-${student.id}-${date}`;
          const idx = nextAttendance.findIndex((r) => r.id === id);
          const rec: AttendanceRecord = {
            id,
            courseId,
            studentId: student.id,
            date,
            status: 'presente',
            updatedAt: new Date().toISOString(),
          };
          if (idx >= 0) {
            nextAttendance[idx] = {
              ...nextAttendance[idx],
              status: 'presente',
              updatedAt: rec.updatedAt,
            };
          } else {
            nextAttendance.unshift(rec);
          }
          writeCloudDoc('attendance', id, {
            courseId,
            studentId: student.id,
            date: cleanStr(date, 10),
            status: 'presente',
          });
        }
        const pushed = pushEvent(prev, {
          targetStudentId: 'all',
          courseId,
          category: 'asistencia',
          title: 'Asistencia diaria registrada',
          detail: `Nómina completa marcada como Presente (${date}).`,
        });
        return {
          ...prev,
          attendance: nextAttendance,
          realtimeEvents: pushed.events,
        };
      });
    },
    [commitLocal, writeCloudDoc]
  );

  const submitParentJustification = useCallback(
    (courseId: string, studentId: string, date: string, justificationText: string) => {
      commitLocal((prev) => {
        const id = `att-${studentId}-${date}`;
        const existingIdx = prev.attendance.findIndex((r) => r.id === id);
        const nextAttendance = [...prev.attendance];
        const base: AttendanceRecord =
          existingIdx >= 0
            ? nextAttendance[existingIdx]
            : {
                id,
                courseId,
                studentId,
                date,
                status: 'injustificada',
                updatedAt: new Date().toISOString(),
              };
        const updated: AttendanceRecord = {
          ...base,
          justificationRequest: justificationText,
          justificationStatus: 'pendiente',
          updatedAt: new Date().toISOString(),
        };
        if (existingIdx >= 0) {
          nextAttendance[existingIdx] = updated;
        } else {
          nextAttendance.unshift(updated);
        }

        writeCloudDoc('attendance', id, {
          courseId,
          studentId,
          date: cleanStr(date, 10),
          status: updated.status,
          justificationRequest: cleanStr(justificationText, 400),
          justificationStatus: 'pendiente',
        });

        const student = prev.students.find((s) => s.id === studentId);
        const pushed = pushEvent(prev, {
          targetStudentId: studentId,
          courseId,
          category: 'justificacion',
          title: 'Justificación enviada por representante',
          detail: `${student?.fullName ?? 'Estudiante'} (${date}): "${justificationText}"`,
        });

        return {
          ...prev,
          attendance: nextAttendance,
          realtimeEvents: pushed.events,
        };
      });
    },
    [commitLocal, writeCloudDoc]
  );

  const approveJustification = useCallback(
    (recordId: string) => {
      commitLocal((prev) => {
        const target = prev.attendance.find((r) => r.id === recordId);
        if (!target) return prev;
        const nextNote = target.justificationRequest
          ? `Justificada: ${target.justificationRequest}`
          : target.note;

        writeCloudDoc('attendance', recordId, {
          courseId: target.courseId,
          studentId: target.studentId,
          date: target.date,
          status: 'justificada',
          justificationStatus: 'aprobada',
          ...(target.justificationRequest
            ? { justificationRequest: cleanStr(target.justificationRequest, 400) }
            : {}),
          ...(nextNote ? { note: cleanStr(nextNote, 300) } : {}),
        });

        const pushed = pushEvent(prev, {
          targetStudentId: target.studentId,
          courseId: target.courseId,
          category: 'asistencia',
          title: 'Justificación aprobada por Inspección',
          detail: `Registro del ${target.date} actualizado a Falta Justificada.`,
        });

        return {
          ...prev,
          attendance: prev.attendance.map((r) =>
            r.id === recordId
              ? {
                  ...r,
                  status: 'justificada',
                  justificationStatus: 'aprobada',
                  note: nextNote,
                  updatedAt: new Date().toISOString(),
                }
              : r
          ),
          realtimeEvents: pushed.events,
        };
      });
    },
    [commitLocal, writeCloudDoc]
  );

  const upsertEarlyAlert = useCallback(
    (alertCase: EarlyAlertCase) => {
      const now = new Date().toISOString().slice(0, 10);
      const nextCase: EarlyAlertCase = {
        ...alertCase,
        id: normalizeSlotIdPart(alertCase.id || `alert-${Date.now()}`),
        updatedAt: now,
      };
      commitLocal((prev) => {
        const list = prev.earlyAlerts ?? [];
        const exists = list.some((item) => item.id === nextCase.id);
        const nextList = exists
          ? list.map((item) => (item.id === nextCase.id ? nextCase : item))
          : [nextCase, ...list];

        writeCloudDoc('earlyAlerts', nextCase.id, serializeEarlyAlert(nextCase));

        return {
          ...prev,
          earlyAlerts: nextList,
        };
      });
    },
    [commitLocal, writeCloudDoc]
  );

  const deleteEarlyAlert = useCallback(
    (alertId: string) => {
      const safeId = normalizeSlotIdPart(alertId);
      commitLocal((prev) => {
        if (firebaseUser?.emailVerified && !isMemberViewRef.current) {
          const alertSchoolId = activeSchoolIdRef.current ?? firebaseUser.uid;
          deleteDoc(doc(db, 'schools', alertSchoolId, 'earlyAlerts', safeId)).catch((err) =>
            handleFirestoreError(
              err,
              OperationType.DELETE,
              `schools/${alertSchoolId}/earlyAlerts/${safeId}`
            )
          );
        }
        return {
          ...prev,
          earlyAlerts: (prev.earlyAlerts ?? []).filter((a) => a.id !== alertId && a.id !== safeId),
        };
      });
    },
    [commitLocal, firebaseUser]
  );

  const notifyEarlyAlertRecipient = useCallback(
    (
      alertId: string,
      recipient: 'estudiante' | 'representante' | 'ambos',
      actorName = 'Docente Responsable'
    ): EarlyAlertNotificationLog | null => {
      const ts = formatEcuadorTimestamp(new Date());
      const currentTarget = (stateRef.current.earlyAlerts ?? []).find((a) => a.id === alertId);
      if (!currentTarget) return null;

      const student = stateRef.current.students.find((s) => s.id === currentTarget.studentId);
      const subject = stateRef.current.subjects.find((s) => s.id === currentTarget.subjectId);
      const momentLabel =
        currentTarget.moment === 'formativa_continua'
          ? 'Durante trimestre (formativa)'
          : 'Cierre / sumativa';

      const recipientLabel =
        recipient === 'estudiante'
          ? `Estudiante: ${student?.fullName ?? 'Estudiante'}`
          : recipient === 'representante'
            ? `Representante: ${student?.guardianName ?? currentTarget.guardianNameCI}`
            : `Estudiante y Representante (${student?.guardianName ?? 'PPFF'})`;

      const channel =
        recipient === 'estudiante'
          ? 'Portal Estudiantil · Aula'
          : recipient === 'representante'
            ? 'App Familiar · Correo/WhatsApp'
            : 'Portal Estudiantil + App Familiar';

      const logEntry: EarlyAlertNotificationLog = {
        id: `nlog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        recipient,
        recipientLabel,
        dayOfWeek: ts.dayOfWeek,
        date: ts.date,
        time: ts.time,
        isoTimestamp: ts.isoTimestamp,
        channel,
        detail: `${currentTarget.alertNumber} · ${subject?.name ?? 'Asignatura'} · Nota ${currentTarget.initialScore.toFixed(2)} (${momentLabel})`,
        actorName: cleanStr(actorName, 120, 'Docente Responsable'),
      };

      commitLocal((prev) => {
        const list = prev.earlyAlerts ?? [];
        const target = list.find((a) => a.id === alertId);
        if (!target) return prev;

        const nextNotifStudent =
          recipient === 'estudiante' || recipient === 'ambos' ? true : target.notifStudent;
        const nextNotifGuardian =
          recipient === 'representante' || recipient === 'ambos' ? true : target.notifGuardian;
        const nextLogs = [logEntry, ...(target.notificationLogs ?? [])].slice(0, 30);

        const updatedCase: EarlyAlertCase = {
          ...target,
          notifStudent: nextNotifStudent,
          notifGuardian: nextNotifGuardian,
          ppffNotifFinal:
            nextNotifGuardian
              ? `Notificado ${ts.dayOfWeek} ${ts.date} ${ts.time}`
              : target.ppffNotifFinal,
          notificationLogs: nextLogs,
          updatedAt: ts.isoTimestamp.slice(0, 10),
        };

        writeCloudDoc('earlyAlerts', updatedCase.id, serializeEarlyAlert(updatedCase));

        const pushed = pushEvent(prev, {
          targetStudentId: target.studentId,
          courseId: target.courseId,
          category: 'alerta',
          title: `Notificación RAT (${recipientLabel.split(':')[0]}) · ${subject?.name ?? 'Asignatura'}`,
          detail: `${ts.dayOfWeek} ${ts.date} a las ${ts.time} · ${student?.fullName ?? 'Estudiante'} · Nota ${target.initialScore.toFixed(2)} (${momentLabel}).`,
        });

        writeCloudDoc('realtimeEvents', pushed.newEvent.id, {
          targetStudentId: pushed.newEvent.targetStudentId,
          courseId: pushed.newEvent.courseId,
          category: pushed.newEvent.category,
          title: cleanStr(pushed.newEvent.title, 160),
          detail: cleanStr(pushed.newEvent.detail, 300),
        });

        return {
          ...prev,
          earlyAlerts: list.map((a) => (a.id === alertId ? updatedCase : a)),
          realtimeEvents: pushed.events,
        };
      });

      return logEntry;
    },
    [commitLocal, writeCloudDoc]
  );

  const notifyGuardianEarlyAlert = useCallback(
    (alertId: string) => {
      notifyEarlyAlertRecipient(alertId, 'representante');
    },
    [notifyEarlyAlertRecipient]
  );

  const signEarlyAlertDigitally = useCallback(
    async (
      alertId: string,
      signerName: string,
      signerCedula: string,
      signerRole: string
    ): Promise<EarlyAlertDigitalSignature | null> => {
      const target = (stateRef.current.earlyAlerts ?? []).find((a) => a.id === alertId);
      if (!target) return null;

      const ts = formatEcuadorTimestamp(new Date());
      const student = stateRef.current.students.find((s) => s.id === target.studentId);
      const subject = stateRef.current.subjects.find((s) => s.id === target.subjectId);
      const cleanName = cleanStr(signerName, 140, 'Docente Responsable');
      const cleanCedula = cleanStr(signerCedula, 20, '0000000000');
      const cleanRole = cleanStr(signerRole, 100, 'Docente');

      const canonical = [
        'ANDES-COLLEGE-RAT',
        target.alertNumber,
        student?.code ?? target.studentId,
        subject?.shortCode ?? target.subjectId,
        cleanName,
        cleanCedula,
        ts.dayOfWeek,
        ts.date,
        ts.time,
        ts.isoTimestamp,
      ].join('|');

      const shaHex = await computeSha256Hex(canonical);
      const verificationCode = `RAT-${shaHex.slice(0, 8)}-${shaHex.slice(8, 16)}`;
      const qrPayload = cleanStr(
        [
          'UE ANDES COLLEGE | ACTA RAT LEGAL',
          `FOLIO: ${target.alertNumber}`,
          `EST: ${student?.fullName ?? target.studentId}`,
          `ASIG: ${subject?.name ?? target.subjectId}`,
          `FIRMA: ${cleanName} (CI ${cleanCedula})`,
          `CARGO: ${cleanRole}`,
          `ACCION: ${ts.dayOfWeek} ${ts.date} ${ts.time}`,
          `SELLO-SHA256: ${verificationCode}`,
        ].join('\n'),
        600
      );

      const signature: EarlyAlertDigitalSignature = {
        signerName: cleanName,
        signerCedula: cleanCedula,
        signerRole: cleanRole,
        signedDayOfWeek: ts.dayOfWeek,
        signedDate: ts.date,
        signedTime: ts.time,
        signedAtIso: ts.isoTimestamp,
        verificationCode,
        qrPayload,
      };

      commitLocal((prev) => {
        const list = prev.earlyAlerts ?? [];
        const current = list.find((a) => a.id === alertId);
        if (!current) return prev;
        const updatedCase: EarlyAlertCase = {
          ...current,
          digitalSignature: signature,
          updatedAt: ts.isoTimestamp.slice(0, 10),
        };
        writeCloudDoc('earlyAlerts', updatedCase.id, serializeEarlyAlert(updatedCase));
        return {
          ...prev,
          earlyAlerts: list.map((a) => (a.id === alertId ? updatedCase : a)),
        };
      });

      return signature;
    },
    [commitLocal, writeCloudDoc]
  );

  const emitEarlyAlertReportAndSyncGrade = useCallback(
    (
      alertId: string,
      reinforcementScoreOverride?: number,
      mieeModeOverride?: MieeReinforcementMode,
      actorName = 'Docente Responsable'
    ): EarlyAlertCase | null => {
      const prevSnapshot = stateRef.current;
      const target = (prevSnapshot.earlyAlerts ?? []).find((a) => a.id === alertId);
      if (!target) return null;

      const rawReinf =
        reinforcementScoreOverride !== undefined
          ? reinforcementScoreOverride
          : target.reinforcementScore;
      if (rawReinf === null || rawReinf === undefined || Number.isNaN(Number(rawReinf))) {
        return null;
      }

      const reinfScore = truncateToTwoDecimals(Math.max(0.01, Math.min(10, Number(rawReinf))));
      const mieeMode: MieeReinforcementMode =
        mieeModeOverride ??
        target.mieeMode ??
        prevSnapshot.evaluationModel.mieeReinforcementMode ??
        'insumo_adicional';

      const calc = computeEarlyAlertFinalScore(target.initialScore, reinfScore, target.evalOrigin);
      const ts = formatEcuadorTimestamp(new Date());
      const nowDate = ts.isoTimestamp.slice(0, 10);

      const linkedAct = target.activityId
        ? prevSnapshot.activities.find((a) => a.id === target.activityId)
        : undefined;
      const targetType: ActivityType =
        linkedAct?.type ??
        (target.moment === 'cierre_sumativa' && !target.activityId ? 'examen' : 'tarea');
      const validDueDate = /^\d{4}-\d{2}-\d{2}$/.test(linkedAct?.dueDate ?? '')
        ? linkedAct!.dueDate
        : /^\d{4}-\d{2}-\d{2}$/.test(target.endDate)
          ? target.endDate
          : nowDate;

      const ratActId = normalizeSlotIdPart(`act-rat-${target.id}`);
      const simulation = computeRatBlockSimulation({
        studentId: target.studentId,
        subjectId: target.subjectId,
        periodId: target.periodId,
        activityType: targetType,
        targetActivityId: target.activityId,
        ratActivityId: ratActId,
        initialScore: target.initialScore,
        reinforcementScore: reinfScore,
        evalOrigin: target.evalOrigin,
        mieeMode,
        activities: prevSnapshot.activities,
        grades: prevSnapshot.grades,
        scaleMax: prevSnapshot.evaluationModel.scaleMax,
      });

      const useDirectExistingAct =
        mieeMode === 'promedio_insumo_tope_7' && Boolean(target.activityId);
      const syncedActivityId = useDirectExistingAct
        ? normalizeSlotIdPart(target.activityId!)
        : ratActId;
      const placedScore =
        mieeMode === 'insumo_adicional' ? reinfScore : (calc.finalScore ?? reinfScore);
      const obsForGradebook =
        mieeMode === 'insumo_adicional'
          ? cleanStr(
              `Refuerzo RAT ${target.alertNumber} · Nota inicial ${target.initialScore.toFixed(2)} respaldada intacta`,
              300
            )
          : cleanStr(
              `Nota inicial respaldada: ${target.initialScore.toFixed(2)} | Refuerzo: ${reinfScore.toFixed(2)} -> Tope ${calc.capApplied.toFixed(2)} (${target.alertNumber})`,
              300
            );

      const newRatActivity: Activity | null = !useDirectExistingAct
        ? {
            id: ratActId,
            courseId: target.courseId,
            subjectId: target.subjectId,
            periodId: target.periodId,
            title: cleanStr(`Refuerzo RAT: ${target.activityTitle || target.alertNumber}`, 180),
            description: cleanStr(
              `Insumo de refuerzo pedagógico (${target.alertNumber} · Respaldo nota inicial ${target.initialScore.toFixed(2)} intacta · AM 082-A Art. 10)`,
              800
            ),
            type: targetType,
            dueDate: validDueDate,
            maxScore: 10,
            published: true,
            createdAt: nowDate,
          }
        : null;

      const student = prevSnapshot.students.find((s) => s.id === target.studentId);
      const course = prevSnapshot.courses.find((c) => c.id === target.courseId);
      const subject = prevSnapshot.subjects.find((s) => s.id === target.subjectId);

      const reportEmittedAt = cleanStr(`${ts.dayOfWeek} ${ts.date} ${ts.time}`, 40);
      const gradebookSyncSummary = cleanStr(simulation.summaryText, 300);

      const autoReportText =
        (target.consolidatedReport ?? '').trim().length > 0
          ? target.consolidatedReport
          : cleanStr(
              `En el mes de ${target.reportMonth}, en la asignatura de ${subject?.name ?? 'Asignatura'} (${course?.name ?? 'Curso'}), el estudiante ${student?.fullName ?? target.studentId} registró una calificación inicial de ${target.initialScore.toFixed(2)}/10 (${target.activityTitle || 'evaluación'}) que activó la Ruta de Alerta Temprana (${target.alertNumber}). Tras ejecutar el refuerzo pedagógico DUA, obtuvo ${reinfScore.toFixed(2)}/10. ${gradebookSyncSummary} Emitido el ${reportEmittedAt} por ${actorName}.`,
              2000
            );

      const updatedCase: EarlyAlertCase = {
        ...target,
        reinforcementScore: reinfScore,
        finalScore: calc.finalScore,
        mieeMode,
        syncedActivityId,
        gradebookSyncSummary,
        reportEmittedAt,
        obsNota:
          (target.obsNota ?? '').trim().length > 0
            ? target.obsNota
            : cleanStr(
                `${mieeMode === 'insumo_adicional' ? '5.º Insumo RAT' : 'Promedio Tope 7,00'}: ${placedScore.toFixed(2)} (Resp. ${target.initialScore.toFixed(2)})`,
                120
              ),
        consolidatedReport: autoReportText,
        updatedAt: nowDate,
      };

      commitLocal((prev) => {
        let nextActivities = prev.activities;
        if (newRatActivity) {
          const existsAct = prev.activities.some((a) => a.id === newRatActivity.id);
          nextActivities = existsAct
            ? prev.activities.map((a) =>
                a.id === newRatActivity.id ? { ...a, title: newRatActivity.title, type: newRatActivity.type, dueDate: newRatActivity.dueDate, published: true } : a
              )
            : [...prev.activities, newRatActivity];

          writeCloudDoc('activities', newRatActivity.id, {
            courseId: newRatActivity.courseId,
            subjectId: newRatActivity.subjectId,
            periodId: newRatActivity.periodId,
            title: cleanStr(newRatActivity.title, 180),
            description: cleanStr(newRatActivity.description, 800),
            type: newRatActivity.type,
            dueDate: validDueDate,
            maxScore: 10,
            published: true,
          });
        }

        const existingGradeIdx = prev.grades.findIndex(
          (g) => g.studentId === target.studentId && g.activityId === syncedActivityId
        );
        const nextGrades = [...prev.grades];
        const prevEntry = existingGradeIdx >= 0 ? nextGrades[existingGradeIdx] : undefined;
        const nextGradeEntry: GradeEntry = {
          studentId: target.studentId,
          activityId: syncedActivityId,
          score: placedScore,
          observation: obsForGradebook,
          submittedByStudent: prevEntry?.submittedByStudent,
          ...(prevEntry?.submissionEvidenceTxt
            ? { submissionEvidenceTxt: prevEntry.submissionEvidenceTxt }
            : {}),
          updatedAt: nowDate,
        };
        if (existingGradeIdx >= 0) {
          nextGrades[existingGradeIdx] = nextGradeEntry;
        } else {
          nextGrades.push(nextGradeEntry);
        }

        writeCloudDoc('grades', `${target.studentId}_${syncedActivityId}`, {
          studentId: target.studentId,
          activityId: syncedActivityId,
          score: placedScore,
          observation: obsForGradebook,
          ...(nextGradeEntry.submittedByStudent !== undefined
            ? { submittedByStudent: nextGradeEntry.submittedByStudent }
            : {}),
          ...(nextGradeEntry.submissionEvidenceTxt
            ? { submissionEvidenceTxt: nextGradeEntry.submissionEvidenceTxt.slice(0, 450000) }
            : {}),
        });

        writeCloudDoc('earlyAlerts', updatedCase.id, serializeEarlyAlert(updatedCase));

        const pushed = pushEvent(prev, {
          targetStudentId: target.studentId,
          courseId: target.courseId,
          category: 'nota',
          title: cleanStr(
            `Informe RAT emitido · ${subject?.name ?? 'Materia'} (${placedScore.toFixed(2)}/10)`,
            160
          ),
          detail: cleanStr(
            `${student?.fullName ?? 'Estudiante'}: Refuerzo ${reinfScore.toFixed(2)}/10 registrado en Libro de Notas (${mieeMode === 'insumo_adicional' ? 'Insumo adicional RAT' : 'Promedio Tope 7,00'}). Respaldo inicial ${target.initialScore.toFixed(2)} conservado.`,
            300
          ),
        });

        writeCloudDoc('realtimeEvents', pushed.newEvent.id, {
          targetStudentId: pushed.newEvent.targetStudentId,
          courseId: pushed.newEvent.courseId,
          category: pushed.newEvent.category,
          title: cleanStr(pushed.newEvent.title, 160),
          detail: cleanStr(pushed.newEvent.detail, 300),
        });

        return {
          ...prev,
          activities: nextActivities,
          grades: nextGrades,
          earlyAlerts: (prev.earlyAlerts ?? []).map((a) =>
            a.id === updatedCase.id ? updatedCase : a
          ),
          realtimeEvents: pushed.events,
        };
      });

      return updatedCase;
    },
    [commitLocal, writeCloudDoc]
  );

  const applyEarlyAlertScoreToGrade = useCallback(
    (alertId: string) => {
      emitEarlyAlertReportAndSyncGrade(alertId);
    },
    [emitEarlyAlertReportAndSyncGrade]
  );

  const clearSchedule = useCallback(() => {
    clearScheduleGuardUntilRef.current = Date.now() + 5000;
    commitLocal((prev) => ({
      ...prev,
      schedule: [],
    }));
    if (firebaseUser?.emailVerified && !isMemberViewRef.current) {
      const uid = activeSchoolIdRef.current ?? firebaseUser.uid;
      getDocs(
        query(
          collection(db, 'schools', uid, 'scheduleSlots'),
          where('ownerId', '==', uid),
          limit(1000)
        )
      )
        .then(async (snap) => {
          if (snap.empty) return;
          for (let i = 0; i < snap.docs.length; i += 350) {
            const batch = writeBatch(db);
            for (const d of snap.docs.slice(i, i + 350)) {
              batch.delete(d.ref);
            }
            await batch.commit();
          }
        })
        .catch((err) =>
          handleFirestoreError(err, OperationType.DELETE, `schools/${uid}/scheduleSlots`)
        );
    }
  }, [commitLocal, firebaseUser]);

  const importBackupState = useCallback(
    (payload: unknown) => {
      if (!payload || typeof payload !== 'object') {
        return { ok: false, message: 'El archivo seleccionado no es un respaldo válido.' };
      }
      const raw = payload as Record<string, unknown>;
      const candidate =
        raw.data && typeof raw.data === 'object'
          ? (raw.data as Record<string, unknown>)
          : raw;

      const rawTeachers = Array.isArray(candidate.teachers)
        ? (candidate.teachers as TeacherProfile[])
        : null;
      const rawCourses = Array.isArray(candidate.courses)
        ? (candidate.courses as Course[])
        : null;
      const rawSubjects = Array.isArray(candidate.subjects)
        ? (candidate.subjects as Subject[])
        : null;

      if (!rawTeachers || !rawCourses || !rawSubjects) {
        return {
          ok: false,
          message:
            'El respaldo no contiene las listas requeridas de docentes, cursos y asignaturas.',
        };
      }

      const validTeachers = rawTeachers
        .filter((t) => t && typeof t === 'object' && typeof t.fullName === 'string' && typeof t.cedula === 'string')
        .map((t) => ({
          ...t,
          id: cleanStr(t.id, 120) || `tch-${cleanStr(t.cedula, 10)}`,
          cedula: cleanStr(t.cedula, 10),
          password: (t.password || t.cedula || '').trim(),
          roles: Array.isArray(t.roles) && t.roles.length > 0 ? t.roles : (['docente'] as TeacherProfile['roles']),
        }));

      const { teachers: mergedTeachers } = mergeMandatoryTeachers(validTeachers);
      const validCourses = rawCourses.filter(
        (c) => c && typeof c === 'object' && typeof c.id === 'string' && typeof c.name === 'string'
      );
      const validSubjects = rawSubjects.filter(
        (s) => s && typeof s === 'object' && typeof s.id === 'string' && typeof s.courseId === 'string'
      );
      const validSchedule = Array.isArray(candidate.schedule)
        ? (candidate.schedule as ScheduleSlot[]).filter(
            (sl) => sl && typeof sl === 'object' && typeof sl.courseId === 'string' && typeof sl.subjectId === 'string'
          )
        : [];

      deletedSubjectIdsRef.current.clear();
      deletedSlotIdsRef.current.clear();

      commitLocal((prev) => ({
        ...prev,
        institutionName:
          typeof candidate.institutionName === 'string' && candidate.institutionName.trim().length >= 2
            ? cleanStr(candidate.institutionName, 160, DEFAULT_SCHOOL_NAME)
            : prev.institutionName,
        academicYear:
          typeof candidate.academicYear === 'string' && candidate.academicYear.trim().length >= 4
            ? cleanStr(candidate.academicYear, 32, prev.academicYear)
            : prev.academicYear,
        activePeriodId:
          typeof candidate.activePeriodId === 'string' && candidate.activePeriodId.trim()
            ? cleanStr(candidate.activePeriodId, 64, prev.activePeriodId)
            : prev.activePeriodId,
        periods:
          Array.isArray(candidate.periods) && candidate.periods.length > 0
            ? (candidate.periods as SchoolState['periods']).slice(0, 6)
            : prev.periods,
        evaluationModel:
          candidate.evaluationModel && typeof candidate.evaluationModel === 'object'
            ? (candidate.evaluationModel as EvaluationModel)
            : prev.evaluationModel,
        mieeConfig:
          candidate.mieeConfig && typeof candidate.mieeConfig === 'object'
            ? (candidate.mieeConfig as MieeConfig)
            : prev.mieeConfig,
        teachers: mergedTeachers,
        courses: validCourses.length > 0 ? validCourses : prev.courses,
        subjects: validSubjects,
        schedule: validSchedule,
        students: Array.isArray(candidate.students)
          ? (candidate.students as Student[])
          : prev.students,
        activities: Array.isArray(candidate.activities)
          ? (candidate.activities as Activity[])
          : prev.activities,
        grades: Array.isArray(candidate.grades)
          ? (candidate.grades as GradeEntry[])
          : prev.grades,
        attendance: Array.isArray(candidate.attendance)
          ? (candidate.attendance as AttendanceRecord[])
          : prev.attendance,
        earlyAlerts: Array.isArray(candidate.earlyAlerts)
          ? (candidate.earlyAlerts as EarlyAlertCase[])
          : prev.earlyAlerts,
      }));

      if (isTrustedCloudUser(firebaseUser)) {
        window.setTimeout(() => {
          void syncInitialDataToFirestore();
        }, 0);
      }

      return {
        ok: true,
        message: isTrustedCloudUser(firebaseUser)
          ? `Respaldo cargado y guardándose automáticamente en la nube: ${mergedTeachers.length} docentes, ${validSubjects.length} asignaciones y ${validSchedule.length} bloques.`
          : `Respaldo cargado localmente: ${mergedTeachers.length} docentes, ${validSubjects.length} asignaciones y ${validSchedule.length} bloques. Conecta la Nube para sincronizar automáticamente.`,
        counts: {
          teachers: mergedTeachers.length,
          subjects: validSubjects.length,
          courses: validCourses.length,
          schedule: validSchedule.length,
        },
      };
    },
    [commitLocal, firebaseUser, syncInitialDataToFirestore]
  );

  const provisionTeacherAccess = useCallback(
    async (
      teachersList?: TeacherProfile[],
      options?: { force?: boolean }
    ): Promise<{
      provisioned: number;
      alreadyActive: number;
      failed: number;
      operationNotAllowed: boolean;
    }> => {
      if (!firebaseUser?.emailVerified || !activeSchoolId || isMemberViewRef.current) {
        return { provisioned: 0, alreadyActive: 0, failed: 0, operationNotAllowed: false };
      }
      const force = Boolean(options?.force);
      if (force) {
        emailPasswordDisabledRef.current = false;
        setEmailPasswordDisabled(false);
      } else if (emailPasswordDisabledRef.current) {
        return { provisioned: 0, alreadyActive: 0, failed: 0, operationNotAllowed: true };
      }

      const sourceTeachers = teachersList ?? stateRef.current.teachers;
      const existingByEmail = new Map<string, SchoolMemberRecord>(
        schoolMembersRef.current.map((m) => [m.email.toLowerCase(), m])
      );

      let provisioned = 0;
      let alreadyActive = 0;
      let failed = 0;
      let operationNotAllowed = false;
      let lastErrMsg: string | null = null;

      setCedulaAccessProvisioning(true);
      setCedulaProvisionError(null);
      try {
        await ensureSchoolRootDoc(activeSchoolId, stateRef.current);

        for (let idx = 0; idx < sourceTeachers.length; idx += 1) {
          const t = sourceTeachers[idx];
          const cleanCedula = (t.cedula ?? '').replace(/\D/g, '').slice(0, 10);
          if (cleanCedula.length !== 10) continue;

          const synthEmail = buildCedulaAuthEmail(cleanCedula).toLowerCase();
          const targetPass = (t.password || cleanCedula).trim();
          const attemptKey = `${activeSchoolId}:${cleanCedula}:${targetPass}`;
          const existingMember = existingByEmail.get(synthEmail);

          if (!force && existingMember?.active && attemptedProvisionKeysRef.current.has(attemptKey)) {
            alreadyActive += 1;
            continue;
          }
          if (!force && existingMember?.active && targetPass === cleanCedula) {
            attemptedProvisionKeysRef.current.add(attemptKey);
            alreadyActive += 1;
            continue;
          }
          if (!force && attemptedProvisionKeysRef.current.has(attemptKey)) {
            continue;
          }

          if (sourceTeachers.length > 1 && idx > 0) {
            await new Promise((resolve) => window.setTimeout(resolve, 120));
          }

          const primaryRole: UserRole =
            t.roles.find((r) => r === 'coordinador' || r === 'rector' || r === 'secretaria') ??
            t.roles[0] ??
            'docente';

          try {
            const { uid: memberUid, email: normalizedEmail } = await provisionCedulaAuthAccount(
              cleanCedula,
              targetPass
            );
            const memberRef: DocumentReference<DocumentData> = doc(
              db,
              'schools',
              activeSchoolId,
              'members',
              memberUid
            );
            const lookupRef: DocumentReference<DocumentData> = doc(
              db,
              'userMemberships',
              memberUid
            );
            const [memberSnap, lookupSnap]: [
              DocumentSnapshot<DocumentData>,
              DocumentSnapshot<DocumentData>,
            ] = await Promise.all([getDoc(memberRef), getDoc(lookupRef)]);

            const memberData = memberSnap.exists() ? memberSnap.data() : null;
            const lookupData = lookupSnap.exists() ? lookupSnap.data() : null;

            const needsMemberWrite =
              !memberData ||
              memberData.active !== true ||
              memberData.role !== primaryRole ||
              memberData.cedula !== cleanCedula;
            const needsLookupWrite =
              !lookupData ||
              lookupData.active !== true ||
              lookupData.role !== primaryRole ||
              lookupData.cedula !== cleanCedula ||
              lookupData.schoolId !== activeSchoolId;

            if (needsMemberWrite || needsLookupWrite) {
              const lookupSchoolMismatch =
                lookupSnap.exists() && lookupData?.schoolId !== activeSchoolId;
              if (lookupSchoolMismatch) {
                await deleteDoc(lookupRef);
              }

              const batch = writeBatch(db);
              if (memberSnap.exists()) {
                batch.update(memberRef, {
                  email: normalizedEmail,
                  cedula: cleanCedula,
                  role: primaryRole,
                  active: true,
                  updatedAt: serverTimestamp(),
                });
              } else {
                batch.set(memberRef, {
                  uid: memberUid,
                  email: normalizedEmail,
                  cedula: cleanCedula,
                  role: primaryRole,
                  active: true,
                  ownerId: activeSchoolId,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }

              if (lookupSnap.exists() && !lookupSchoolMismatch) {
                batch.update(lookupRef, {
                  cedula: cleanCedula,
                  role: primaryRole,
                  active: true,
                  updatedAt: serverTimestamp(),
                });
              } else {
                batch.set(lookupRef, {
                  schoolId: activeSchoolId,
                  cedula: cleanCedula,
                  role: primaryRole,
                  active: true,
                  ownerId: activeSchoolId,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }
              await batch.commit();
              attemptedProvisionKeysRef.current.add(attemptKey);
              forceProvisionCedulasRef.current.delete(cleanCedula);
              provisioned += 1;
            } else {
              attemptedProvisionKeysRef.current.add(attemptKey);
              forceProvisionCedulasRef.current.delete(cleanCedula);
              alreadyActive += 1;
            }
          } catch (err) {
            const code = (err as { code?: string })?.code ?? '';
            if (code === 'auth/operation-not-allowed') {
              operationNotAllowed = true;
              emailPasswordDisabledRef.current = true;
              setEmailPasswordDisabled(true);
              attemptedProvisionKeysRef.current.delete(attemptKey);
              break;
            }
            attemptedProvisionKeysRef.current.delete(attemptKey);
            failed += 1;
            lastErrMsg =
              code === 'auth/too-many-requests'
                ? 'Firebase limitó temporalmente las solicitudes. Espera unos segundos y pulsa "Accesos Cédula".'
                : err instanceof Error
                  ? `Error activando cédula ${cleanCedula}: ${err.message}`
                  : `No se pudo activar la cédula ${cleanCedula}.`;
            console.warn('No se pudo activar acceso por cédula para', cleanCedula, err);
          }
        }
      } catch (outerErr) {
        failed += 1;
        lastErrMsg =
          outerErr instanceof Error
            ? outerErr.message
            : 'No se pudo inicializar el documento escolar para activar cédulas.';
      } finally {
        setCedulaProvisionFailedCount(failed);
        setCedulaProvisionError(lastErrMsg);
        setCedulaAccessProvisioning(false);
      }

      return { provisioned, alreadyActive, failed, operationNotAllowed };
    },
    [firebaseUser, activeSchoolId, ensureSchoolRootDoc]
  );

  // Auto-retry teacher provisioning when returning to tab if Email/Password was previously disabled
  useEffect(() => {
    if (!emailPasswordDisabled || !firebaseUser?.emailVerified || !activeSchoolId || isSchoolMemberView) {
      return;
    }
    const handleFocusRetry = () => {
      if (document.visibilityState === 'hidden') return;
      emailPasswordDisabledRef.current = false;
      setEmailPasswordDisabled(false);
      void provisionTeacherAccess(undefined, { force: true });
    };
    window.addEventListener('focus', handleFocusRetry);
    document.addEventListener('visibilitychange', handleFocusRetry);
    return () => {
      window.removeEventListener('focus', handleFocusRetry);
      document.removeEventListener('visibilitychange', handleFocusRetry);
    };
  }, [emailPasswordDisabled, firebaseUser, activeSchoolId, isSchoolMemberView, provisionTeacherAccess]);

  // Automatically provision cloud cédula access for any missing teacher when Coordinación/Admin is connected
  useEffect(() => {
    if (
      !authReady ||
      !membershipReady ||
      !schoolMembersLoaded ||
      !firebaseUser?.emailVerified ||
      !activeSchoolId ||
      isSchoolMemberView ||
      emailPasswordDisabledRef.current
    ) {
      return;
    }

    const activeCedulaEmails = new Set(
      schoolMembers.filter((m) => m.active).map((m) => m.email.toLowerCase())
    );
    const pendingTeachers = state.teachers.filter((t) => {
      const cleanCedula = (t.cedula ?? '').replace(/\D/g, '').slice(0, 10);
      if (cleanCedula.length !== 10) return false;
      if (forceProvisionCedulasRef.current.has(cleanCedula)) return true;
      const synthEmail = buildCedulaAuthEmail(cleanCedula).toLowerCase();
      const targetPass = (t.password || cleanCedula).trim();
      const key = `${activeSchoolId}:${cleanCedula}:${targetPass}`;
      return !activeCedulaEmails.has(synthEmail) && !attemptedProvisionKeysRef.current.has(key);
    });

    if (pendingTeachers.length === 0) return;

    const hasForced = pendingTeachers.some((t) =>
      forceProvisionCedulasRef.current.has((t.cedula ?? '').replace(/\D/g, '').slice(0, 10))
    );
    const timer = window.setTimeout(() => {
      void provisionTeacherAccess(pendingTeachers, hasForced ? { force: true } : undefined);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [
    authReady,
    membershipReady,
    schoolMembersLoaded,
    firebaseUser,
    activeSchoolId,
    isSchoolMemberView,
    schoolMembers,
    state.teachers,
    provisionTeacherAccess,
  ]);

  const provisionStudentAccess = useCallback(
    async (
      studentsList?: Student[],
      options?: { force?: boolean }
    ): Promise<{
      provisioned: number;
      alreadyActive: number;
      failed: number;
      operationNotAllowed: boolean;
    }> => {
      const canProvisionAsManager =
        isTrustedCloudUser(firebaseUser) &&
        Boolean(activeSchoolId) &&
        (!isMemberViewRef.current || canManageDirectoryRef.current);
      if (!canProvisionAsManager || !activeSchoolId) {
        return { provisioned: 0, alreadyActive: 0, failed: 0, operationNotAllowed: false };
      }

      const force = Boolean(options?.force);
      if (force) {
        emailPasswordDisabledRef.current = false;
        setEmailPasswordDisabled(false);
      } else if (emailPasswordDisabledRef.current) {
        return { provisioned: 0, alreadyActive: 0, failed: 0, operationNotAllowed: true };
      }

      const teacherCedulas = new Set(
        stateRef.current.teachers
          .map((t) => (t.cedula ?? '').replace(/\D/g, '').slice(0, 10))
          .filter((c) => c.length === 10)
      );
      const sourceStudents = (studentsList ?? stateRef.current.students).filter((s) => {
        const cleanC = (s.cedula ?? '').replace(/\D/g, '').slice(0, 10);
        return cleanC.length === 10;
      });
      if (sourceStudents.length === 0) {
        return { provisioned: 0, alreadyActive: 0, failed: 0, operationNotAllowed: false };
      }

      const existingByEmail = new Map<string, SchoolMemberRecord>(
        schoolMembersRef.current.map((m) => [m.email.toLowerCase(), m])
      );

      let provisioned = 0;
      let alreadyActive = 0;
      let failed = 0;
      let operationNotAllowed = false;
      let lastErrMsg: string | null = null;

      setStudentAccessProvisioning(true);
      setStudentProvisionError(null);
      try {
        if (!isMemberViewRef.current) {
          await ensureSchoolRootDoc(activeSchoolId, stateRef.current);
        }

        for (let idx = 0; idx < sourceStudents.length; idx += 1) {
          const stu = sourceStudents[idx];
          const cleanCedula = (stu.cedula ?? '').replace(/\D/g, '').slice(0, 10);
          if (cleanCedula.length !== 10) continue;

          if (teacherCedulas.has(cleanCedula)) {
            failed += 1;
            lastErrMsg = `La cédula ${cleanCedula} ya pertenece a un docente/autoridad.`;
            continue;
          }

          const synthEmail = buildCedulaAuthEmail(cleanCedula).toLowerCase();
          const targetPass = (stu.password || cleanCedula).trim();
          const attemptKey = `${activeSchoolId}:${cleanCedula}:${targetPass}:${stu.id}:${stu.courseId}`;
          const existingMember = existingByEmail.get(synthEmail);

          if (
            !force &&
            existingMember?.active &&
            existingMember.role === 'estudiante' &&
            existingMember.studentId === stu.id &&
            existingMember.courseId === stu.courseId &&
            attemptedStudentProvisionKeysRef.current.has(attemptKey)
          ) {
            alreadyActive += 1;
            continue;
          }
          if (!force && attemptedStudentProvisionKeysRef.current.has(attemptKey)) {
            continue;
          }

          if (sourceStudents.length > 1 && idx > 0) {
            await new Promise((resolve) => window.setTimeout(resolve, 120));
          }

          try {
            const { uid: memberUid, email: normalizedEmail } = await provisionCedulaAuthAccount(
              cleanCedula,
              targetPass
            );
            const memberRef: DocumentReference<DocumentData> = doc(
              db,
              'schools',
              activeSchoolId,
              'members',
              memberUid
            );
            const lookupRef: DocumentReference<DocumentData> = doc(
              db,
              'userMemberships',
              memberUid
            );
            const [memberSnap, lookupSnap]: [
              DocumentSnapshot<DocumentData>,
              DocumentSnapshot<DocumentData>,
            ] = await Promise.all([getDoc(memberRef), getDoc(lookupRef)]);

            const memberData = memberSnap.exists() ? memberSnap.data() : null;
            const lookupData = lookupSnap.exists() ? lookupSnap.data() : null;

            const needsMemberWrite =
              !memberData ||
              memberData.active !== true ||
              memberData.role !== 'estudiante' ||
              memberData.cedula !== cleanCedula ||
              memberData.studentId !== stu.id ||
              memberData.courseId !== stu.courseId;
            const needsLookupWrite =
              !lookupData ||
              lookupData.active !== true ||
              lookupData.role !== 'estudiante' ||
              lookupData.cedula !== cleanCedula ||
              lookupData.studentId !== stu.id ||
              lookupData.courseId !== stu.courseId ||
              lookupData.schoolId !== activeSchoolId;

            if (needsMemberWrite || needsLookupWrite) {
              const lookupSchoolMismatch =
                lookupSnap.exists() && lookupData?.schoolId !== activeSchoolId;
              if (lookupSchoolMismatch) {
                await deleteDoc(lookupRef);
              }

              const batch = writeBatch(db);
              if (memberSnap.exists()) {
                batch.update(memberRef, {
                  email: normalizedEmail,
                  cedula: cleanCedula,
                  role: 'estudiante',
                  studentId: stu.id,
                  courseId: stu.courseId,
                  active: true,
                  updatedAt: serverTimestamp(),
                });
              } else {
                batch.set(memberRef, {
                  uid: memberUid,
                  email: normalizedEmail,
                  cedula: cleanCedula,
                  role: 'estudiante',
                  studentId: stu.id,
                  courseId: stu.courseId,
                  active: true,
                  ownerId: activeSchoolId,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }

              if (lookupSnap.exists() && !lookupSchoolMismatch) {
                batch.update(lookupRef, {
                  cedula: cleanCedula,
                  role: 'estudiante',
                  studentId: stu.id,
                  courseId: stu.courseId,
                  active: true,
                  updatedAt: serverTimestamp(),
                });
              } else {
                batch.set(lookupRef, {
                  schoolId: activeSchoolId,
                  cedula: cleanCedula,
                  role: 'estudiante',
                  studentId: stu.id,
                  courseId: stu.courseId,
                  active: true,
                  ownerId: activeSchoolId,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }
              await batch.commit();
              attemptedStudentProvisionKeysRef.current.add(attemptKey);
              provisioned += 1;
            } else {
              attemptedStudentProvisionKeysRef.current.add(attemptKey);
              alreadyActive += 1;
            }
          } catch (err) {
            const code = (err as { code?: string })?.code ?? '';
            if (code === 'auth/operation-not-allowed') {
              operationNotAllowed = true;
              emailPasswordDisabledRef.current = true;
              setEmailPasswordDisabled(true);
              attemptedStudentProvisionKeysRef.current.delete(attemptKey);
              break;
            }
            attemptedStudentProvisionKeysRef.current.delete(attemptKey);
            failed += 1;
            lastErrMsg =
              code === 'auth/too-many-requests'
                ? 'Firebase limitó temporalmente las solicitudes. Espera unos segundos y reintenta.'
                : err instanceof Error
                  ? `Error activando alumno C.I. ${cleanCedula}: ${err.message}`
                  : `No se pudo activar la cédula estudiantil ${cleanCedula}.`;
          }
        }
      } catch (outerErr) {
        failed += 1;
        lastErrMsg =
          outerErr instanceof Error
            ? outerErr.message
            : 'No se pudo inicializar el acceso estudiantil en la nube.';
      } finally {
        setStudentProvisionFailedCount(failed);
        setStudentProvisionError(lastErrMsg);
        setStudentAccessProvisioning(false);
      }

      return { provisioned, alreadyActive, failed, operationNotAllowed };
    },
    [firebaseUser, activeSchoolId, ensureSchoolRootDoc]
  );

  const signInWithCedulaCloud = useCallback(
    async (
      rawCedula: string,
      rawPassword: string
    ): Promise<{
      teacher: TeacherProfile | null;
      student?: Student | null;
      role?: UserRole;
      mode: 'cloud' | 'local';
      error?: string;
    }> => {
      const cleanCedula = rawCedula.replace(/\D/g, '').slice(0, 10);
      const cleanPass = rawPassword.trim();
      if (!/^\d{10}$/.test(cleanCedula)) {
        return {
          teacher: null,
          mode: 'local',
          error: 'Ingresa un número de cédula válido de 10 dígitos.',
        };
      }
      if (!cleanPass) {
        return {
          teacher: null,
          mode: 'local',
          error: 'Ingresa tu contraseña institucional.',
        };
      }

      const findLocalMatch = (): TeacherProfile | null =>
        stateRef.current.teachers.find((t) => {
          const storedCedula = (t.cedula ?? '').trim();
          const storedPass = (t.password || t.cedula || '').trim();
          return storedCedula === cleanCedula && storedPass === cleanPass;
        }) ?? null;

      const findLocalStudentMatch = (): Student | null =>
        stateRef.current.students.find((s) => {
          const storedCedula = (s.cedula ?? '').trim();
          const storedPass = (s.password || s.cedula || '').trim();
          return storedCedula === cleanCedula && storedPass === cleanPass;
        }) ?? null;

      // Keep verified Admin/Owner cloud session intact if already active in this browser
      const currentAuthUser = auth.currentUser;
      if (currentAuthUser?.emailVerified && !isCedulaAuthUser(currentAuthUser)) {
        const localMatch = findLocalMatch();
        if (localMatch) {
          return { teacher: localMatch, mode: 'cloud' };
        }
        const localStuMatch = findLocalStudentMatch();
        if (localStuMatch) {
          return {
            teacher: null,
            student: localStuMatch,
            role: 'estudiante',
            mode: 'cloud',
          };
        }
        return {
          teacher: null,
          mode: 'cloud',
          error: 'Número de cédula o clave incorrectos. Verifica tus credenciales.',
        };
      }

      const isOffline =
        typeof navigator !== 'undefined' && navigator.onLine === false;

      if (isOffline) {
        const localFallback = findLocalMatch();
        if (localFallback) {
          setLocalSaveWarning(
            'Sin conexión a internet: mostrando los datos guardados en este dispositivo.'
          );
          return { teacher: localFallback, mode: 'local' };
        }
        const localStuFallback = findLocalStudentMatch();
        if (localStuFallback) {
          setLocalSaveWarning(
            'Sin conexión a internet: mostrando los datos guardados en este dispositivo.'
          );
          return {
            teacher: null,
            student: localStuFallback,
            role: 'estudiante',
            mode: 'local',
          };
        }
        return {
          teacher: null,
          mode: 'local',
          error: 'Sin conexión a internet para validar tu sesión en la nube.',
        };
      }

      try {
        const user = await signInWithCedulaCredentials(cleanCedula, cleanPass);
        const memSnap = await getDoc(doc(db, 'userMemberships', user.uid));
        if (!memSnap.exists()) {
          await signOutFirebase().catch(() => {});
          return {
            teacher: null,
            mode: 'local',
            error:
              'Tu acceso en la nube aún no está vinculado a la institución. Pide a Coordinación o Secretaría activar tu cédula en la nube.',
          };
        }
        const memData = memSnap.data() as {
          schoolId?: string;
          active?: boolean;
          role?: UserRole;
          studentId?: string;
          courseId?: string;
        };
        if (memData.active !== true || !memData.schoolId) {
          await signOutFirebase().catch(() => {});
          return {
            teacher: null,
            mode: 'local',
            error: 'Tu acceso institucional ha sido suspendido. Consulta con Autoridades o Secretaría.',
          };
        }

        const targetSchoolId = memData.schoolId;
        const memberSelfSnap = await getDoc(
          doc(db, 'schools', targetSchoolId, 'members', user.uid)
        );
        if (!memberSelfSnap.exists() || memberSelfSnap.data()?.active !== true) {
          await signOutFirebase().catch(() => {});
          return {
            teacher: null,
            mode: 'local',
            error: `Tu usuario aún no figura activo en la institución (${targetSchoolId.slice(0, 6)}…). Pide a Autoridades activar tu acceso por cédula.`,
          };
        }

        const tagRead = <T,>(pathLabel: string, p: Promise<T>): Promise<T> =>
          p.catch((err) => {
            if (err && typeof err === 'object') {
              (err as { failedPath?: string }).failedPath = pathLabel;
            }
            throw err;
          });

        // Student-scoped login flow: strictly reads ONLY own course, student doc, and course/student records
        if (memData.role === 'estudiante') {
          const selfMemberData = memberSelfSnap.data() as {
            studentId?: string;
            courseId?: string;
          };
          const stuId = (selfMemberData.studentId || memData.studentId || '').trim();
          const crsId = (selfMemberData.courseId || memData.courseId || '').trim();
          if (!stuId || !crsId) {
            await signOutFirebase().catch(() => {});
            return {
              teacher: null,
              mode: 'local',
              error:
                'Tu perfil estudiantil no tiene un curso asignado. Pide a Secretaría editar tu ficha y volver a activar el acceso.',
            };
          }

          const [
            rootSnap,
            courseSnap,
            studentSnap,
            subjectsSnap,
            slotsSnap,
            activitiesSnap,
            gradesSnap,
            attendanceSnap,
            eventsSnap,
            cronogramaSnap,
            avisosSnap,
          ] = await Promise.all([
            tagRead(`schools/${targetSchoolId}`, getDoc(doc(db, 'schools', targetSchoolId))),
            tagRead(
              `schools/${targetSchoolId}/courses/${crsId}`,
              getDoc(doc(db, 'schools', targetSchoolId, 'courses', crsId))
            ),
            tagRead(
              `schools/${targetSchoolId}/students/${stuId}`,
              getDoc(doc(db, 'schools', targetSchoolId, 'students', stuId))
            ),
            tagRead(
              `schools/${targetSchoolId}/subjects`,
              getDocs(
                query(
                  collection(db, 'schools', targetSchoolId, 'subjects'),
                  where('courseId', '==', crsId),
                  limit(80)
                )
              )
            ),
            tagRead(
              `schools/${targetSchoolId}/scheduleSlots`,
              getDocs(
                query(
                  collection(db, 'schools', targetSchoolId, 'scheduleSlots'),
                  where('courseId', '==', crsId),
                  limit(200)
                )
              )
            ),
            tagRead(
              `schools/${targetSchoolId}/activities`,
              getDocs(
                query(
                  collection(db, 'schools', targetSchoolId, 'activities'),
                  where('courseId', '==', crsId),
                  limit(300)
                )
              )
            ),
            tagRead(
              `schools/${targetSchoolId}/grades`,
              getDocs(
                query(
                  collection(db, 'schools', targetSchoolId, 'grades'),
                  where('studentId', '==', stuId),
                  limit(500)
                )
              )
            ),
            tagRead(
              `schools/${targetSchoolId}/attendance`,
              getDocs(
                query(
                  collection(db, 'schools', targetSchoolId, 'attendance'),
                  where('studentId', '==', stuId),
                  limit(300)
                )
              )
            ),
            tagRead(
              `schools/${targetSchoolId}/realtimeEvents`,
              getDocs(
                query(
                  collection(db, 'schools', targetSchoolId, 'realtimeEvents'),
                  where('targetStudentId', '==', stuId),
                  limit(35)
                )
              )
            ),
            getDoc(doc(db, 'schools', targetSchoolId, 'institutionalData', 'cronograma')).catch(
              () => null
            ),
            getDoc(doc(db, 'schools', targetSchoolId, 'institutionalData', 'avisos')).catch(
              () => null
            ),
          ]);

          if (cronogramaSnap?.exists()) {
            const payload = (cronogramaSnap.data() as { payload?: string }).payload;
            if (typeof payload === 'string' && payload.length >= 2) {
              try {
                window.localStorage.setItem('khipuescolar_cronograma_v1', payload);
              } catch {
                // ignore
              }
            }
          }
          if (avisosSnap?.exists()) {
            const payload = (avisosSnap.data() as { payload?: string }).payload;
            if (typeof payload === 'string' && payload.length >= 2) {
              try {
                window.localStorage.setItem('khipuescolar_avisos_secretaria_v1', payload);
              } catch {
                // ignore
              }
            }
          }

          const cloudStudent: Student = studentSnap.exists()
            ? ({ id: studentSnap.id, ...(studentSnap.data() as Omit<Student, 'id'>) } as Student)
            : {
                id: stuId,
                code: `EST-${cleanCedula.slice(-4)}`,
                cedula: cleanCedula,
                fullName: `Estudiante ${cleanCedula}`,
                courseId: crsId,
                guardianName: 'Representante Legal',
                guardianRelation: 'Representante',
                guardianPhone: '099 000 0000',
                guardianEmail: 'familia@correo.ec',
              };

          const cloudCourse: Course[] = courseSnap.exists()
            ? [{ id: courseSnap.id, ...(courseSnap.data() as Omit<Course, 'id'>) } as Course]
            : [];
          const cloudSubjects = subjectsSnap.docs.map(
            (d) => ({ id: d.id, ...(d.data() as Omit<Subject, 'id'>) }) as Subject
          );
          const cloudSlots = slotsSnap.docs.map(
            (d) => ({ id: d.id, ...(d.data() as Omit<ScheduleSlot, 'id'>) }) as ScheduleSlot
          );
          const cloudActivities = activitiesSnap.docs.map(
            (d) => ({ id: d.id, ...(d.data() as Omit<Activity, 'id'>) }) as Activity
          );
          const cloudGrades = gradesSnap.docs.map((d) => d.data() as GradeEntry);
          const cloudAttendance = attendanceSnap.docs.map(
            (d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) }) as AttendanceRecord
          );
          const cloudEvents = eventsSnap.docs.map(
            (d) => ({ id: d.id, ...(d.data() as Omit<RealtimeEvent, 'id'>) }) as RealtimeEvent
          );

          commitLocal((prev) => {
            const rootData = rootSnap.exists() ? (rootSnap.data() as Record<string, unknown>) : null;
            const rawEvalModel =
              (rootData?.evaluationModel as EvaluationModel | undefined) ?? prev.evaluationModel;
            const rawInstName =
              (rootData?.institutionName as string | undefined) ?? prev.institutionName;
            const normalizedInstName =
              !rawInstName || rawInstName === LEGACY_SCHOOL_NAME ? DEFAULT_SCHOOL_NAME : rawInstName;
            return {
              ...prev,
              institutionName: normalizedInstName,
              academicYear: (rootData?.academicYear as string | undefined) ?? prev.academicYear,
              activePeriodId: (rootData?.activePeriodId as string | undefined) ?? prev.activePeriodId,
              evaluationModel: {
                ...rawEvalModel,
                mieeReinforcementMode: rawEvalModel?.mieeReinforcementMode ?? 'insumo_adicional',
              },
              mieeConfig:
                (rootData?.mieeConfig as MieeConfig | undefined) ??
                prev.mieeConfig ??
                DEFAULT_ANDES_MIEE_CONFIG,
              periods: Array.isArray(rootData?.periods)
                ? (rootData.periods as SchoolState['periods'])
                : prev.periods,
              teachers: [],
              courses: cloudCourse.length > 0 ? cloudCourse : prev.courses.filter((c) => c.id === crsId),
              subjects: cloudSubjects,
              students: [cloudStudent],
              schedule: cloudSlots,
              activities: cloudActivities,
              grades: cloudGrades,
              attendance: cloudAttendance,
              realtimeEvents: cloudEvents,
              earlyAlerts: [],
            };
          });

          setLocalSaveWarning(null);
          setActiveSchoolId(targetSchoolId);
          setIsSchoolMemberView(true);
          setMemberRole('estudiante');
          setMemberStudentId(stuId);
          setMemberCourseId(crsId);
          setMembershipReady(true);
          setCloudHasData(true);

          return {
            teacher: null,
            student: cloudStudent,
            role: 'estudiante',
            mode: 'cloud',
          };
        }

        const [
          rootSnap,
          teachersSnap,
          coursesSnap,
          subjectsSnap,
          studentsSnap,
          slotsSnap,
          activitiesSnap,
          gradesSnap,
          attendanceSnap,
          alertsSnap,
          cronogramaSnap,
          avisosSnap,
        ] = await Promise.all([
          tagRead(`schools/${targetSchoolId}`, getDoc(doc(db, 'schools', targetSchoolId))),
          tagRead(
            `schools/${targetSchoolId}/teachers`,
            getDocs(
              query(
                collection(db, 'schools', targetSchoolId, 'teachers'),
                where('ownerId', '==', targetSchoolId),
                limit(200)
              )
            )
          ),
          tagRead(
            `schools/${targetSchoolId}/courses`,
            getDocs(
              query(
                collection(db, 'schools', targetSchoolId, 'courses'),
                where('ownerId', '==', targetSchoolId),
                limit(100)
              )
            )
          ),
          tagRead(
            `schools/${targetSchoolId}/subjects`,
            getDocs(
              query(
                collection(db, 'schools', targetSchoolId, 'subjects'),
                where('ownerId', '==', targetSchoolId),
                limit(350)
              )
            )
          ),
          tagRead(
            `schools/${targetSchoolId}/students`,
            getDocs(
              query(
                collection(db, 'schools', targetSchoolId, 'students'),
                where('ownerId', '==', targetSchoolId),
                limit(500)
              )
            )
          ),
          tagRead(
            `schools/${targetSchoolId}/scheduleSlots`,
            getDocs(
              query(
                collection(db, 'schools', targetSchoolId, 'scheduleSlots'),
                where('ownerId', '==', targetSchoolId),
                limit(1000)
              )
            )
          ),
          tagRead(
            `schools/${targetSchoolId}/activities`,
            getDocs(
              query(
                collection(db, 'schools', targetSchoolId, 'activities'),
                where('ownerId', '==', targetSchoolId),
                limit(500)
              )
            )
          ),
          tagRead(
            `schools/${targetSchoolId}/grades`,
            getDocs(
              query(
                collection(db, 'schools', targetSchoolId, 'grades'),
                where('ownerId', '==', targetSchoolId),
                limit(2000)
              )
            )
          ),
          tagRead(
            `schools/${targetSchoolId}/attendance`,
            getDocs(
              query(
                collection(db, 'schools', targetSchoolId, 'attendance'),
                where('ownerId', '==', targetSchoolId),
                limit(1000)
              )
            )
          ),
          tagRead(
            `schools/${targetSchoolId}/earlyAlerts`,
            getDocs(
              query(
                collection(db, 'schools', targetSchoolId, 'earlyAlerts'),
                where('ownerId', '==', targetSchoolId),
                limit(200)
              )
            )
          ),
          getDoc(doc(db, 'schools', targetSchoolId, 'institutionalData', 'cronograma')).catch(
            () => null
          ),
          getDoc(doc(db, 'schools', targetSchoolId, 'institutionalData', 'avisos')).catch(
            () => null
          ),
        ]);

        if (cronogramaSnap?.exists()) {
          const payload = (cronogramaSnap.data() as { payload?: string }).payload;
          if (typeof payload === 'string' && payload.length >= 2) {
            try {
              window.localStorage.setItem('khipuescolar_cronograma_v1', payload);
            } catch {
              // ignore storage error
            }
          }
        }
        if (avisosSnap?.exists()) {
          const payload = (avisosSnap.data() as { payload?: string }).payload;
          if (typeof payload === 'string' && payload.length >= 2) {
            try {
              window.localStorage.setItem('khipuescolar_avisos_secretaria_v1', payload);
            } catch {
              // ignore storage error
            }
          }
        }

        const cloudTeachers = teachersSnap.docs.map((d) => {
          const tData = d.data() as TeacherProfile;
          const tc = (tData.cedula ?? '').trim();
          return {
            ...tData,
            id: d.id,
            cedula: tc,
            password: tc === cleanCedula ? cleanPass : (tData.password || tc).trim(),
          };
        });
        const { teachers: mergedTeachers } = mergeMandatoryTeachers(cloudTeachers);

        const cloudCourses = coursesSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Course, 'id'>) }) as Course)
          .sort((a, b) => a.order - b.order);
        const cloudSubjects = subjectsSnap.docs.map(
          (d) => ({ id: d.id, ...(d.data() as Omit<Subject, 'id'>) }) as Subject
        );
        const cloudStudents = studentsSnap.docs.map(
          (d) => ({ id: d.id, ...(d.data() as Omit<Student, 'id'>) }) as Student
        );
        const cloudSlots = slotsSnap.docs.map(
          (d) => ({ id: d.id, ...(d.data() as Omit<ScheduleSlot, 'id'>) }) as ScheduleSlot
        );
        const cloudActivities = activitiesSnap.docs.map(
          (d) => ({ id: d.id, ...(d.data() as Omit<Activity, 'id'>) }) as Activity
        );
        const cloudGrades = gradesSnap.docs.map((d) => d.data() as GradeEntry);
        const cloudAttendance = attendanceSnap.docs.map(
          (d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) }) as AttendanceRecord
        );
        const cloudAlerts = alertsSnap.docs.map((d) => {
          const raw = d.data() as Record<string, unknown>;
          const rawUpdated = raw.updatedAt;
          const updatedAt =
            rawUpdated &&
            typeof rawUpdated === 'object' &&
            typeof (rawUpdated as { toDate?: unknown }).toDate === 'function'
              ? (rawUpdated as { toDate: () => Date }).toDate().toISOString().slice(0, 10)
              : typeof rawUpdated === 'string'
                ? rawUpdated
                : new Date().toISOString().slice(0, 10);
          return { ...raw, id: d.id, updatedAt } as EarlyAlertCase;
        });

        commitLocal((prev) => {
          const rootData = rootSnap.exists() ? (rootSnap.data() as Record<string, unknown>) : null;
          const rawEvalModel =
            (rootData?.evaluationModel as EvaluationModel | undefined) ?? prev.evaluationModel;
          const rawInstName =
            (rootData?.institutionName as string | undefined) ?? prev.institutionName;
          const normalizedInstName =
            !rawInstName || rawInstName === LEGACY_SCHOOL_NAME ? DEFAULT_SCHOOL_NAME : rawInstName;
          return {
            ...prev,
            institutionName: normalizedInstName,
            academicYear: (rootData?.academicYear as string | undefined) ?? prev.academicYear,
            activePeriodId: (rootData?.activePeriodId as string | undefined) ?? prev.activePeriodId,
            evaluationModel: {
              ...rawEvalModel,
              mieeReinforcementMode: rawEvalModel?.mieeReinforcementMode ?? 'insumo_adicional',
            },
            mieeConfig:
              (rootData?.mieeConfig as MieeConfig | undefined) ??
              prev.mieeConfig ??
              DEFAULT_ANDES_MIEE_CONFIG,
            periods: Array.isArray(rootData?.periods)
              ? (rootData.periods as SchoolState['periods'])
              : prev.periods,
            teachers: mergedTeachers,
            courses: cloudCourses.length > 0 ? cloudCourses : prev.courses,
            subjects: cloudSubjects.length > 0 ? cloudSubjects : prev.subjects,
            students: cloudStudents.length > 0 ? cloudStudents : prev.students,
            schedule: cloudSlots,
            activities: cloudActivities,
            grades: cloudGrades,
            attendance: cloudAttendance,
            earlyAlerts: cloudAlerts,
          };
        });

        setLocalSaveWarning(null);
        setActiveSchoolId(targetSchoolId);
        setIsSchoolMemberView(true);
        setMemberRole(memData.role ?? 'docente');
        setMemberStudentId(null);
        setMemberCourseId(null);
        setMembershipReady(true);
        setCloudHasData(true);

        const matchedTeacher =
          mergedTeachers.find((t) => (t.cedula ?? '').trim() === cleanCedula) ?? null;

        if (!matchedTeacher) {
          return {
            teacher: {
              id: `tch-${cleanCedula}`,
              cedula: cleanCedula,
              password: cleanPass,
              fullName: `Docente ${cleanCedula}`,
              title: 'Docente Institucional',
              specialty: 'Educación General',
              roles: [memData.role ?? 'docente'],
            },
            mode: 'cloud',
          };
        }
        return { teacher: matchedTeacher, mode: 'cloud' };
      } catch (err) {
        const code = (err as { code?: string })?.code ?? '';
        if (code === 'auth/operation-not-allowed') {
          return {
            teacher: null,
            mode: 'local',
            error:
              'El acceso directo por cédula requiere habilitar "Correo electrónico/contraseña" una sola vez en Firebase Console y activar las cédulas desde Coordinación.',
          };
        }
        if (code === 'auth/network-request-failed') {
          const localFallback = findLocalMatch();
          if (localFallback) {
            setLocalSaveWarning(
              'Sin conexión a internet: mostrando datos guardados localmente en este dispositivo.'
            );
            return { teacher: localFallback, mode: 'local' };
          }
          const localStuFallback = findLocalStudentMatch();
          if (localStuFallback) {
            setLocalSaveWarning(
              'Sin conexión a internet: mostrando datos guardados localmente en este dispositivo.'
            );
            return {
              teacher: null,
              student: localStuFallback,
              role: 'estudiante',
              mode: 'local',
            };
          }
          return {
            teacher: null,
            mode: 'local',
            error: 'Sin conexión a internet para validar tu sesión en la nube.',
          };
        }
        if (code === 'auth/too-many-requests') {
          return {
            teacher: null,
            mode: 'local',
            error: 'Demasiados intentos seguidos. Espera un minuto antes de intentar nuevamente.',
          };
        }
        if (
          code === 'auth/user-not-found' ||
          code === 'auth/invalid-credential' ||
          code === 'auth/wrong-password'
        ) {
          return {
            teacher: null,
            mode: 'local',
            error:
              'Tu acceso en la nube con cédula aún no está activo o la contraseña no coincide. Pide a Coordinación o Autoridades activar tu acceso por cédula.',
          };
        }
        const failedPath = (err as { failedPath?: string })?.failedPath;
        await signOutFirebase().catch(() => {});
        return {
          teacher: null,
          mode: 'local',
          error:
            code === 'permission-denied'
              ? failedPath
                ? `Firebase rechazó la lectura en "${failedPath}" (permission-denied). Pide a Autoridades verificar tu acceso activo.`
                : 'Firebase rechazó la lectura de tus datos escolares (permission-denied). Pide a Coordinación verificar tu estado activo.'
              : `No se pudo descargar tu jornada desde Firebase (${code || 'error de sincronización'}). Intenta nuevamente.`,
        };
      }
    },
    [commitLocal]
  );

  const resetDemoData = useCallback(() => {
    persistLocalAndBroadcast(INITIAL_SCHOOL_STATE);
    setState(INITIAL_SCHOOL_STATE);
  }, [persistLocalAndBroadcast]);

  return (
    <SchoolContext.Provider
      value={{
        state,
        lastSyncAt,
        authReady,
        firebaseUser,
        activeSchoolId,
        isSchoolMemberView,
        memberStudentId,
        memberCourseId,
        canManageDirectory,
        membershipReady,
        schoolMembers,
        cloudConnected: Boolean(isTrustedCloudUser(firebaseUser) && activeSchoolId),
        cloudHasData,
        cloudSyncing,
        emailPasswordDisabled,
        cedulaAccessProvisioning,
        cedulaProvisionError,
        cedulaProvisionFailedCount,
        studentAccessProvisioning,
        studentProvisionError,
        studentProvisionFailedCount,
        pendingSyncCount,
        localSaveWarning,
        signInGoogle: signInWithGooglePopup,
        signOutGoogle: signOutFirebase,
        signInWithCedulaCloud,
        provisionTeacherAccess,
        provisionStudentAccess,
        authorizeSchoolMember,
        syncInitialDataToFirestore,
        refreshTeachersFromCloud,
        setActivePeriod,
        updateEvaluationModel,
        updateMieeConfig,
        applyLawPreset,
        addCourse,
        addSubject,
        assignSubjectTeacher,
        saveTeacherWorkload,
        removeSubjectAssignment,
        addTeacher,
        updateTeacher,
        bulkUpsertTeachers,
        applyOfficialRoster2026,
        addStudent,
        updateStudent,
        regenerateCourseSchedule,
        regenerateAllSchedules,
        regenerateTeacherSchedule,
        updateScheduleSlot,
        createActivity,
        toggleActivityPublished,
        deleteActivity,
        upsertGrade,
        upsertGradeImprovement,
        toggleStudentSubmission,
        submitStudentEvidence,
        markAttendance,
        markCourseAllPresent,
        submitParentJustification,
        approveJustification,
        upsertEarlyAlert,
        deleteEarlyAlert,
        notifyEarlyAlertRecipient,
        notifyGuardianEarlyAlert,
        signEarlyAlertDigitally,
        applyEarlyAlertScoreToGrade,
        emitEarlyAlertReportAndSyncGrade,
        clearSchedule,
        importBackupState,
        resetDemoData,
      }}
    >
      {children}
    </SchoolContext.Provider>
  );
};

export function useSchool(): SchoolContextValue {
  const ctx = useContext(SchoolContext);
  if (!ctx) {
    throw new Error('useSchool debe usarse dentro de SchoolProvider');
  }
  return ctx;
}
