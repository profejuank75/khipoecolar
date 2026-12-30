export type DayOfWeek = 'Lunes' | 'Martes' | 'Miércoles' | 'Jueves' | 'Viernes';

export type ActivityType =
  | 'tarea'
  | 'leccion'
  | 'taller'
  | 'proyecto'
  | 'interdisciplinar'
  | 'examen';

export type AttendanceStatus = 'presente' | 'atraso' | 'justificada' | 'injustificada';

export type QualitativeCode = 'DAR' | 'AAR' | 'PAR' | 'NAR';

export type LawPresetId =
  | 'loei_trimestral_70_30'
  | 'clasico_quimestral_80_20'
  | 'competencias_60_40'
  | 'personalizado';

export type MieeReinforcementMode = 'insumo_adicional' | 'promedio_insumo_tope_7';

export type StaffRole =
  | 'docente'
  | 'tutor'
  | 'rector'
  | 'inspector'
  | 'dece'
  | 'coordinador'
  | 'secretaria';

export type UserRole = StaffRole | 'estudiante';

export const ALL_USER_ROLES: StaffRole[] = [
  'docente',
  'tutor',
  'rector',
  'inspector',
  'dece',
  'coordinador',
  'secretaria',
];

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  docente: 'Docente',
  tutor: 'Tutor de Curso',
  rector: 'Rector / Directivo',
  inspector: 'Inspector',
  dece: 'DECE',
  coordinador: 'Coordinador Académico',
  secretaria: 'Secretaría',
  estudiante: 'Estudiante',
};

export function isManagementRole(role: UserRole): boolean {
  return role === 'coordinador' || role === 'secretaria' || role === 'rector';
}

export function canViewAllAcademicRecords(role: UserRole): boolean {
  return (
    role === 'coordinador' ||
    role === 'rector' ||
    role === 'secretaria' ||
    role === 'dece' ||
    role === 'inspector'
  );
}

export function canViewMieeConfig(role: UserRole): boolean {
  return role === 'rector' || role === 'coordinador' || role === 'secretaria';
}

export function canEditMieeRules(role: UserRole): boolean {
  return role === 'rector' || role === 'coordinador';
}

export function canEditMieeDocument(role: UserRole): boolean {
  return role === 'rector' || role === 'coordinador' || role === 'secretaria';
}

export function canApproveMieeConfig(role: UserRole): boolean {
  return role === 'rector';
}

export type SubjectIllustrationType =
  | 'computacion'
  | 'robotica'
  | 'matematica'
  | 'lengua'
  | 'ciencias'
  | 'general';

export interface TeacherProfile {
  id: string;
  cedula: string;
  password: string;
  fullName: string;
  title: string;
  specialty: string;
  roles: UserRole[];
  tutorCourseId?: string;
  avatarUrl?: string;
}

export interface AcademicPeriod {
  id: string;
  name: string;
  shortName: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

export interface EvaluationWeights {
  tarea: number;
  leccion: number;
  taller: number;
  proyecto: number;
  interdisciplinar: number;
  examen: number;
}

export interface EvaluationModel {
  presetId: LawPresetId;
  lawReferenceName: string;
  regimeLabel: string;
  scaleMax: number;
  passingScore: number;
  weights: EvaluationWeights;
  mieeReinforcementMode?: MieeReinforcementMode;
}

export type MieeApprovalStatus = 'borrador' | 'aprobado';
export type MieeSummativeReinfFormula = 'promedio_2' | 'promedio_3_miee_644';

export interface MieeChangeLogEntry {
  at: string;
  actor: string;
  role: UserRole;
  action: string;
  summary: string;
}

export interface MieeConfig {
  documentTitle: string;
  actaNumber: string;
  approvalDate: string;
  validityPeriod: string;
  version: string;
  effectiveDate: string;
  levelsSummary: string;
  status: MieeApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
  updatedBy?: string;
  updatedAt?: string;
  projectIncludedInSummative: boolean;
  formativeMaxPerTrimester: number;
  formativeMaxPerYear: number;
  formativeEvidenceCountMid: number;
  formativeEvidenceCountLow: number;
  summativeDirectMin: number;
  summativeDirectMax: number;
  summativeDirectCap: number;
  summativeDirectMaxPerSubject: number;
  summativeDirectMaxOverall: number;
  summativeDirectRequestBusinessDays: number;
  summativeReinfMin: number;
  summativeReinfMax: number;
  summativeReinfCap: number;
  summativeReinfFormula: MieeSummativeReinfFormula;
  summativeReinfMaxPerSubject: number;
  summativeReinfMaxOverall: number;
  summativeReinfRequestBusinessDays: number;
  summativeReinfApplyDays: number;
  preserveOriginalIfLower: boolean;
  excludeSupletorio: boolean;
  exactSevenAction: 'revision_institucional';
  alertMissingConsecutive: number;
  alertMissingAccumulated: number;
  alertQualitativeRange: string;
  changeLog?: MieeChangeLogEntry[];
}

export type GradeImprovementProcedure =
  | 'formativa'
  | 'sumativa_directa'
  | 'sumativa_refuerzo';

export type GradeImprovementStatus =
  | 'mejorada'
  | 'requiere_seguimiento'
  | 'sin_concluir'
  | 'revision_institucional';

export interface GradeImprovementRecord {
  originalScore: number;
  procedure: GradeImprovementProcedure;
  additionalScore: number | null;
  finalScore: number;
  status: GradeImprovementStatus;
  requestDate?: string;
  requestedBy?: string;
  approvedBy?: string;
  reinforcementEvidence?: string;
  formulaApplied: string;
  ruleVersion: string;
  updatedBy?: string;
  updatedAt: string;
}

export interface Course {
  id: string;
  order: number;
  name: string;
  shortName: string;
  level: string;
  stage: 'egb_inicial_media' | 'egb_superior_bgu';
  parallel: string;
  tutorName: string;
  classroom: string;
}

export interface Subject {
  id: string;
  courseId: string;
  name: string;
  shortCode: string;
  teacherId: string;
  teacherName: string;
  weeklyHours: number;
  accentColor: string;
  illustrationType: SubjectIllustrationType;
}

export interface ScheduleSlot {
  id: string;
  courseId: string;
  day: DayOfWeek;
  blockIndex: number;
  subjectId: string;
  teacherName: string;
  room: string;
}

export interface Student {
  id: string;
  code: string;
  cedula?: string;
  password?: string;
  fullName: string;
  courseId: string;
  guardianName: string;
  guardianRelation: string;
  guardianPhone: string;
  guardianEmail: string;
  avatarUrl?: string;
}

export interface Activity {
  id: string;
  courseId: string;
  subjectId: string;
  periodId: string;
  title: string;
  description: string;
  type: ActivityType;
  dueDate: string;
  maxScore: number;
  published: boolean;
  createdAt: string;
}

export interface GradeEntry {
  studentId: string;
  activityId: string;
  score: number | null;
  observation?: string;
  submittedByStudent?: boolean;
  submissionEvidenceTxt?: string;
  improvement?: GradeImprovementRecord;
  updatedAt: string;
}

export interface AttendanceRecord {
  id: string;
  courseId: string;
  studentId: string;
  date: string;
  status: AttendanceStatus;
  note?: string;
  justificationRequest?: string;
  justificationStatus?: 'pendiente' | 'aprobada';
  updatedAt: string;
}

export type EarlyAlertMoment = 'formativa_continua' | 'cierre_sumativa';

export type EarlyAlertEvalOrigin =
  | 'formativa'
  | 'sumativa_refuerzo'
  | 'sumativa_directa';

export type EarlyAlertDecision = 'cerrar' | 'continuar' | 'dece';

export interface EarlyAlertPlanItem {
  id: string;
  destreza: string;
  objetivo: string;
  modalidad: string;
  tipoAtencion: string;
  duracion: string;
  estrategia: string;
  actividad: string;
  evidencia: string;
}

export interface SkillBankItem {
  destreza: string;
  objetivo: string;
}

export interface EarlyAlertNotificationLog {
  id: string;
  recipient: 'estudiante' | 'representante' | 'ambos';
  recipientLabel: string;
  dayOfWeek: string;
  date: string;
  time: string;
  isoTimestamp: string;
  channel: string;
  detail: string;
  actorName: string;
}

export interface EarlyAlertDigitalSignature {
  signerName: string;
  signerCedula: string;
  signerRole: string;
  signedDayOfWeek: string;
  signedDate: string;
  signedTime: string;
  signedAtIso: string;
  verificationCode: string;
  qrPayload: string;
}

export interface EarlyAlertCase {
  id: string;
  studentId: string;
  courseId: string;
  subjectId: string;
  periodId: string;
  activityId?: string;
  activityTitle?: string;
  moment: EarlyAlertMoment;
  evalOrigin: EarlyAlertEvalOrigin;
  alertNumber: string;
  reportMonth: string;
  initialScore: number;
  reinforcementScore: number | null;
  finalScore: number | null;
  notifStudent: boolean;
  notifGuardian: boolean;
  notifDECE: boolean;
  nee: 'SI' | 'NO';
  guardianNameCI: string;
  guardianAgreement: string;
  attendanceDays: boolean[];
  attendanceNote: string;
  planItems: EarlyAlertPlanItem[];
  logro: string;
  dificultad: string;
  sugerencia: string;
  decision: EarlyAlertDecision;
  obsNota: string;
  ppffNotifFinal: string;
  deceResponsible: string;
  directorArea: string;
  authorityName: string;
  consolidatedReport: string;
  notificationLogs?: EarlyAlertNotificationLog[];
  digitalSignature?: EarlyAlertDigitalSignature;
  mieeMode?: MieeReinforcementMode;
  syncedActivityId?: string;
  gradebookSyncSummary?: string;
  reportEmittedAt?: string;
  startDate: string;
  endDate: string;
  updatedAt: string;
}

export interface EarlyAlertPrefill {
  studentId: string;
  courseId: string;
  subjectId: string;
  periodId: string;
  activityId?: string;
  activityTitle?: string;
  initialScore: number;
  moment: EarlyAlertMoment;
  evalOrigin: EarlyAlertEvalOrigin;
}

export interface RealtimeEvent {
  id: string;
  timestamp: string;
  targetStudentId: string | 'all';
  courseId: string;
  category: 'nota' | 'tarea' | 'asistencia' | 'horario' | 'justificacion' | 'alerta';
  title: string;
  detail: string;
}

export interface SchoolState {
  institutionName: string;
  academicYear: string;
  teachers: TeacherProfile[];
  periods: AcademicPeriod[];
  activePeriodId: string;
  evaluationModel: EvaluationModel;
  mieeConfig?: MieeConfig;
  courses: Course[];
  subjects: Subject[];
  schedule: ScheduleSlot[];
  students: Student[];
  activities: Activity[];
  grades: GradeEntry[];
  attendance: AttendanceRecord[];
  earlyAlerts: EarlyAlertCase[];
  realtimeEvents: RealtimeEvent[];
}
