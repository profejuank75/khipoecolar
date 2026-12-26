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
  enforceDailyWindow: boolean;
  dailyCutoffTime: string; // HH:mm (24h), e.g. '15:00'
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

export function getLocalTodayISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatCutoffLabel(hhmm: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec((hhmm || '15:00').trim());
  const hours = match ? Math.min(23, Math.max(0, Number(match[1]))) : 15;
  const minutes = match ? Math.min(59, Math.max(0, Number(match[2]))) : 0;
  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const period = hours >= 12 ? 'p. m.' : 'a. m.';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hh}:${mm} (${h12}:${mm} ${period})`;
}

export interface LessonRegistrationCheck {
  allowed: boolean;
  code?: 'not_today' | 'weekend' | 'holiday' | 'after_cutoff';
  reason?: string;
  todayISO: string;
  cutoffTime: string;
  cutoffLabel: string;
}

export function checkLessonRegistrationRestriction(
  dateISO: string,
  config: Pick<LeccionarioConfig, 'enforceDailyWindow' | 'dailyCutoffTime' | 'holidays'>,
  extraHolidayLabel?: string,
  now: Date = new Date()
): LessonRegistrationCheck {
  const todayISO = getLocalTodayISO(now);
  const cutoffTime = /^\d{1,2}:\d{2}$/.test(config.dailyCutoffTime ?? '')
    ? config.dailyCutoffTime
    : '15:00';
  const cutoffLabel = formatCutoffLabel(cutoffTime);

  if (config.enforceDailyWindow === false) {
    return { allowed: true, todayISO, cutoffTime, cutoffLabel };
  }

  if (dateISO !== todayISO) {
    const [y, m, d] = todayISO.split('-');
    const formattedToday = `${d}/${m}/${y}`;
    return {
      allowed: false,
      code: 'not_today',
      reason: `Solo se permite registrar en el día activo de clases (${formattedToday}). No se admiten registros de fechas anteriores o futuras.`,
      todayISO,
      cutoffTime,
      cutoffLabel,
    };
  }

  const parts = dateISO.split('-').map(Number);
  const dateObj =
    parts.length === 3 && !parts.some(Number.isNaN)
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : now;
  const jsDay = dateObj.getDay();
  if (jsDay === 0 || jsDay === 6) {
    return {
      allowed: false,
      code: 'weekend',
      reason: 'Hoy es fin de semana y no corresponde a un día activo de clases.',
      todayISO,
      cutoffTime,
      cutoffLabel,
    };
  }

  const configHoliday = config.holidays.find((h) => h.date === dateISO);
  const holidayLabel = configHoliday?.label ?? extraHolidayLabel;
  if (holidayLabel) {
    return {
      allowed: false,
      code: 'holiday',
      reason: `Hoy es día no lectivo (${holidayLabel}). No está permitido registrar clases.`,
      todayISO,
      cutoffTime,
      cutoffLabel,
    };
  }

  const [cutH, cutM] = cutoffTime.split(':').map(Number);
  const cutoffMinutes = cutH * 60 + cutM;
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  if (currentMinutes >= cutoffMinutes) {
    return {
      allowed: false,
      code: 'after_cutoff',
      reason: `El horario de registro cerró a las ${cutoffLabel}. Pasada esa hora no se pueden registrar ni modificar clases del día.`,
      todayISO,
      cutoffTime,
      cutoffLabel,
    };
  }

  return { allowed: true, todayISO, cutoffTime, cutoffLabel };
}

