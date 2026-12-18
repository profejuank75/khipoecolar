import {
  Activity,
  ActivityType,
  DayOfWeek,
  EvaluationModel,
  GradeEntry,
  LawPresetId,
  QualitativeCode,
  ScheduleSlot,
  Subject,
} from '../types/education';

export const DAYS_OF_WEEK: DayOfWeek[] = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];

export interface TimeBlock {
  index: number;
  label: string;
  start: string;
  end: string;
}

export const SCHOOL_TIME_BLOCKS: TimeBlock[] = [
  { index: 0, label: '1.ª Hora', start: '07:15', end: '08:00' },
  { index: 1, label: '2.ª Hora', start: '08:00', end: '08:45' },
  { index: 2, label: '3.ª Hora', start: '08:45', end: '09:30' },
  { index: 3, label: '4.ª Hora', start: '10:00', end: '10:45' },
  { index: 4, label: '5.ª Hora', start: '10:45', end: '11:30' },
  { index: 5, label: '6.ª Hora', start: '11:30', end: '12:15' },
  { index: 6, label: '7.ª Hora', start: '12:15', end: '13:00' },
];

export const ACTIVITY_TYPE_LABELS: Record<ActivityType, string> = {
  tarea: 'Tarea / Deber',
  leccion: 'Lección',
  taller: 'Taller / Práctica',
  proyecto: 'Proyecto / Grupal',
  examen: 'Examen Sumativo',
};

export const LAW_PRESETS: Record<LawPresetId, EvaluationModel> = {
  loei_trimestral_70_30: {
    presetId: 'loei_trimestral_70_30',
    lawReferenceName: 'Reglamento LOEI · Modelo Trimestral Vigente (70% / 30%)',
    regimeLabel: 'Régimen Trimestral · Escala sobre 10.00',
    scaleMax: 10,
    passingScore: 7,
    weights: {
      tarea: 20,
      leccion: 20,
      taller: 15,
      proyecto: 15,
      examen: 30,
    },
  },
  clasico_quimestral_80_20: {
    presetId: 'clasico_quimestral_80_20',
    lawReferenceName: 'Modelo Parciales + Examen Final (80% / 20%)',
    regimeLabel: 'Régimen por Parciales · Escala sobre 10.00',
    scaleMax: 10,
    passingScore: 7,
    weights: {
      tarea: 25,
      leccion: 25,
      taller: 15,
      proyecto: 15,
      examen: 20,
    },
  },
  competencias_60_40: {
    presetId: 'competencias_60_40',
    lawReferenceName: 'Evaluación por Competencias y Proyectos (60% / 40%)',
    regimeLabel: 'Enfoque Formativo + Evidencia Integradora',
    scaleMax: 10,
    passingScore: 7,
    weights: {
      tarea: 15,
      leccion: 15,
      taller: 15,
      proyecto: 15,
      examen: 40,
    },
  },
  personalizado: {
    presetId: 'personalizado',
    lawReferenceName: 'Modelo Institucional Personalizado',
    regimeLabel: 'Ponderación ajustada por Junta Académica',
    scaleMax: 10,
    passingScore: 7,
    weights: {
      tarea: 20,
      leccion: 20,
      taller: 15,
      proyecto: 15,
      examen: 30,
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

  const types: ActivityType[] = ['tarea', 'leccion', 'taller', 'proyecto', 'examen'];
  const componentAverages: Record<ActivityType, number | null> = {
    tarea: null,
    leccion: null,
    taller: null,
    proyecto: null,
    examen: null,
  };

  let gradedCount = 0;

  for (const type of types) {
    const actsOfType = subjectActivities.filter((a) => a.type === type);
    const scores: number[] = [];
    for (const act of actsOfType) {
      const entry = grades.find((g) => g.studentId === studentId && g.activityId === act.id);
      if (entry && entry.score !== null && !Number.isNaN(entry.score)) {
        // Normalize to scaleMax (10) in case an activity had a different maxScore
        const normalized = (entry.score / (act.maxScore || 10)) * model.scaleMax;
        scores.push(normalized);
        gradedCount++;
      }
    }
    if (scores.length > 0) {
      const sum = scores.reduce((acc, s) => acc + s, 0);
      componentAverages[type] = Number((sum / scores.length).toFixed(2));
    }
  }

  // Re-normalize across active components that have grades so partial term scores reflect real current standing
  let activeWeightSum = 0;
  let weightedSum = 0;
  let formativeActiveWeight = 0;
  let formativeWeightedSum = 0;

  for (const type of types) {
    const avg = componentAverages[type];
    const weight = model.weights[type];
    if (avg !== null && weight > 0) {
      activeWeightSum += weight;
      weightedSum += avg * weight;
      if (type !== 'examen') {
        formativeActiveWeight += weight;
        formativeWeightedSum += avg * weight;
      }
    }
  }

  const formativeWeighted =
    formativeActiveWeight > 0
      ? Number((formativeWeightedSum / formativeActiveWeight).toFixed(2))
      : null;

  const summativeWeighted = componentAverages.examen;

  const finalScore =
    activeWeightSum > 0 ? Number((weightedSum / activeWeightSum).toFixed(2)) : null;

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
  const average = Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2));
  return { average, qualitative: getQualitativeScale(average) };
}

export function generateConflictFreeSchedule(
  courseId: string,
  classroom: string,
  courseSubjects: Subject[],
  otherCourseSlots: ScheduleSlot[]
): { slots: ScheduleSlot[]; unplacedHours: { subjectName: string; remaining: number }[] } {
  const newSlots: ScheduleSlot[] = [];
  const occupiedByCourse = new Set<string>();
  const teacherBusyAt = new Set<string>();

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

        for (const block of SCHOOL_TIME_BLOCKS) {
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
              id: `slot-${courseId}-${day}-${block.index}`,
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
