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
  DECISIONES_CATALOG,
  DIFICULTADES_CATALOG,
  ESTRATEGIAS_CATALOG,
  LOGROS_CATALOG,
  OBSERVACIONES_NOTA_CATALOG,
  SUGERENCIAS_CATALOG,
} from './earlyAlertCatalogs';

const TEACHERS: TeacherProfile[] = [
  {
    id: 'tch-main',
    cedula: '0602914533',
    password: '0602914533',
    fullName: 'Ing. Juan Montenegro',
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
];

const COURSES: Course[] = [
  { id: 'cur-1egb', order: 1, name: '1.º EGB "A"', shortName: '1.º EGB', level: 'Preparatoria', stage: 'egb_inicial_media', parallel: 'A', tutorName: 'Ing. Juan Montenegro', classroom: 'Lab. Cómputo 1' },
  { id: 'cur-2egb', order: 2, name: '2.º EGB "A"', shortName: '2.º EGB', level: 'EGB Elemental', stage: 'egb_inicial_media', parallel: 'A', tutorName: 'Ing. Juan Montenegro', classroom: 'Lab. Cómputo 1' },
  { id: 'cur-3egb', order: 3, name: '3.º EGB "A"', shortName: '3.º EGB', level: 'EGB Elemental', stage: 'egb_inicial_media', parallel: 'A', tutorName: 'Ing. Juan Montenegro', classroom: 'Lab. Cómputo 1' },
  { id: 'cur-4egb', order: 4, name: '4.º EGB "A"', shortName: '4.º EGB', level: 'EGB Elemental', stage: 'egb_inicial_media', parallel: 'A', tutorName: 'Ing. Juan Montenegro', classroom: 'Lab. Cómputo 1' },
  { id: 'cur-5egb', order: 5, name: '5.º EGB "A"', shortName: '5.º EGB', level: 'EGB Media', stage: 'egb_inicial_media', parallel: 'A', tutorName: 'Ing. Juan Montenegro', classroom: 'Lab. Cómputo 2' },
  { id: 'cur-6egb', order: 6, name: '6.º EGB "A"', shortName: '6.º EGB', level: 'EGB Media', stage: 'egb_inicial_media', parallel: 'A', tutorName: 'Ing. Juan Montenegro', classroom: 'Lab. Cómputo 2' },
  { id: 'cur-7egb', order: 7, name: '7.º EGB "A"', shortName: '7.º EGB', level: 'EGB Media', stage: 'egb_inicial_media', parallel: 'A', tutorName: 'Ing. Juan Montenegro', classroom: 'Lab. Cómputo 2' },
  { id: 'cur-8egb', order: 8, name: '8.º EGB "A"', shortName: '8.º EGB', level: 'EGB Superior', stage: 'egb_superior_bgu', parallel: 'A', tutorName: 'Ing. Juan Montenegro', classroom: 'Lab. Robótica 1' },
  { id: 'cur-9egb', order: 9, name: '9.º EGB "A"', shortName: '9.º EGB', level: 'EGB Superior', stage: 'egb_superior_bgu', parallel: 'A', tutorName: 'Ing. Juan Montenegro', classroom: 'Lab. Robótica 1' },
  { id: 'cur-10egb', order: 10, name: '10.º EGB "A"', shortName: '10.º EGB', level: 'EGB Superior', stage: 'egb_superior_bgu', parallel: 'A', tutorName: 'Ing. Juan Montenegro', classroom: 'Lab. Robótica 2' },
  { id: 'cur-1bgu', order: 11, name: '1.º BGU "A"', shortName: '1.º BGU', level: 'Bachillerato General Unificado', stage: 'egb_superior_bgu', parallel: 'A', tutorName: 'Ing. Juan Montenegro', classroom: 'Lab. Robótica 2' },
  { id: 'cur-2bgu', order: 12, name: '2.º BGU "A"', shortName: '2.º BGU', level: 'Bachillerato General Unificado', stage: 'egb_superior_bgu', parallel: 'A', tutorName: 'Ing. Juan Montenegro', classroom: 'Lab. Mecatrónica' },
  { id: 'cur-3bgu', order: 13, name: '3.º BGU "A"', shortName: '3.º BGU', level: 'Bachillerato General Unificado', stage: 'egb_superior_bgu', parallel: 'A', tutorName: 'Ing. Juan Montenegro', classroom: 'Lab. Mecatrónica' },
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
      teacherName: 'Ing. Juan Montenegro',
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

const STUDENT_NAMES_POOL = [
  ['Sofía Valentina Benítez', 'Carlos Benítez Proaño', 'Padre', '099 412 8830'],
  ['Mateo Sebastián Cevallos', 'Lucía Morales', 'Madre', '098 731 1942'],
  ['Camila Alejandra Chiriboga', 'Patricio Chiriboga', 'Padre', '099 805 4419'],
  ['Joaquín Eduardo Zambrano', 'Mónica Zambrano', 'Madre', '097 224 9103'],
  ['Isabella María Espinosa', 'Diego Espinosa', 'Padre', '099 661 3022'],
  ['Emiliano Nicolás Maldonado', 'Patricia Maldonado', 'Madre', '098 119 7745'],
  ['Luciana Paola Montalvo', 'Hernán Montalvo', 'Padre', '099 309 5511'],
  ['Gabriel Esteban Ortiz', 'Silvia Ortiz', 'Madre', '098 552 8091'],
  ['Antonella Pazmiño Roldán', 'Jorge Pazmiño', 'Padre', '099 742 1190'],
  ['Daniel Alejandro Quintero', 'Verónica Ruales', 'Madre', '098 310 6624'],
  ['Martina Emilia Vásconez', 'Esteban Vásconez', 'Padre', '099 514 2388'],
  ['Tomás Ignacio Larrea', 'Paulina Larrea', 'Madre', '098 908 4412'],
  ['Valentina Sofía Proaño', 'Ricardo Proaño', 'Padre', '099 211 9034'],
  ['Sebastián Andrés Almeida', 'Diana Almeida', 'Madre', '098 640 7781'],
  ['Renata Isabel Villacís', 'Fernando Villacís', 'Padre', '099 887 1204'],
  ['Nicolás Javier Jaramillo', 'Andrea Jaramillo', 'Madre', '098 443 5610'],
  ['Doménica Lucía Freire', 'Mauricio Freire', 'Padre', '099 102 3349'],
  ['Alejandro David Cárdenas', 'Lorena Cárdenas', 'Madre', '098 776 2018'],
  ['Paula Micaela Santamaría', 'Óscar Santamaría', 'Padre', '099 532 8891'],
  ['Diego Matías Gallegos', 'Ximena Gallegos', 'Madre', '098 919 6650'],
];

function buildStudents(): Student[] {
  const students: Student[] = [];
  let counter = 1;
  COURSES.forEach((course, cIdx) => {
    for (let i = 0; i < 3; i++) {
      const poolIdx = (cIdx * 3 + i) % STUDENT_NAMES_POOL.length;
      const [fullName, guardianName, guardianRelation, guardianPhone] =
        STUDENT_NAMES_POOL[poolIdx];
      const suffix = cIdx >= 6 && i === 0 ? ' Jr.' : '';
      const code = `EST-2026-${String(counter).padStart(3, '0')}`;
      students.push({
        id: `stu-${course.id}-${i + 1}`,
        code,
        fullName: `${fullName}${suffix}`,
        courseId: course.id,
        guardianName,
        guardianRelation,
        guardianPhone,
        guardianEmail: `rep.${counter}@correo.ec`,
        avatarUrl:
          counter === 1 || counter === 31
            ? '/src/assets/images/avatar_estudiante_secundaria_1797552628708.jpg'
            : undefined,
      });
      counter++;
    }
  });
  return students;
}

const STUDENTS = buildStudents();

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
      const baseScores = [
        [9.4, 9.2, 9.0, 9.6, 9.3, 9.5],
        [8.3, 7.9, 8.4, 8.2, 8.0, 8.1],
        [6.5, 6.2, 7.1, 7.4, 7.0, 6.8],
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

const FIRST_STRATEGY_KEY = Object.keys(ESTRATEGIAS_CATALOG)[0];
const SECOND_STRATEGY_KEY = Object.keys(ESTRATEGIAS_CATALOG)[1];

const INITIAL_EARLY_ALERTS: EarlyAlertCase[] = [
  {
    id: 'alert-demo-10egb-1',
    studentId: 'stu-cur-10egb-3',
    courseId: 'cur-10egb',
    subjectId: 'sub-cur-10egb-tech',
    periodId: 'per-t1',
    activityId: 'act-cur-10egb-l1',
    activityTitle: 'Lección escrita: Sensores ultrasónicos y PWM',
    moment: 'formativa_continua',
    evalOrigin: 'formativa',
    alertNumber: '1',
    reportMonth: 'Octubre',
    initialScore: 6.2,
    reinforcementScore: 7.8,
    finalScore: 7.0,
    notifStudent: true,
    notifGuardian: true,
    notifDECE: false,
    nee: 'NO',
    guardianNameCI: 'Silvia Ortiz - 0603418920',
    guardianAgreement: 'Notificado en App Familiar / Compromiso de práctica guiada firmado',
    attendanceDays: [true, true, true, true, false],
    attendanceNote: 'Asiste a tutorías prácticas de laboratorio con seguimiento semanal.',
    planItems: [
      {
        id: 'plan-demo-1',
        destreza:
          'TEC.ROB.1. Diseñar algoritmos secuenciales y condicionales integrando sensores ultrasónicos y actuadores PWM en simulador.',
        objetivo:
          'O.TEC.ROB.1. Desarrollar soluciones mecatrónicas básicas mediante programación estructurada y pruebas iterativas.',
        modalidad: 'Presencial',
        tipoAtencion: 'Tutoría grupal',
        duracion: '5 días',
        estrategia: SECOND_STRATEGY_KEY,
        actividad: ESTRATEGIAS_CATALOG[SECOND_STRATEGY_KEY][0].act,
        evidencia: ESTRATEGIAS_CATALOG[SECOND_STRATEGY_KEY][0].ev,
      },
    ],
    logro: LOGROS_CATALOG[1],
    dificultad: DIFICULTADES_CATALOG[1],
    sugerencia: SUGERENCIAS_CATALOG[0],
    decision: 'cerrar',
    obsNota: OBSERVACIONES_NOTA_CATALOG[0],
    ppffNotifFinal: 'Notificado en boletín mensual · Recibido conforme',
    deceResponsible: 'Psc. María Fernanda López',
    directorArea: 'Lic. Carlos Andrade',
    authorityName: 'Mgs. Patricia Villacís',
    consolidatedReport: '',
    notificationLogs: [
      {
        id: 'nlog-demo-1',
        recipient: 'ambos',
        recipientLabel: 'Estudiante y Representante (App Familiar)',
        dayOfWeek: 'Martes',
        date: '22/12/2026',
        time: '09:15:24',
        isoTimestamp: '2026-12-22T09:15:24-05:00',
        channel: 'App Familiar + Leccionario',
        detail: 'Notificación de Alerta Temprana Momento 1 por calificación 5.80/10 en Taller de Lógica.',
        actorName: 'Ing. Juan Montenegro',
      },
    ],
    startDate: yesterdayDate,
    endDate: inThreeDaysISO,
    updatedAt: todayISO,
  },
  {
    id: 'alert-demo-4egb-1',
    studentId: 'stu-cur-4egb-3',
    courseId: 'cur-4egb',
    subjectId: 'sub-cur-4egb-tech',
    periodId: 'per-t1',
    activityId: 'act-cur-4egb-ex1',
    activityTitle: 'Evaluación Trimestral de Computación',
    moment: 'cierre_sumativa',
    evalOrigin: 'sumativa_refuerzo',
    alertNumber: '2',
    reportMonth: 'Noviembre',
    initialScore: 6.8,
    reinforcementScore: 6.5,
    finalScore: 6.8,
    notifStudent: true,
    notifGuardian: true,
    notifDECE: true,
    nee: 'NO',
    guardianNameCI: 'Verónica Ruales - 0602987412',
    guardianAgreement: 'Acta de compromiso Art. 5 suscrita / Seguimiento conjunto con DECE',
    attendanceDays: [true, true, false, true, false],
    attendanceNote: 'Presentó dos inasistencias en tutoría; se coordina acompañamiento familiar.',
    planItems: [
      {
        id: 'plan-demo-2',
        destreza:
          'TEC.COMP.2. Organizar datos numéricos en hojas de cálculo aplicando fórmulas básicas y validación visual de resultados.',
        objetivo:
          'O.TEC.COMP.2. Utilizar herramientas ofimáticas con autonomía para resolver problemas escolares cotidianos.',
        modalidad: 'Presencial',
        tipoAtencion: 'Tutoría individual',
        duracion: '5 días',
        estrategia: FIRST_STRATEGY_KEY,
        actividad: ESTRATEGIAS_CATALOG[FIRST_STRATEGY_KEY][0].act,
        evidencia: ESTRATEGIAS_CATALOG[FIRST_STRATEGY_KEY][0].ev,
      },
    ],
    logro: LOGROS_CATALOG[4],
    dificultad: DIFICULTADES_CATALOG[2],
    sugerencia: SUGERENCIAS_CATALOG[5],
    decision: DECISIONES_CATALOG[1].id,
    obsNota: OBSERVACIONES_NOTA_CATALOG[3],
    ppffNotifFinal: 'Acta de compromiso pendiente de cierre trimestral',
    deceResponsible: 'Psc. María Fernanda López',
    directorArea: 'Lic. Carlos Andrade',
    authorityName: 'Mgs. Patricia Villacís',
    consolidatedReport: '',
    notificationLogs: [
      {
        id: 'nlog-demo-2a',
        recipient: 'estudiante',
        recipientLabel: 'Estudiante (Socialización en Aula)',
        dayOfWeek: 'Lunes',
        date: '21/12/2026',
        time: '11:25:10',
        isoTimestamp: '2026-12-21T11:25:10-05:00',
        channel: 'Registro Docente en Aula',
        detail: 'Se informa al estudiante calificación 6.80/10 y cronograma de 5 jornadas de refuerzo.',
        actorName: 'Ing. Juan Montenegro',
      },
      {
        id: 'nlog-demo-2b',
        recipient: 'representante',
        recipientLabel: 'Representante Legal (Verónica Ruales)',
        dayOfWeek: 'Martes',
        date: '22/12/2026',
        time: '14:40:05',
        isoTimestamp: '2026-12-22T14:40:05-05:00',
        channel: 'App Familiar + Acta PPFF',
        detail: 'Notificación a representante sobre cierre sumativo < 7,00 y derivación preventiva.',
        actorName: 'Ing. Juan Montenegro',
      },
    ],
    startDate: yesterdayDate,
    endDate: inSixDaysISO,
    updatedAt: todayISO,
  },
];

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
