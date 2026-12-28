import {
  Activity,
  AttendanceRecord,
  Course,
  EarlyAlertCase,
  GradeEntry,
  ScheduleSlot,
  SchoolState,
  Student,
  Subject,
  TeacherProfile,
} from '../types/education';
import {
  DEFAULT_ANDES_MIEE_CONFIG,
  LAW_PRESETS,
  generateConflictFreeSchedule,
} from '../utils/evaluation';

import {
  OFFICIAL_TEACHERS_2026,
  buildOfficialStudentsList,
  buildSampleEarlyAlerts,
} from './officialRoster2026';

const TEACHERS: TeacherProfile[] = [
  {
    id: 'tch-main',
    cedula: '0602914533',
    password: '0602914533',
    fullName: 'Ing. Juan Carlos Montenegro Layedra',
    title: 'Coordinador Académico y Docente',
    specialty: 'Acompañamiento Integral en el Aula, Robótica Educativa y Computación',
    roles: ['docente', 'coordinador'],
    avatarUrl: '/assets/aistudio/image_561dcec4.png',
  },
  {
    id: 'tch-sec',
    cedula: '0604834788',
    password: '0604834788',
    fullName: 'POMBOZA CAIZA YOSELIN SOLANGE',
    title: 'Secretaria General',
    specialty: 'Gestión Documental, Archivo y Matriz Institucional',
    roles: ['secretaria'],
  },
  ...OFFICIAL_TEACHERS_2026.filter(
    (entry) => entry.cedula !== null && entry.cedula !== '0602914533'
  ).map((entry, idx) => ({
    id: `tch-ofi-${idx + 1}`,
    cedula: entry.cedula as string,
    password: entry.cedula as string,
    fullName: entry.displayName,
    title: 'Docente de Planta',
    specialty: 'Educación General',
    roles: ['docente'] as TeacherProfile['roles'],
  })),
];

const COURSES: Course[] = [
  { id: 'cur-1egb', order: 1, name: '1.º EGB "A"', shortName: '1.º EGB', level: 'Preparatoria', stage: 'egb_inicial_media', parallel: 'A', tutorName: 'Ing. Juan Carlos Montenegro Layedra', classroom: 'Lab. Cómputo 1' },
  { id: 'cur-2egb', order: 2, name: '2.º EGB "A"', shortName: '2.º EGB', level: 'EGB Elemental', stage: 'egb_inicial_media', parallel: 'A', tutorName: 'Ing. Juan Carlos Montenegro Layedra', classroom: 'Lab. Cómputo 1' },
  { id: 'cur-3egb', order: 3, name: '3.º EGB "A"', shortName: '3.º EGB', level: 'EGB Elemental', stage: 'egb_inicial_media', parallel: 'A', tutorName: 'Ing. Juan Carlos Montenegro Layedra', classroom: 'Lab. Cómputo 1' },
  { id: 'cur-4egb', order: 4, name: '4.º EGB "A"', shortName: '4.º EGB', level: 'EGB Elemental', stage: 'egb_inicial_media', parallel: 'A', tutorName: 'Ing. Juan Carlos Montenegro Layedra', classroom: 'Lab. Cómputo 1' },
  { id: 'cur-5egb', order: 5, name: '5.º EGB "A"', shortName: '5.º EGB', level: 'EGB Media', stage: 'egb_inicial_media', parallel: 'A', tutorName: 'Ing. Juan Carlos Montenegro Layedra', classroom: 'Lab. Cómputo 2' },
  { id: 'cur-6egb', order: 6, name: '6.º EGB "A"', shortName: '6.º EGB', level: 'EGB Media', stage: 'egb_inicial_media', parallel: 'A', tutorName: 'Ing. Juan Carlos Montenegro Layedra', classroom: 'Lab. Cómputo 2' },
  { id: 'cur-7egb', order: 7, name: '7.º EGB "A"', shortName: '7.º EGB', level: 'EGB Media', stage: 'egb_inicial_media', parallel: 'A', tutorName: 'Ing. Juan Carlos Montenegro Layedra', classroom: 'Lab. Cómputo 2' },
  { id: 'cur-8egb', order: 8, name: '8.º EGB "A"', shortName: '8.º EGB', level: 'EGB Superior', stage: 'egb_superior_bgu', parallel: 'A', tutorName: 'Ing. Juan Carlos Montenegro Layedra', classroom: 'Lab. Robótica 1' },
  { id: 'cur-9egb', order: 9, name: '9.º EGB "A"', shortName: '9.º EGB', level: 'EGB Superior', stage: 'egb_superior_bgu', parallel: 'A', tutorName: 'Ing. Juan Carlos Montenegro Layedra', classroom: 'Lab. Robótica 1' },
  { id: 'cur-10egb', order: 10, name: '10.º EGB "A"', shortName: '10.º EGB', level: 'EGB Superior', stage: 'egb_superior_bgu', parallel: 'A', tutorName: 'Ing. Juan Carlos Montenegro Layedra', classroom: 'Lab. Robótica 2' },
  { id: 'cur-1bgu', order: 11, name: '1.º BGU "A"', shortName: '1.º BGU', level: 'Bachillerato General Unificado', stage: 'egb_superior_bgu', parallel: 'A', tutorName: 'Ing. Juan Carlos Montenegro Layedra', classroom: 'Lab. Robótica 2' },
  { id: 'cur-2bgu', order: 12, name: '2.º BGU "A"', shortName: '2.º BGU', level: 'Bachillerato General Unificado', stage: 'egb_superior_bgu', parallel: 'A', tutorName: 'Ing. Juan Carlos Montenegro Layedra', classroom: 'Lab. Mecatrónica' },
  { id: 'cur-3bgu', order: 13, name: '3.º BGU "A"', shortName: '3.º BGU', level: 'Bachillerato General Unificado', stage: 'egb_superior_bgu', parallel: 'A', tutorName: 'Ing. Juan Carlos Montenegro Layedra', classroom: 'Lab. Mecatrónica' },
];

function buildSubjects(): Subject[] {
  // Phase 1: Only the user's subjects (Computación 1.º–7.º EGB: 2h/sem, Robótica 8.º EGB–3.º BGU: 3h/sem = 32h total)
  return COURSES.map((course) => {
    const isComputing = course.order <= 7;
    return {
      id: `sub-${course.id}-tech`,
      courseId: course.id,
      name: isComputing ? 'Computación' : 'Robótica',
      shortCode: isComputing ? 'COMP' : 'ROB',
      teacherId: 'tch-main',
      teacherName: 'Ing. Juan Carlos Montenegro Layedra',
      weeklyHours: isComputing ? 2 : 3,
      accentColor: isComputing ? '#0369a1' : '#1d4ed8',
      illustrationType: isComputing ? 'computacion' : 'robotica',
    };
  });
}

const SUBJECTS: Subject[] = buildSubjects();

function buildInitialSchedule(): ScheduleSlot[] {
  let allSlots: ScheduleSlot[] = [];
  for (const course of COURSES) {
    const courseSubjects = SUBJECTS.filter((s) => s.courseId === course.id);
    const { slots } = generateConflictFreeSchedule(
      course.id,
      course.classroom,
      courseSubjects,
      allSlots,
      course.stage
    );
    allSlots = [...allSlots, ...slots];
  }
  return allSlots;
}

const STUDENTS: Student[] = buildOfficialStudentsList();

const todayISO = new Date().toISOString().slice(0, 10);
const yesterdayDate = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
const inThreeDaysISO = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
const inSixDaysISO = new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10);

function buildActivitiesAndGrades(): {
  activities: Activity[];
  grades: GradeEntry[];
  attendance: AttendanceRecord[];
} {
  const activities: Activity[] = [];
  const grades: GradeEntry[] = [];
  const attendance: AttendanceRecord[] = [];

  COURSES.forEach((course) => {
    const techSub = SUBJECTS.find((s) => s.id === `sub-${course.id}-tech`)!;
    const isComputing = course.order <= 7;

    const actTarea: Activity = {
      id: `act-${course.id}-t1`,
      courseId: course.id,
      subjectId: techSub.id,
      periodId: 'per-t1',
      title: isComputing
        ? `Práctica guiada: Algoritmos y teclado (${course.shortName})`
        : `Diseño de circuito y control de servomotores (${course.shortName})`,
      description: isComputing
        ? 'Completar la hoja de ejercicios prácticos en laboratorio de cómputo.'
        : 'Armar diagrama esquemático en simulador y entregar capturas de código.',
      type: 'tarea',
      dueDate: inThreeDaysISO,
      maxScore: 10,
      published: true,
      createdAt: yesterdayDate,
    };

    const actLeccion: Activity = {
      id: `act-${course.id}-l1`,
      courseId: course.id,
      subjectId: techSub.id,
      periodId: 'per-t1',
      title: isComputing
        ? 'Lección práctica: Manejo de entorno digital'
        : 'Lección escrita: Sensores ultrasónicos y PWM',
      description: 'Evaluación individual de 20 minutos en clase.',
      type: 'leccion',
      dueDate: yesterdayDate,
      maxScore: 10,
      published: true,
      createdAt: yesterdayDate,
    };

    const actIndividual: Activity = {
      id: `act-${course.id}-i1`,
      courseId: course.id,
      subjectId: techSub.id,
      periodId: 'per-t1',
      title: isComputing
        ? `Actividad individual: Práctica en hoja de cálculo (${course.shortName})`
        : `Actividad individual: Programación de LED y pulsador (${course.shortName})`,
      description: 'Trabajo individual desarrollado en clase.',
      type: 'taller',
      dueDate: yesterdayDate,
      maxScore: 10,
      published: true,
      createdAt: yesterdayDate,
    };

    const actGrupal: Activity = {
      id: `act-${course.id}-g1`,
      courseId: course.id,
      subjectId: techSub.id,
      periodId: 'per-t1',
      title: isComputing
        ? `Actividad grupal: Presentación colaborativa (${course.shortName})`
        : `Actividad grupal: Prototipo robot seguidor (${course.shortName})`,
      description: 'Trabajo en equipo con exposición y rúbrica grupal.',
      type: 'proyecto',
      dueDate: inThreeDaysISO,
      maxScore: 10,
      published: true,
      createdAt: yesterdayDate,
    };

    const actInterdisciplinar: Activity = {
      id: `act-${course.id}-int1`,
      courseId: course.id,
      subjectId: techSub.id,
      periodId: 'per-t1',
      title: isComputing
        ? `Proyecto Interdisciplinar: Aplicación tecnológica trimestral (${course.shortName})`
        : `Proyecto Interdisciplinar: Sistema autónomo de automatización (${course.shortName})`,
      description: 'Proyecto integrador interdisciplinar (10% nota trimestral).',
      type: 'interdisciplinar',
      dueDate: inSixDaysISO,
      maxScore: 10,
      published: true,
      createdAt: todayISO,
    };

    const actExamen: Activity = {
      id: `act-${course.id}-ex1`,
      courseId: course.id,
      subjectId: techSub.id,
      periodId: 'per-t1',
      title: isComputing
        ? 'Evaluación Trimestral de Computación'
        : 'Evaluación Sumativa de Robótica Aplicada',
      description: 'Prueba sumativa teórica-práctica del primer trimestre.',
      type: 'examen',
      dueDate: inSixDaysISO,
      maxScore: 10,
      published: true,
      createdAt: todayISO,
    };

    activities.push(
      actTarea,
      actLeccion,
      actIndividual,
      actGrupal,
      actInterdisciplinar,
      actExamen
    );

    const courseStudents = STUDENTS.filter((st) => st.courseId === course.id);
    courseStudents.forEach((st, idx) => {
      const isRatSampleStudent =
        st.id === 'stu-cur-4egb-3' ||
        st.id === 'stu-cur-6egb-2' ||
        st.id === 'stu-cur-10egb-3' ||
        st.id === 'stu-cur-1bgu-3';
      const baseScores = isRatSampleStudent
        ? [6.6, 6.2, 6.8, 6.9, 6.5, 6.4]
        : [
            [9.4, 9.2, 9.0, 9.6, 9.3, 9.5],
            [8.3, 7.9, 8.4, 8.2, 8.0, 8.1],
            [7.5, 7.2, 7.8, 7.9, 7.4, 7.6],
          ][idx % 3];

      grades.push(
        {
          studentId: st.id,
          activityId: actTarea.id,
          score: baseScores[0],
          submittedByStudent: idx === 0,
          updatedAt: todayISO,
        },
        {
          studentId: st.id,
          activityId: actLeccion.id,
          score: baseScores[1],
          updatedAt: yesterdayDate,
        },
        {
          studentId: st.id,
          activityId: actIndividual.id,
          score: baseScores[2],
          updatedAt: yesterdayDate,
        },
        {
          studentId: st.id,
          activityId: actGrupal.id,
          score: baseScores[3],
          updatedAt: todayISO,
        },
        {
          studentId: st.id,
          activityId: actInterdisciplinar.id,
          score: baseScores[4],
          updatedAt: todayISO,
        },
        {
          studentId: st.id,
          activityId: actExamen.id,
          score: baseScores[5],
          updatedAt: todayISO,
        }
      );

      attendance.push({
        id: `att-${st.id}-${todayISO}`,
        courseId: course.id,
        studentId: st.id,
        date: todayISO,
        status: idx === 2 && course.order % 4 === 0 ? 'atraso' : 'presente',
        note: idx === 2 && course.order % 4 === 0 ? 'Ingreso 08:12' : undefined,
        updatedAt: todayISO,
      });
    });
  });

  return { activities, grades, attendance };
}

const { activities: ACTIVITIES, grades: GRADES, attendance: ATTENDANCE } =
  buildActivitiesAndGrades();

const INITIAL_EARLY_ALERTS: EarlyAlertCase[] = buildSampleEarlyAlerts(
  todayISO,
  yesterdayDate,
  inThreeDaysISO,
  inSixDaysISO
);

export const INITIAL_SCHOOL_STATE: SchoolState = {
  institutionName: 'Unidad Educativa Andes College',
  academicYear: '2026 - 2027',
  teachers: TEACHERS,
  periods: [
    {
      id: 'per-t1',
      name: 'Primer Trimestre',
      shortName: 'Trimestre 1',
      startDate: '2026-09-01',
      endDate: '2026-12-20',
      isActive: true,
    },
    {
      id: 'per-t2',
      name: 'Segundo Trimestre',
      shortName: 'Trimestre 2',
      startDate: '2027-01-05',
      endDate: '2027-03-28',
      isActive: false,
    },
    {
      id: 'per-t3',
      name: 'Tercer Trimestre',
      shortName: 'Trimestre 3',
      startDate: '2027-04-02',
      endDate: '2027-06-25',
      isActive: false,
    },
  ],
  activePeriodId: 'per-t1',
  evaluationModel: LAW_PRESETS.loei_trimestral_70_30,
  mieeConfig: DEFAULT_ANDES_MIEE_CONFIG,
  courses: COURSES,
  subjects: SUBJECTS,
  schedule: [],
  students: STUDENTS,
  activities: ACTIVITIES,
  grades: GRADES,
  attendance: ATTENDANCE,
  earlyAlerts: INITIAL_EARLY_ALERTS,
  realtimeEvents: [
    {
      id: 'evt-01',
      timestamp: new Date(Date.now() - 1200000).toISOString(),
      targetStudentId: 'all',
      courseId: 'cur-1bgu',
      category: 'tarea',
      title: 'Nueva actividad de Robótica publicada',
      detail: 'Diseño de circuito y control de servomotores · 1.º BGU "A"',
    },
    {
      id: 'evt-02',
      timestamp: new Date(Date.now() - 2400000).toISOString(),
      targetStudentId: 'all',
      courseId: 'cur-4egb',
      category: 'nota',
      title: 'Lección de Computación calificada',
      detail: 'Calificaciones actualizadas en 4.º EGB "A" (escala LOEI)',
    },
  ],
};
