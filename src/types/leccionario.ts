import { DayOfWeek, UserRole } from './education';

export type LessonRecordStatus = 'borrador' | 'registrada';

export type AttendanceExceptionType = 'ausencia' | 'atraso';

export interface AttendanceExceptionEntry {
  studentId: string;
  studentName: string;
  type: AttendanceExceptionType;
  reason: string;
  note?: string;
}

export interface BehaviorIncidentEntry {
  id: string;
  studentId: string;
  studentName: string;
  indicator: string;
  cause: string;
  note?: string;
}

export interface LessonRecord {
  id: string;
  date: string; // YYYY-MM-DD
  day: DayOfWeek;
  courseId: string;
  subjectId: string;
  blockIndexes: number[]; // Supports grouping consecutive blocks
  timeRange: string;
  titularTeacherId: string;
  titularTeacherName: string;
  recordedByTeacherId: string;
  recordedByTeacherName: string;
  isReplacement: boolean;
  replacementReason?: string;
  replacementAuthorizedBy?: string;
  status: LessonRecordStatus;
  topic: string;
  linkedDocumentId?: string;
  linkedObjective?: string;
  homeworkText?: string;
  homeworkDueDate?: string;
  materialText?: string;
  materialDueDate?: string;
  studentNotice?: string;
  attendanceExceptions: AttendanceExceptionEntry[];
  behaviorIncidents: BehaviorIncidentEntry[];
  updatedAt: string;
}

export type TeacherDocCategory = 'pca' | 'pud' | 'informe' | 'dece_req';

export type TeacherDocStatus =
  | 'borrador'
  | 'por_revisar'
  | 'con_observaciones'
  | 'aprobado';

export interface DocReviewNote {
  id: string;
  at: string;
  actor: string;
  role: UserRole;
  status: TeacherDocStatus;
  comment: string;
}

export interface TeacherDocument {
  id: string;
  category: TeacherDocCategory;
  title: string;
  courseId?: string;
  subjectId?: string;
  responsibleTeacherId: string;
  responsibleTeacherName: string;
  version: number;
  status: TeacherDocStatus;
  isConfidential: boolean;
  fileName?: string;
  fileFormat?: string;
  fileSizeMb?: number;
  objectivesSummary?: string;
  skillsSummary?: string;
  dueDate?: string;
  reviewNotes: DocReviewNote[];
  updatedAt: string;
}

export type ClassroomVisitStatus =
  | 'programada'
  | 'en_horario'
  | 'informe_enviado'
  | 'verificada'
  | 'no_realizada'
  | 'reprogramada';

export interface ClassroomVisit {
  id: string;
  date: string;
  day: DayOfWeek;
  blockIndex: number;
  courseId: string;
  subjectId: string;
  teacherId: string;
  teacherName: string;
  observerName: string;
  status: ClassroomVisitStatus;
  notes?: string;
}

export interface HolidayEntry {
  id: string;
  date: string; // YYYY-MM-DD
  label: string;
  kind: 'feriado' | 'suspension' | 'jornada_especial';
}

export interface LeccionarioConfig {
  maxHomeworkPerCoursePerWeek: number;
  maxMaterialsPerCoursePerWeek: number;
  allowConsecutiveGrouping: boolean;
  allowedDocFormats: string[];
  maxDocSizeMb: number;
  convivenciaCauses: string[];
  holidays: HolidayEntry[];
  ratAlertAbsenceThreshold: number;
  ratAlertIncidentThreshold: number;
}

export interface LeccionarioState {
  config: LeccionarioConfig;
  lessons: LessonRecord[];
  documents: TeacherDocument[];
  visits: ClassroomVisit[];
}

export const TEACHER_DOC_CATEGORY_LABELS: Record<TeacherDocCategory, string> = {
  pca: 'PCA (Plan Curricular Anual)',
  pud: 'PUD (Plan de Unidad Didáctica)',
  informe: 'Informe Pedagógico',
  dece_req: 'Requerimiento DECE',
};

export const TEACHER_DOC_STATUS_LABELS: Record<TeacherDocStatus, string> = {
  borrador: 'Borrador',
  por_revisar: 'Por revisar',
  con_observaciones: 'Con observaciones',
  aprobado: 'Aprobado',
};

export const CLASSROOM_VISIT_STATUS_LABELS: Record<ClassroomVisitStatus, string> = {
  programada: 'Programada',
  en_horario: 'En horario',
  informe_enviado: 'Informe enviado',
  verificada: 'Verificada',
  no_realizada: 'No realizada',
  reprogramada: 'Reprogramada',
};

export function canAccessConfidentialDece(role: UserRole): boolean {
  return (
    role === 'dece' ||
    role === 'coordinador' ||
    role === 'rector' ||
    role === 'secretaria'
  );
}

export function canManageLeccionarioConfig(role: UserRole): boolean {
  return role === 'coordinador' || role === 'rector' || role === 'secretaria';
}

export function getDayOfWeekFromISO(isoDate: string): DayOfWeek {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 'Lunes';
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const day = d.getDay();
  if (day === 2) return 'Martes';
  if (day === 3) return 'Miércoles';
  if (day === 4) return 'Jueves';
  if (day === 5) return 'Viernes';
  return 'Lunes';
}

export function getWeekRangeLabel(isoDate: string): { start: string; end: string } {
  const parts = isoDate.split('-').map(Number);
  const base =
    parts.length === 3 && !parts.some(Number.isNaN)
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date();
  const jsDay = base.getDay();
  const diffToMon = jsDay === 0 ? -6 : 1 - jsDay;
  const mon = new Date(base);
  mon.setDate(base.getDate() + diffToMon);
  const fri = new Date(mon);
  fri.setDate(mon.getDate() + 4);
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  return { start: fmt(mon), end: fmt(fri) };
}
