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

export type UserRole = 'docente' | 'coordinador';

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

export interface RealtimeEvent {
  id: string;
  timestamp: string;
  targetStudentId: string | 'all';
  courseId: string;
  category: 'nota' | 'tarea' | 'asistencia' | 'horario' | 'justificacion';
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
  courses: Course[];
  subjects: Subject[];
  schedule: ScheduleSlot[];
  students: Student[];
  activities: Activity[];
  grades: GradeEntry[];
  attendance: AttendanceRecord[];
  realtimeEvents: RealtimeEvent[];
}
