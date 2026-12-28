import { EarlyAlertCase, Student, TeacherProfile } from '../types/education';
import {
  DECISIONES_CATALOG,
  DIFICULTADES_CATALOG,
  ESTRATEGIAS_CATALOG,
  LOGROS_CATALOG,
  OBSERVACIONES_NOTA_CATALOG,
  SUGERENCIAS_CATALOG,
} from './earlyAlertCatalogs';

export interface OfficialTeacherEntry {
  fullName: string;
  displayName: string;
  /** Valid 10-digit Ecuadorian cédula, or null when source file was incomplete. */
  cedula: string | null;
  /** Raw cédula string from source file for user review when incomplete. */
  rawCedula: string;
  note?: string;
}

export const OFFICIAL_TEACHERS_2026: OfficialTeacherEntry[] = [
  { fullName: 'AGUIAR SALAZAR LUIS SEBASTIAN', displayName: 'Lic. Aguiar Salazar Luis Sebastian', cedula: '0604954420', rawCedula: '0604954420' },
  { fullName: 'ANDRADE GUEVARA BETTY JAQUELINE', displayName: 'Lic. Andrade Guevara Betty Jaqueline', cedula: '1802019750', rawCedula: '1802019750' },
  { fullName: 'ANDRADE GUEVARA EDISON GEOVANNY', displayName: 'Lic. Andrade Guevara Edison Geovanny', cedula: '1802091817', rawCedula: '1802091817' },
  { fullName: 'ARMIJOS LAYEDRA PAOLA ESTHEFANIA', displayName: 'Lic. Armijos Layedra Paola Esthefania', cedula: '0604954214', rawCedula: '0604954214' },
  { fullName: 'BASTIDAS PORRAS DORIS BELÉN', displayName: 'Lic. Bastidas Porras Doris Belén', cedula: '0502971708', rawCedula: '0502971708' },
  { fullName: 'BONIFAZ SAMANIEGO JÉSSICA DEL ROCÍO', displayName: 'Lic. Bonifaz Samaniego Jéssica del Rocío', cedula: '0604018697', rawCedula: '0604018697' },
  { fullName: 'CALVA ODERICO DÉBORA FIORELA', displayName: 'Lic. Calva Oderico Débora Fiorela', cedula: '0603907452', rawCedula: '0603907452' },
  { fullName: 'COBOS SANAGUANO MAYRA ISABEL', displayName: 'Lic. Cobos Sanaguano Mayra Isabel', cedula: '0603152687', rawCedula: '0603152687' },
  { fullName: 'COLCHA GUACHAMÍN ERICK ESTEBAN', displayName: 'Lic. Colcha Guachamín Erick Esteban', cedula: '1600606584', rawCedula: '1600606584' },
  { fullName: 'ESCOBAR OBREGÓN MESÍAS ENRIQUE', displayName: 'Lic. Escobar Obregón Mesías Enrique', cedula: '0602088932', rawCedula: '0602088932' },
  { fullName: 'LÓPEZ MOROCHO JULIO RAMIRO', displayName: 'Lic. López Morocho Julio Ramiro', cedula: '0603883414', rawCedula: '0603883414' },
  { fullName: 'MINO MALDONADO DANIELA ALEJANDRA', displayName: 'Lic. Mino Maldonado Daniela Alejandra', cedula: '0604555094', rawCedula: '0604555094' },
  { fullName: 'MONTENEGRO LAYEDRA JUAN CARLOS', displayName: 'Ing. Juan Carlos Montenegro Layedra', cedula: '0602914533', rawCedula: '0602914533' },
  { fullName: 'PILCO ESTRELLA DAVID GUILLERMO', displayName: 'Lic. Pilco Estrella David Guillermo', cedula: '0602595365', rawCedula: '0602595365' },
  { fullName: 'QUIJOSACA ARGOS JOHANA LIZBETH', displayName: 'Lic. Quijosaca Argos Johana Lizbeth', cedula: '0604883595', rawCedula: '0604883595' },
  { fullName: 'TADAY ASHQUI MONICA ALEXANDRA', displayName: 'Lic. Taday Ashqui Monica Alexandra', cedula: '0604755736', rawCedula: '0604755736' },
  {
    fullName: 'TENEZACA GUAMÁN CAROLINA ROSARIO',
    displayName: 'Lic. Tenezaca Guamán Carolina Rosario',
    cedula: null,
    rawCedula: '060442328',
    note: 'Cédula incompleta en archivo (9 dígitos: 060442328)',
  },
];

export interface OfficialCourseStudentsEntry {
  courseId: string;
  students: string[];
}

export const OFFICIAL_STUDENTS_2026: OfficialCourseStudentsEntry[] = [
  {
    courseId: 'cur-3egb',
    students: [
      'Amaia Lucia Cabezas Donoso',
      'Elias Efrain Cajamarca Romero',
      'Vania Victoria Zambrano Berrones',
    ],
  },
  {
    courseId: 'cur-4egb',
    students: [
      'Rafaella Monserrath Andrade Bonifaz',
      'Marcos Agusto Beltran Figueroa',
      'Rodrigo Martin Caceres Jacome',
      'Gabriel Valentín Gavilanes Montoya',
      'Scarlet Nicole Tercero Taday',
      'Ghael Wladimir Torres Ríos',
    ],
  },
  {
    courseId: 'cur-5egb',
    students: [
      'Matias Benjamin Cepeda Sanchez',
      'Luis Felipe Herrera Aguiar',
      'Felipe Sebastian Mendoza Peñaherrera',
    ],
  },
  {
    courseId: 'cur-6egb',
    students: [
      'Matías Sebastián Ausay León',
      'Alba Viteri Muñoz',
    ],
  },
  {
    courseId: 'cur-7egb',
    students: [
      'Daniel Matias Calles Guevara',
      'Axel Fabián Chulli Parra',
      'Matías Alexander Enríquez Chávez',
      'Sofía Valentina Ramires Almeida',
    ],
  },
  {
    courseId: 'cur-8egb',
    students: [
      'Pedro Fernando Brito Arguello',
      'Nicolás Sebastián Carvajal Lara',
      'Dominique Rocio Cruz Viteri',
      'Angelica Sofia Herrera Aguiar',
      'Omar Antonio López Villavicencio',
      'Danna Shanell Machado Coello',
      'Felipe Nicolas Maldonado Malan',
      'Amelia Giuliana Monteros Insuaste',
      'Christian Julian Torres Huaraca',
      'Thoa Viteri Muñoz',
    ],
  },
  {
    courseId: 'cur-9egb',
    students: [
      'Fabiana Sofía Andrade Olalla',
      'Pablo Andre Inga Silva',
      'Dylan Joaquín Martínez Rivera',
      'Cayetano Merino Cedeño',
      'Jeff Emiliano Solís Miranda',
    ],
  },
  {
    courseId: 'cur-10egb',
    students: [
      'Dennis Rafael Aldaz Pachacama',
      'Fiorella Renata Andrade Bonifaz',
      'Anahi Alejandra Andrade Naranjo',
      'Benjamin Andres Beltran Figueroa',
      'Ashley Nicole Monteros Insuaste',
      'Oswaldo Andre Orbe Bonifaz',
      'Camila Alejandra Paredes Chimbo',
      'Kamila Elizabeth Salazar Quilumbango',
    ],
  },
  {
    courseId: 'cur-1bgu',
    students: [
      'Antonella Nataly Abarca Naveda',
      'Maria Alicia Aldas Molina',
      'Alicia Camila Barahona Llanga',
      'Carlos Gonzalo Bastidas Diaz',
      'Maykel Germán Castro Lasso',
      'Ariel Francisco Hernández Avilés',
      'Benjamin Xavier López Taza',
      'Fausto Merino Cedeño',
      'Cristina Lucero Redrobán Baquero',
      'Dayra Scarlet Rodríguez Amaguaña',
      'Angel Benjamín Rojas Burbano',
      'Maité Guadalupe Satán Tenelema',
      'Francisco Antonio Veintimilla Guallo',
      'Marco Alejandro Zavala Fiallos',
    ],
  },
  {
    courseId: 'cur-2bgu',
    students: [
      'Julieth Rafaela Benítez Calva',
      'Jerson Alejandro Espín Angulo',
      'Mateo Alexandre García Ponce',
      'Rachel Dennalym Londo Alvarez',
      'María Paula Paz Pacheco',
      'Matias Antonio Quiroz Rondal',
      'Santiago David Rosas Isa',
      'Abby Fernanda Salazar Flor',
      'Stephanny Analía Vizueta González',
      'Ariana Rafaela Yancha Salazar',
    ],
  },
  {
    courseId: 'cur-3bgu',
    students: [
      'María del Cisne Abarca Naveda',
      'Emily Daniela Cali Saez',
      'Julián Alejandro Carvajal Lara',
      'Paula Andrea Guarquila Peñafiel',
      'Jhostin Aldahir Orozco Lovato',
      'Danna Valentina Silva Parreno',
      'Krisly Sarahi Tovar Escobar',
      'Anthony Geovanny Valdivieso Martínez',
    ],
  },
];

export const OFFICIAL_STUDENTS_TOTAL = OFFICIAL_STUDENTS_2026.reduce(
  (sum, entry) => sum + entry.students.length,
  0
);

const PREFIXES = new Set([
  'ing',
  'lic',
  'mgs',
  'msc',
  'dr',
  'dra',
  'psc',
  'prof',
  'abg',
  'tlgo',
  'tlga',
  'arq',
  'econ',
  'esp',
]);

export function tokenizePersonName(name: string): string[] {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length > 1 && !PREFIXES.has(tok));
}

/** Matches teacher names regardless of accents, prefixes (Lic./Ing.), or word order. */
export function matchTeacherByName(
  teachers: TeacherProfile[],
  targetFullName: string
): TeacherProfile | undefined {
  const targetTokens = tokenizePersonName(targetFullName);
  if (targetTokens.length === 0) return undefined;
  const targetSet = new Set(targetTokens);

  let best: TeacherProfile | undefined;
  let bestScore = 0;

  for (const teacher of teachers) {
    const tokens = tokenizePersonName(teacher.fullName);
    if (tokens.length === 0) continue;
    let matches = 0;
    for (const tok of tokens) {
      if (targetSet.has(tok)) matches++;
    }
    const minLen = Math.min(tokens.length, targetTokens.length);
    const ratio = matches / minLen;
    if (matches >= Math.min(3, minLen) && ratio >= 0.75 && ratio > bestScore) {
      best = teacher;
      bestScore = ratio;
    }
  }
  return best;
}

export function buildOfficialStudentsList(): Student[] {
  const students: Student[] = [];
  let counter = 1;
  for (const group of OFFICIAL_STUDENTS_2026) {
    group.students.forEach((fullName, idx) => {
      const code = `EST-2026-${String(counter).padStart(3, '0')}`;
      students.push({
        id: `stu-${group.courseId}-${idx + 1}`,
        code,
        fullName,
        courseId: group.courseId,
        guardianName: 'Representante por actualizar',
        guardianRelation: 'Representante',
        guardianPhone: 'Por actualizar',
        guardianEmail: '',
      });
      counter++;
    });
  }
  return students;
}

export function buildSampleEarlyAlerts(
  todayISO: string,
  yesterdayDate: string,
  inThreeDaysISO: string,
  inSixDaysISO: string
): EarlyAlertCase[] {
  const strategyKeys = Object.keys(ESTRATEGIAS_CATALOG);
  const firstStrategyKey = strategyKeys[0];
  const secondStrategyKey = strategyKeys[1] ?? firstStrategyKey;

  return [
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
      alertNumber: '1',
      reportMonth: 'Noviembre',
      initialScore: 6.5,
      reinforcementScore: 7.4,
      finalScore: 6.95,
      notifStudent: true,
      notifGuardian: true,
      notifDECE: true,
      nee: 'NO',
      guardianNameCI: 'Representante Legal (ejemplo)',
      guardianAgreement: 'Acta de compromiso Art. 5 suscrita / Seguimiento conjunto con DECE',
      attendanceDays: [true, true, false, true, false],
      attendanceNote: 'Ejemplo de EGB Elemental para revisión y posterior eliminación.',
      planItems: [
        {
          id: 'plan-demo-4egb',
          destreza:
            'TEC.COMP.2. Organizar datos numéricos en hojas de cálculo aplicando fórmulas básicas y validación visual de resultados.',
          objetivo:
            'O.TEC.COMP.2. Utilizar herramientas ofimáticas con autonomía para resolver problemas escolares cotidianos.',
          modalidad: 'Presencial',
          tipoAtencion: 'Tutoría individual',
          duracion: '5 días',
          estrategia: firstStrategyKey,
          actividad: ESTRATEGIAS_CATALOG[firstStrategyKey][0].act,
          evidencia: ESTRATEGIAS_CATALOG[firstStrategyKey][0].ev,
        },
      ],
      logro: LOGROS_CATALOG[4],
      dificultad: DIFICULTADES_CATALOG[2],
      sugerencia: SUGERENCIAS_CATALOG[5],
      decision: DECISIONES_CATALOG[1].id,
      obsNota: OBSERVACIONES_NOTA_CATALOG[3],
      ppffNotifFinal: 'Caso de ejemplo · Elemental',
      deceResponsible: 'DECE Institucional',
      directorArea: 'Coordinación Académica',
      authorityName: 'Rectorado',
      consolidatedReport: '',
      notificationLogs: [
        {
          id: 'nlog-demo-4egb-a',
          recipient: 'ambos',
          recipientLabel: 'Estudiante y Representante (Ejemplo Elemental)',
          dayOfWeek: 'Martes',
          date: '22/12/2026',
          time: '11:25:10',
          isoTimestamp: '2026-12-22T11:25:10-05:00',
          channel: 'App Familiar + Leccionario',
          detail: 'Ejemplo de Alerta Temprana en EGB Elemental por nota 6.50/10.',
          actorName: 'Ing. Juan Carlos Montenegro Layedra',
        },
      ],
      startDate: yesterdayDate,
      endDate: inSixDaysISO,
      updatedAt: todayISO,
    },
    {
      id: 'alert-demo-6egb-1',
      studentId: 'stu-cur-6egb-2',
      courseId: 'cur-6egb',
      subjectId: 'sub-cur-6egb-tech',
      periodId: 'per-t1',
      activityId: 'act-cur-6egb-l1',
      activityTitle: 'Lección práctica: Manejo de entorno digital',
      moment: 'formativa_continua',
      evalOrigin: 'formativa',
      alertNumber: '1',
      reportMonth: 'Noviembre',
      initialScore: 6.2,
      reinforcementScore: 8.0,
      finalScore: 7.1,
      notifStudent: true,
      notifGuardian: true,
      notifDECE: false,
      nee: 'NO',
      guardianNameCI: 'Representante Legal (ejemplo)',
      guardianAgreement: 'Notificado en App Familiar / Práctica guiada en casa',
      attendanceDays: [true, true, true, true, true],
      attendanceNote: 'Ejemplo de EGB Media para revisión y posterior eliminación.',
      planItems: [
        {
          id: 'plan-demo-6egb',
          destreza:
            'TEC.COMP.3. Aplicar estructuras lógicas básicas en ejercicios prácticos y documentación digital ordenada.',
          objetivo:
            'O.TEC.COMP.3. Consolidar autonomía en el uso de herramientas de productividad escolar.',
          modalidad: 'Presencial',
          tipoAtencion: 'Tutoría grupal',
          duracion: '5 días',
          estrategia: firstStrategyKey,
          actividad: ESTRATEGIAS_CATALOG[firstStrategyKey][0].act,
          evidencia: ESTRATEGIAS_CATALOG[firstStrategyKey][0].ev,
        },
      ],
      logro: LOGROS_CATALOG[1],
      dificultad: DIFICULTADES_CATALOG[1],
      sugerencia: SUGERENCIAS_CATALOG[0],
      decision: 'cerrar',
      obsNota: OBSERVACIONES_NOTA_CATALOG[0],
      ppffNotifFinal: 'Caso de ejemplo · Media',
      deceResponsible: 'DECE Institucional',
      directorArea: 'Coordinación Académica',
      authorityName: 'Rectorado',
      consolidatedReport: '',
      notificationLogs: [
        {
          id: 'nlog-demo-6egb-a',
          recipient: 'ambos',
          recipientLabel: 'Estudiante y Representante (Ejemplo Media)',
          dayOfWeek: 'Miércoles',
          date: '23/12/2026',
          time: '10:05:00',
          isoTimestamp: '2026-12-23T10:05:00-05:00',
          channel: 'App Familiar + Leccionario',
          detail: 'Ejemplo de Alerta Temprana en EGB Media por nota 6.20/10.',
          actorName: 'Ing. Juan Carlos Montenegro Layedra',
        },
      ],
      startDate: yesterdayDate,
      endDate: inThreeDaysISO,
      updatedAt: todayISO,
    },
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
      guardianNameCI: 'Representante Legal (ejemplo)',
      guardianAgreement: 'Notificado en App Familiar / Compromiso de práctica guiada firmado',
      attendanceDays: [true, true, true, true, false],
      attendanceNote: 'Ejemplo de EGB Superior para revisión y posterior eliminación.',
      planItems: [
        {
          id: 'plan-demo-10egb',
          destreza:
            'TEC.ROB.1. Diseñar algoritmos secuenciales y condicionales integrando sensores ultrasónicos y actuadores PWM en simulador.',
          objetivo:
            'O.TEC.ROB.1. Desarrollar soluciones mecatrónicas básicas mediante programación estructurada y pruebas iterativas.',
          modalidad: 'Presencial',
          tipoAtencion: 'Tutoría grupal',
          duracion: '5 días',
          estrategia: secondStrategyKey,
          actividad: ESTRATEGIAS_CATALOG[secondStrategyKey][0].act,
          evidencia: ESTRATEGIAS_CATALOG[secondStrategyKey][0].ev,
        },
      ],
      logro: LOGROS_CATALOG[1],
      dificultad: DIFICULTADES_CATALOG[1],
      sugerencia: SUGERENCIAS_CATALOG[0],
      decision: 'cerrar',
      obsNota: OBSERVACIONES_NOTA_CATALOG[0],
      ppffNotifFinal: 'Caso de ejemplo · Superior',
      deceResponsible: 'DECE Institucional',
      directorArea: 'Coordinación Académica',
      authorityName: 'Rectorado',
      consolidatedReport: '',
      notificationLogs: [
        {
          id: 'nlog-demo-10egb-a',
          recipient: 'ambos',
          recipientLabel: 'Estudiante y Representante (Ejemplo Superior)',
          dayOfWeek: 'Martes',
          date: '22/12/2026',
          time: '09:15:24',
          isoTimestamp: '2026-12-22T09:15:24-05:00',
          channel: 'App Familiar + Leccionario',
          detail: 'Ejemplo de Alerta Temprana en EGB Superior por nota 6.20/10.',
          actorName: 'Ing. Juan Carlos Montenegro Layedra',
        },
      ],
      startDate: yesterdayDate,
      endDate: inThreeDaysISO,
      updatedAt: todayISO,
    },
    {
      id: 'alert-demo-1bgu-1',
      studentId: 'stu-cur-1bgu-3',
      courseId: 'cur-1bgu',
      subjectId: 'sub-cur-1bgu-tech',
      periodId: 'per-t1',
      activityId: 'act-cur-1bgu-ex1',
      activityTitle: 'Evaluación Sumativa de Robótica Aplicada',
      moment: 'cierre_sumativa',
      evalOrigin: 'sumativa_refuerzo',
      alertNumber: '2',
      reportMonth: 'Noviembre',
      initialScore: 6.4,
      reinforcementScore: 7.2,
      finalScore: 6.8,
      notifStudent: true,
      notifGuardian: true,
      notifDECE: true,
      nee: 'NO',
      guardianNameCI: 'Representante Legal (ejemplo)',
      guardianAgreement: 'Compromiso académico suscrito en Bachillerato / Seguimiento de laboratorio',
      attendanceDays: [true, true, true, false, true],
      attendanceNote: 'Ejemplo de BGU para revisión y posterior eliminación.',
      planItems: [
        {
          id: 'plan-demo-1bgu',
          destreza:
            'TEC.ROB.BGU. Integrar lectura de sensores analógicos y control PWM en prototipos funcionales de laboratorio.',
          objetivo:
            'O.TEC.ROB.BGU. Demostrar dominio práctico de circuitos de control y depuración de código embebido.',
          modalidad: 'Presencial',
          tipoAtencion: 'Tutoría individual',
          duracion: '5 días',
          estrategia: secondStrategyKey,
          actividad: ESTRATEGIAS_CATALOG[secondStrategyKey][0].act,
          evidencia: ESTRATEGIAS_CATALOG[secondStrategyKey][0].ev,
        },
      ],
      logro: LOGROS_CATALOG[3],
      dificultad: DIFICULTADES_CATALOG[2],
      sugerencia: SUGERENCIAS_CATALOG[2],
      decision: DECISIONES_CATALOG[1].id,
      obsNota: OBSERVACIONES_NOTA_CATALOG[2],
      ppffNotifFinal: 'Caso de ejemplo · BGU',
      deceResponsible: 'DECE Institucional',
      directorArea: 'Coordinación Académica',
      authorityName: 'Rectorado',
      consolidatedReport: '',
      notificationLogs: [
        {
          id: 'nlog-demo-1bgu-a',
          recipient: 'ambos',
          recipientLabel: 'Estudiante y Representante (Ejemplo BGU)',
          dayOfWeek: 'Jueves',
          date: '24/12/2026',
          time: '14:10:00',
          isoTimestamp: '2026-12-24T14:10:00-05:00',
          channel: 'App Familiar + Acta PPFF',
          detail: 'Ejemplo de Alerta Temprana en 1.º BGU por nota sumativa 6.40/10.',
          actorName: 'Ing. Juan Carlos Montenegro Layedra',
        },
      ],
      startDate: yesterdayDate,
      endDate: inSixDaysISO,
      updatedAt: todayISO,
    },
  ];
}
