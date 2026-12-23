import {
  Activity,
  ActivityType,
  DayOfWeek,
  EarlyAlertEvalOrigin,
  EvaluationModel,
  GradeEntry,
  LawPresetId,
  MieeReinforcementMode,
  QualitativeCode,
  ScheduleSlot,
  Subject,
} from '../types/education';

export const DAYS_OF_WEEK: DayOfWeek[] = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];

export function normalizeSlotIdPart(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]/g, '');
}

export interface TimeBlock {
  index: number;
  label: string;
  subLabel?: string;
  start: string;
  end: string;
}

export interface CourseScheduleRow extends TimeBlock {
  kind: 'class' | 'recreo';
}

// Unified 40-minute institutional clock grid from 08:00 to 14:00.
// Block 3 (10:00-10:40): Recreo Escuela / 4.ª Hora Colegio
// Block 4 (10:40-11:20): 4.ª Hora Escuela / Recreo Colegio
// Block 8 (13:20-14:00): 8.ª Hora Colegio (Escuela termina a las 13:20)
export const SCHOOL_TIME_BLOCKS: TimeBlock[] = [
  { index: 0, label: '1.ª Hora', start: '08:00', end: '08:40' },
  { index: 1, label: '2.ª Hora', start: '08:40', end: '09:20' },
  { index: 2, label: '3.ª Hora', start: '09:20', end: '10:00' },
  { index: 3, label: '10:00–10:40', subLabel: 'Recreo Esc. / 4.ª Col.', start: '10:00', end: '10:40' },
  { index: 4, label: '10:40–11:20', subLabel: '4.ª Esc. / Recreo Col.', start: '10:40', end: '11:20' },
  { index: 5, label: '5.ª Hora', start: '11:20', end: '12:00' },
  { index: 6, label: '6.ª Hora', start: '12:00', end: '12:40' },
  { index: 7, label: '7.ª Hora', subLabel: 'Fin Escuela 13:20', start: '12:40', end: '13:20' },
  { index: 8, label: '8.ª Hora', subLabel: 'Solo Colegio · Fin 14:00', start: '13:20', end: '14:00' },
];

export function getCourseTimeBlocks(
  stage: 'egb_inicial_media' | 'egb_superior_bgu'
): CourseScheduleRow[] {
  if (stage === 'egb_inicial_media') {
    // Escuela (1.º a 7.º EGB): 08:00 - 13:20, recreo 10:00 - 10:40
    return [
      { kind: 'class', index: 0, label: '1.ª Hora', start: '08:00', end: '08:40' },
      { kind: 'class', index: 1, label: '2.ª Hora', start: '08:40', end: '09:20' },
      { kind: 'class', index: 2, label: '3.ª Hora', start: '09:20', end: '10:00' },
      { kind: 'recreo', index: 3, label: 'Recreo Escuela', start: '10:00', end: '10:40' },
      { kind: 'class', index: 4, label: '4.ª Hora', start: '10:40', end: '11:20' },
      { kind: 'class', index: 5, label: '5.ª Hora', start: '11:20', end: '12:00' },
      { kind: 'class', index: 6, label: '6.ª Hora', start: '12:00', end: '12:40' },
      { kind: 'class', index: 7, label: '7.ª Hora', start: '12:40', end: '13:20' },
    ];
  }

  // Colegio (8.º EGB a 3.º BGU): 08:00 - 14:00, recreo 10:40 - 11:20
  return [
    { kind: 'class', index: 0, label: '1.ª Hora', start: '08:00', end: '08:40' },
    { kind: 'class', index: 1, label: '2.ª Hora', start: '08:40', end: '09:20' },
    { kind: 'class', index: 2, label: '3.ª Hora', start: '09:20', end: '10:00' },
    { kind: 'class', index: 3, label: '4.ª Hora', start: '10:00', end: '10:40' },
    { kind: 'recreo', index: 4, label: 'Recreo Colegio', start: '10:40', end: '11:20' },
    { kind: 'class', index: 5, label: '5.ª Hora', start: '11:20', end: '12:00' },
    { kind: 'class', index: 6, label: '6.ª Hora', start: '12:00', end: '12:40' },
    { kind: 'class', index: 7, label: '7.ª Hora', start: '12:40', end: '13:20' },
    { kind: 'class', index: 8, label: '8.ª Hora', start: '13:20', end: '14:00' },
  ];
}

export const ACTIVITY_TYPE_LABELS: Record<ActivityType, string> = {
  tarea: 'Tareas',
  leccion: 'Lecciones',
  taller: 'Actividad Individual',
  proyecto: 'Actividad Grupal',
  interdisciplinar: 'Proyecto Interdisciplinar',
  examen: 'Examen Trimestral',
};

export const ACTIVITY_TYPE_SHORT_LABELS: Record<ActivityType, string> = {
  tarea: 'Tareas',
  leccion: 'Lecciones',
  taller: 'Individuales',
  proyecto: 'Grupales',
  interdisciplinar: 'Interdisciplinar',
  examen: 'Examen',
};

export const ACTIVITY_TYPE_ORDER: ActivityType[] = [
  'tarea',
  'leccion',
  'taller',
  'proyecto',
  'interdisciplinar',
  'examen',
];

export const LAW_PRESETS: Record<LawPresetId, EvaluationModel> = {
  loei_trimestral_70_30: {
    presetId: 'loei_trimestral_70_30',
    lawReferenceName: 'Reglamento LOEI · Modelo Trimestral Vigente (70% / 30%)',
    regimeLabel: 'Régimen Trimestral · Escala sobre 10.00',
    scaleMax: 10,
    passingScore: 7,
    mieeReinforcementMode: 'insumo_adicional',
    weights: {
      tarea: 25,
      leccion: 25,
      taller: 10,
      proyecto: 10,
      interdisciplinar: 10,
      examen: 20,
    },
  },
  clasico_quimestral_80_20: {
    presetId: 'clasico_quimestral_80_20',
    lawReferenceName: 'Modelo Parciales + Examen Final (80% / 20%)',
    regimeLabel: 'Régimen por Parciales · Escala sobre 10.00',
    scaleMax: 10,
    passingScore: 7,
    mieeReinforcementMode: 'insumo_adicional',
    weights: {
      tarea: 28,
      leccion: 28,
      taller: 12,
      proyecto: 12,
      interdisciplinar: 0,
      examen: 20,
    },
  },
  competencias_60_40: {
    presetId: 'competencias_60_40',
    lawReferenceName: 'Evaluación por Competencias y Proyectos (60% / 40%)',
    regimeLabel: 'Enfoque Formativo + Evidencia Integradora',
    scaleMax: 10,
    passingScore: 7,
    mieeReinforcementMode: 'insumo_adicional',
    weights: {
      tarea: 20,
      leccion: 20,
      taller: 10,
      proyecto: 10,
      interdisciplinar: 10,
      examen: 30,
    },
  },
  personalizado: {
    presetId: 'personalizado',
    lawReferenceName: 'Modelo Institucional Personalizado',
    regimeLabel: 'Ponderación ajustada por Junta Académica',
    scaleMax: 10,
    passingScore: 7,
    mieeReinforcementMode: 'insumo_adicional',
    weights: {
      tarea: 25,
      leccion: 25,
      taller: 10,
      proyecto: 10,
      interdisciplinar: 10,
      examen: 20,
    },
  },
};

export interface QualitativeInfo {
  code: QualitativeCode;
  label: string;
  statusText: string;
  tone: 'emerald' | 'blue' | 'amber' | 'red';
}

export function getQualitativeScale(score: number | null): QualitativeInfo {
  if (score === null || Number.isNaN(score)) {
    return {
      code: 'PAR',
      label: 'Sin calificaciones registradas',
      statusText: 'Pendiente',
      tone: 'amber',
    };
  }
  if (score >= 9.0) {
    return {
      code: 'DAR',
      label: 'Domina los aprendizajes requeridos',
      statusText: 'Aprobado',
      tone: 'emerald',
    };
  }
  if (score >= 7.0) {
    return {
      code: 'AAR',
      label: 'Alcanza los aprendizajes requeridos',
      statusText: 'Aprobado',
      tone: 'blue',
    };
  }
  if (score >= 4.01) {
    return {
      code: 'PAR',
      label: 'Próximo a alcanzar los aprendizajes',
      statusText: 'Supletorio / Refuerzo',
      tone: 'amber',
    };
  }
  return {
    code: 'NAR',
    label: 'No alcanza los aprendizajes requeridos',
    statusText: 'En riesgo',
    tone: 'red',
  };
}

export interface StudentSubjectComputed {
  componentAverages: Record<ActivityType, number | null>;
  formativeWeighted: number | null;
  summativeWeighted: number | null;
  finalScore: number | null;
  qualitative: QualitativeInfo;
  gradedCount: number;
  totalActivities: number;
}

export function computeStudentSubjectGrades(
  studentId: string,
  subjectId: string,
  periodId: string,
  activities: Activity[],
  grades: GradeEntry[],
  model: EvaluationModel
): StudentSubjectComputed {
  const subjectActivities = activities.filter(
    (a) => a.subjectId === subjectId && a.periodId === periodId
  );

  const types: ActivityType[] = [
    'tarea',
    'leccion',
    'taller',
    'proyecto',
    'interdisciplinar',
    'examen',
  ];
  const componentAverages: Record<ActivityType, number | null> = {
    tarea: null,
    leccion: null,
    taller: null,
    proyecto: null,
    interdisciplinar: null,
    examen: null,
  };

  let gradedCount = 0;

  for (const type of types) {
    const actsOfType = subjectActivities.filter((a) => a.type === type);
    const nonRatScores: number[] = [];
    const ratScores: number[] = [];
    for (const act of actsOfType) {
      const entry = grades.find((g) => g.studentId === studentId && g.activityId === act.id);
      if (entry && entry.score !== null && !Number.isNaN(entry.score)) {
        // Normalize to scaleMax (10) in case an activity had a different maxScore
        const normalized = (entry.score / (act.maxScore || 10)) * model.scaleMax;
        if (act.id.startsWith('act-rat-')) {
          ratScores.push(normalized);
        } else {
          nonRatScores.push(normalized);
        }
        gradedCount++;
      }
    }
    const allScores = [...nonRatScores, ...ratScores];
    if (allScores.length > 0) {
      const combinedSum = allScores.reduce((acc, s) => acc + s, 0);
      const combinedAvg = truncateToTwoDecimals(combinedSum / allScores.length);
      if (ratScores.length > 0) {
        const nonRatAvg =
          nonRatScores.length > 0
            ? truncateToTwoDecimals(
                nonRatScores.reduce((acc, s) => acc + s, 0) / nonRatScores.length
              )
            : 0;
        // Regla Art. 10 AM MINEDEC-2026-00082-A: tope 7,00 si el promedio del bloque sin refuerzo estaba en alerta (< 7,00);
        // si el bloque ya alcanzaba >= 7,00 (p. ej. {5, 8, 8, 9} = 7,50) y se suma el insumo de refuerzo, se conserva el promedio real (8,00).
        if (nonRatScores.length === 0 || nonRatAvg < 7.0) {
          componentAverages[type] = truncateToTwoDecimals(Math.min(combinedAvg, 7.0));
        } else {
          componentAverages[type] = combinedAvg;
        }
      } else {
        componentAverages[type] = combinedAvg;
      }
    }
  }

  // Re-normalize across active components that have grades so partial term scores reflect real current standing
  let activeWeightSum = 0;
  let weightedSum = 0;
  let formativeActiveWeight = 0;
  let formativeWeightedSum = 0;
  let summativeActiveWeight = 0;
  let summativeWeightedSum = 0;

  for (const type of types) {
    const avg = componentAverages[type];
    const weight = model.weights[type];
    if (avg !== null && weight > 0) {
      activeWeightSum += weight;
      weightedSum += avg * weight;
      if (type !== 'examen' && type !== 'interdisciplinar') {
        formativeActiveWeight += weight;
        formativeWeightedSum += avg * weight;
      } else {
        summativeActiveWeight += weight;
        summativeWeightedSum += avg * weight;
      }
    }
  }

  const formativeWeighted =
    formativeActiveWeight > 0
      ? truncateToTwoDecimals(formativeWeightedSum / formativeActiveWeight)
      : null;

  const summativeWeighted =
    summativeActiveWeight > 0
      ? truncateToTwoDecimals(summativeWeightedSum / summativeActiveWeight)
      : null;

  const finalScore =
    activeWeightSum > 0 ? truncateToTwoDecimals(weightedSum / activeWeightSum) : null;

  return {
    componentAverages,
    formativeWeighted,
    summativeWeighted,
    finalScore,
    qualitative: getQualitativeScale(finalScore),
    gradedCount,
    totalActivities: subjectActivities.length,
  };
}

export function computeStudentOverallAverage(
  studentId: string,
  courseId: string,
  periodId: string,
  subjects: Subject[],
  activities: Activity[],
  grades: GradeEntry[],
  model: EvaluationModel
): { average: number | null; qualitative: QualitativeInfo } {
  const courseSubjects = subjects.filter((s) => s.courseId === courseId);
  const scores: number[] = [];
  for (const subj of courseSubjects) {
    const computed = computeStudentSubjectGrades(
      studentId,
      subj.id,
      periodId,
      activities,
      grades,
      model
    );
    if (computed.finalScore !== null) {
      scores.push(computed.finalScore);
    }
  }
  if (scores.length === 0) {
    return { average: null, qualitative: getQualitativeScale(null) };
  }
  const average = truncateToTwoDecimals(scores.reduce((a, b) => a + b, 0) / scores.length);
  return { average, qualitative: getQualitativeScale(average) };
}

export function generateConflictFreeSchedule(
  courseId: string,
  classroom: string,
  courseSubjects: Subject[],
  otherCourseSlots: ScheduleSlot[],
  courseStage: 'egb_inicial_media' | 'egb_superior_bgu' = 'egb_inicial_media'
): { slots: ScheduleSlot[]; unplacedHours: { subjectName: string; remaining: number }[] } {
  const newSlots: ScheduleSlot[] = [];
  const occupiedByCourse = new Set<string>();
  const teacherBusyAt = new Set<string>();
  const validClassBlocks = getCourseTimeBlocks(courseStage).filter(
    (b) => b.kind === 'class'
  );

  for (const slot of otherCourseSlots) {
    teacherBusyAt.add(`${slot.day}::${slot.blockIndex}::${slot.teacherName.trim().toLowerCase()}`);
  }

  // Sort subjects descending by weekly hours to place heaviest loads first
  const sortedSubjects = [...courseSubjects].sort((a, b) => b.weeklyHours - a.weeklyHours);
  const unplacedHours: { subjectName: string; remaining: number }[] = [];

  for (const subject of sortedSubjects) {
    let remaining = subject.weeklyHours;
    const teacherKey = subject.teacherName.trim().toLowerCase();
    const daysCountForSubject: Record<DayOfWeek, number> = {
      Lunes: 0,
      Martes: 0,
      Miércoles: 0,
      Jueves: 0,
      Viernes: 0,
    };

    // Pass 1: place max 1 hour per day to balance weekly rhythm; Pass 2: allow 2 hours/day if needed
    for (let maxPerDay = 1; maxPerDay <= 3 && remaining > 0; maxPerDay++) {
      // Order days by fewest occurrences of this subject so classes distribute evenly
      const orderedDays = [...DAYS_OF_WEEK].sort(
        (d1, d2) => daysCountForSubject[d1] - daysCountForSubject[d2]
      );

      for (const day of orderedDays) {
        if (remaining <= 0) break;
        if (daysCountForSubject[day] >= maxPerDay) continue;

        for (const block of validClassBlocks) {
          if (remaining <= 0) break;
          if (daysCountForSubject[day] >= maxPerDay) break;

          const cellKey = `${day}::${block.index}`;
          const tKey = `${day}::${block.index}::${teacherKey}`;

          if (!occupiedByCourse.has(cellKey) && !teacherBusyAt.has(tKey)) {
            occupiedByCourse.add(cellKey);
            teacherBusyAt.add(tKey);
            daysCountForSubject[day] += 1;
            remaining -= 1;

            newSlots.push({
              id: `slot-${normalizeSlotIdPart(courseId)}-${normalizeSlotIdPart(day)}-${block.index}`,
              courseId,
              day,
              blockIndex: block.index,
              subjectId: subject.id,
              teacherName: subject.teacherName,
              room: classroom,
            });
          }
        }
      }
    }

    if (remaining > 0) {
      unplacedHours.push({ subjectName: subject.name, remaining });
    }
  }

  return { slots: newSlots, unplacedHours };
}

// Strict truncation to 2 decimal places without rounding (Art. 8 AM MINEDEC-2026-00082-A)
export function truncateToTwoDecimals(num: number): number {
  return Math.trunc(Number(num) * 100) / 100;
}

export interface EarlyAlertScoreResult {
  finalScore: number | null;
  statusLabel: string;
  statusTone: 'danger' | 'warn' | 'ok' | 'info';
  entersRoute: boolean;
  capApplied: number;
}

export function computeEarlyAlertFinalScore(
  initialScore: number | null,
  reinforcementScore: number | null,
  evalOrigin: EarlyAlertEvalOrigin
): EarlyAlertScoreResult {
  if (initialScore === null || Number.isNaN(initialScore)) {
    return {
      finalScore: null,
      statusLabel: 'Sin nota',
      statusTone: 'info',
      entersRoute: false,
      capApplied: 7.0,
    };
  }

  const ini = truncateToTwoDecimals(initialScore);
  let entersRoute = false;
  let statusLabel = 'Alcanza aprendizaje (≥ 7,00)';
  let statusTone: EarlyAlertScoreResult['statusTone'] = 'ok';

  if (ini < 7.0) {
    entersRoute = true;
    statusLabel = ini <= 4.0 ? 'Alerta Crítica (≤ 4,00)' : 'Ruta Bajo Desempeño (< 7,00)';
    statusTone = 'danger';
  } else if (evalOrigin === 'sumativa_directa' && ini > 7.0 && ini < 9.0) {
    entersRoute = true;
    statusLabel = 'Mejora Directa (7,01–8,99)';
    statusTone = 'warn';
  }

  if (reinforcementScore === null || Number.isNaN(reinforcementScore)) {
    return {
      finalScore: null,
      statusLabel,
      statusTone,
      entersRoute,
      capApplied: evalOrigin === 'sumativa_directa' && ini > 7.0 && ini < 9.0 ? 9.0 : 7.0,
    };
  }

  const ref = truncateToTwoDecimals(reinforcementScore);
  const tope = evalOrigin === 'sumativa_directa' && ini > 7.0 && ini < 9.0 ? 9.0 : 7.0;

  // If reinforcement score does not exceed initial score, keep initial score (Tablas 28 & 33 Instructivo 2026)
  if (ref <= ini) {
    return {
      finalScore: ini,
      statusLabel,
      statusTone,
      entersRoute,
      capApplied: tope,
    };
  }

  const avg = truncateToTwoDecimals((ini + ref) / 2);
  const finalScore = ini < tope ? Math.min(avg, tope) : ini;

  return {
    finalScore,
    statusLabel,
    statusTone,
    entersRoute,
    capApplied: tope,
  };
}

export interface RatBlockSimulation {
  mode: MieeReinforcementMode;
  activityType: ActivityType;
  activityTypeLabel: string;
  initialCount: number;
  resultingCount: number;
  initialBlockAvg: number | null;
  resultingBlockAvg: number | null;
  insumoFinalScore: number | null;
  capApplied: number;
  blockCappedAtSeven: boolean;
  initialPreservedScore: number;
  summaryText: string;
}

export function computeRatBlockSimulation(params: {
  studentId: string;
  subjectId: string;
  periodId: string;
  activityType: ActivityType;
  targetActivityId?: string;
  ratActivityId?: string;
  initialScore: number;
  reinforcementScore: number | null;
  evalOrigin: EarlyAlertEvalOrigin;
  mieeMode: MieeReinforcementMode;
  activities: Activity[];
  grades: GradeEntry[];
  scaleMax: number;
}): RatBlockSimulation {
  const {
    studentId,
    subjectId,
    periodId,
    activityType,
    targetActivityId,
    ratActivityId,
    initialScore,
    reinforcementScore,
    evalOrigin,
    mieeMode,
    activities,
    grades,
    scaleMax,
  } = params;

  const ini = truncateToTwoDecimals(initialScore);
  const scale = scaleMax || 10;
  const actsOfType = activities.filter(
    (a) => a.subjectId === subjectId && a.periodId === periodId && a.type === activityType
  );
  const directCalc = computeEarlyAlertFinalScore(ini, reinforcementScore, evalOrigin);
  const label = ACTIVITY_TYPE_LABELS[activityType];

  if (mieeMode === 'insumo_adicional') {
    const nonRatScores: number[] = [];
    const otherRatScores: number[] = [];
    for (const act of actsOfType) {
      if (ratActivityId && act.id === ratActivityId) continue;
      const entry = grades.find((g) => g.studentId === studentId && g.activityId === act.id);
      if (entry && entry.score !== null && !Number.isNaN(entry.score)) {
        const norm = truncateToTwoDecimals((entry.score / (act.maxScore || 10)) * scale);
        if (act.id.startsWith('act-rat-')) {
          otherRatScores.push(norm);
        } else {
          nonRatScores.push(norm);
        }
      }
    }

    const baseScores =
      nonRatScores.length + otherRatScores.length > 0
        ? [...nonRatScores, ...otherRatScores]
        : [ini];
    const initialCount = baseScores.length;
    const initialBlockAvg = truncateToTwoDecimals(
      baseScores.reduce((acc, s) => acc + s, 0) / initialCount
    );

    if (reinforcementScore === null || Number.isNaN(reinforcementScore)) {
      return {
        mode: mieeMode,
        activityType,
        activityTypeLabel: label,
        initialCount,
        resultingCount: initialCount,
        initialBlockAvg,
        resultingBlockAvg: null,
        insumoFinalScore: null,
        capApplied: 7.0,
        blockCappedAtSeven: false,
        initialPreservedScore: ini,
        summaryText: `Sin nota de refuerzo ingresada. Bloque ${label} actual (${initialCount} insumos): ${initialBlockAvg.toFixed(2)}.`,
      };
    }

    const reinf = truncateToTwoDecimals(reinforcementScore);
    const nonRatAvg =
      nonRatScores.length > 0
        ? truncateToTwoDecimals(nonRatScores.reduce((acc, s) => acc + s, 0) / nonRatScores.length)
        : ini;
    const afterScores = [...baseScores, reinf];
    const resultingCount = afterScores.length;
    const rawAfter = truncateToTwoDecimals(
      afterScores.reduce((acc, s) => acc + s, 0) / resultingCount
    );
    const needsCap = nonRatScores.length === 0 || nonRatAvg < 7.0;
    const blockCappedAtSeven = needsCap && rawAfter > 7.0;
    const resultingBlockAvg = blockCappedAtSeven ? 7.0 : rawAfter;

    const summaryText = `Opción A (5.º Insumo en ${label}): Nota inicial ${ini.toFixed(2)} respaldada intacta + Refuerzo ${reinf.toFixed(2)} -> Bloque de ${initialCount} a ${resultingCount} insumos (${initialBlockAvg.toFixed(2)} -> ${resultingBlockAvg.toFixed(2)}${blockCappedAtSeven ? ', tope 7,00 Art. 10' : ''}).`;

    return {
      mode: mieeMode,
      activityType,
      activityTypeLabel: label,
      initialCount,
      resultingCount,
      initialBlockAvg,
      resultingBlockAvg,
      insumoFinalScore: reinf,
      capApplied: 7.0,
      blockCappedAtSeven,
      initialPreservedScore: ini,
      summaryText,
    };
  }

  // Opción B: Promedio Directo con el Insumo Afectado (Tope 7,00 / 9,00 en mejora directa)
  const initialScoresList: number[] = [];
  const afterScoresList: number[] = [];
  let matchedTarget = false;

  for (const act of actsOfType) {
    if (ratActivityId && act.id === ratActivityId && targetActivityId) continue;
    const entry = grades.find((g) => g.studentId === studentId && g.activityId === act.id);
    if (targetActivityId && act.id === targetActivityId) {
      matchedTarget = true;
      initialScoresList.push(ini);
      afterScoresList.push(directCalc.finalScore ?? ini);
    } else if (entry && entry.score !== null && !Number.isNaN(entry.score)) {
      const norm = truncateToTwoDecimals((entry.score / (act.maxScore || 10)) * scale);
      initialScoresList.push(norm);
      afterScoresList.push(norm);
    }
  }

  if (!matchedTarget) {
    initialScoresList.push(ini);
    afterScoresList.push(directCalc.finalScore ?? ini);
  }

  const count = initialScoresList.length;
  const initialBlockAvg = truncateToTwoDecimals(
    initialScoresList.reduce((acc, s) => acc + s, 0) / count
  );
  const resultingBlockAvg =
    directCalc.finalScore !== null
      ? truncateToTwoDecimals(afterScoresList.reduce((acc, s) => acc + s, 0) / count)
      : null;
  const wasCapped =
    reinforcementScore !== null &&
    directCalc.finalScore !== null &&
    truncateToTwoDecimals((ini + truncateToTwoDecimals(reinforcementScore)) / 2) >
      directCalc.capApplied &&
    ini < directCalc.capApplied;

  const summaryText =
    reinforcementScore !== null && directCalc.finalScore !== null && resultingBlockAvg !== null
      ? `Opción B (Promedio Directo en ${label}): Inicial ${ini.toFixed(2)} + Refuerzo ${truncateToTwoDecimals(reinforcementScore).toFixed(2)} -> Insumo ${directCalc.finalScore.toFixed(2)} (tope ${directCalc.capApplied.toFixed(2)}); Bloque ${initialBlockAvg.toFixed(2)} -> ${resultingBlockAvg.toFixed(2)}. Respaldo inicial conservado.`
      : `Sin nota de refuerzo ingresada. Bloque ${label} actual (${count} insumos): ${initialBlockAvg.toFixed(2)}.`;

  return {
    mode: mieeMode,
    activityType,
    activityTypeLabel: label,
    initialCount: count,
    resultingCount: count,
    initialBlockAvg,
    resultingBlockAvg,
    insumoFinalScore: directCalc.finalScore,
    capApplied: directCalc.capApplied,
    blockCappedAtSeven: wasCapped,
    initialPreservedScore: ini,
    summaryText,
  };
}

