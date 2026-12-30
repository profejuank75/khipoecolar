import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileCheck2,
  FileSpreadsheet,
  Plus,
  Scale,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  ACTIVITY_TYPE_LABELS,
  ACTIVITY_TYPE_ORDER,
  ACTIVITY_TYPE_SHORT_LABELS,
  DEFAULT_ANDES_MIEE_CONFIG,
  computeGradeImprovement,
  computeStudentSubjectGrades,
  getImprovementStatusMeta,
} from '../utils/evaluation';
import {
  Activity,
  ActivityType,
  EarlyAlertCase,
  EarlyAlertPrefill,
  GradeEntry,
  GradeImprovementProcedure,
  Student,
  TeacherProfile,
  UserRole,
  canViewAllAcademicRecords,
  canViewMieeConfig,
} from '../types/education';
import { MinEducNormativaModal } from './MinEducNormativaModal';
import { MieeConfigPanel } from './MieeConfigPanel';
import { TeacherSubmissionModal } from './TeacherSubmissionModal';

interface GradebookAndLawProps {
  initialCourseId?: string;
  initialSubjectId?: string;
  lockedCourseId?: string;
  onBackToMyCourses?: () => void;
  currentTeacher?: TeacherProfile | null;
  activeRole?: UserRole;
  actorName?: string;
  onActivateEarlyAlert?: (prefill: EarlyAlertPrefill) => void;
}

interface GradeScoreInputProps {
  value: number | null | undefined;
  submitted?: boolean;
  isRatActivity?: boolean;
  backupHint?: string;
  onChange: (nextScore: number | null) => void;
}

const GradeScoreInput: React.FC<GradeScoreInputProps> = ({
  value,
  submitted,
  isRatActivity,
  backupHint,
  onChange,
}) => {
  const [draft, setDraft] = useState<string>(
    value !== null && value !== undefined ? String(value) : ''
  );

  useEffect(() => {
    setDraft(value !== null && value !== undefined ? String(value) : '');
  }, [value]);

  const commit = (raw: string) => {
    const trimmed = raw.trim().replace(',', '.');
    if (trimmed === '') {
      setDraft('');
      onChange(null);
      return;
    }
    const parsed = Number(trimmed);
    if (Number.isNaN(parsed)) {
      setDraft(value !== null && value !== undefined ? String(value) : '');
      return;
    }
    const clamped = Number(Math.max(0, Math.min(10, parsed)).toFixed(2));
    setDraft(String(clamped));
    onChange(clamped);
  };

  return (
    <div className="inline-flex flex-col items-end gap-0.5">
      <input
        type="text"
        inputMode="decimal"
        placeholder="—"
        value={draft}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const val = e.target.value.replace(',', '.');
          if (/^\d{0,2}(\.\d{0,2})?$/.test(val)) {
            setDraft(val);
            if (val === '') {
              onChange(null);
            } else {
              const num = Number(val);
              if (!Number.isNaN(num) && num >= 0 && num <= 10) {
                onChange(num);
              }
            }
          }
        }}
        onBlur={() => commit(draft)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commit(draft);
            (e.target as HTMLInputElement).blur();
          }
        }}
        className={`w-16 px-2 py-1 text-right font-mono text-xs sm:text-sm border rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white ${
          submitted
            ? 'border-emerald-300'
            : isRatActivity
              ? 'border-blue-300'
              : backupHint
                ? 'border-amber-300'
                : 'border-slate-200'
        }`}
      />
      {submitted && (
        <span className="text-[10px] font-medium text-emerald-700 leading-none">
          Entregado
        </span>
      )}
      {isRatActivity && (
        <span className="text-[10px] font-medium text-blue-700 leading-none whitespace-nowrap">
          Refuerzo RAT
        </span>
      )}
      {backupHint && (
        <span className="text-[10px] font-mono tabular-nums text-amber-700 leading-none whitespace-nowrap">
          {backupHint}
        </span>
      )}
    </div>
  );
};

function extractRatBackupMeta(
  activityId: string,
  observation: string | undefined,
  syncedAlert?: EarlyAlertCase
): { isRat: boolean; hint?: string } {
  const isRatAct = activityId.startsWith('act-rat-');
  const obs = observation ?? '';
  if (obs.includes('Nota inicial respaldada:')) {
    const match = obs.match(/Nota inicial respaldada:\s*([\d.,]+)/);
    return {
      isRat: isRatAct,
      hint: match ? `Respaldo: ${match[1]}` : 'Con respaldo RAT',
    };
  }
  if (obs.includes('respaldada intacta')) {
    const match = obs.match(/Nota inicial\s*([\d.,]+)/);
    return {
      isRat: true,
      hint: match ? `Inic. ${match[1]} intacta` : undefined,
    };
  }
  if (isRatAct) {
    return {
      isRat: true,
      hint: syncedAlert ? `Inic. ${syncedAlert.initialScore.toFixed(2)} intacta` : undefined,
    };
  }
  if (syncedAlert?.syncedActivityId === activityId && syncedAlert.reportEmittedAt) {
    return {
      isRat: false,
      hint: `Respaldo: ${syncedAlert.initialScore.toFixed(2)}`,
    };
  }
  return { isRat: false };
}

const ITEM_GROUP_STYLES: Record<
  ActivityType,
  { headerBg: string; headerText: string; avgBg: string }
> = {
  tarea: {
    headerBg: 'bg-sky-50/90',
    headerText: 'text-sky-900',
    avgBg: 'bg-sky-50/50',
  },
  leccion: {
    headerBg: 'bg-indigo-50/90',
    headerText: 'text-indigo-900',
    avgBg: 'bg-indigo-50/50',
  },
  taller: {
    headerBg: 'bg-slate-100/90',
    headerText: 'text-slate-900',
    avgBg: 'bg-slate-100/60',
  },
  proyecto: {
    headerBg: 'bg-emerald-50/90',
    headerText: 'text-emerald-900',
    avgBg: 'bg-emerald-50/50',
  },
  interdisciplinar: {
    headerBg: 'bg-purple-50/90',
    headerText: 'text-purple-900',
    avgBg: 'bg-purple-50/50',
  },
  examen: {
    headerBg: 'bg-amber-50/90',
    headerText: 'text-amber-900',
    avgBg: 'bg-amber-50/50',
  },
};

export const GradebookAndLaw: React.FC<GradebookAndLawProps> = ({
  initialCourseId,
  initialSubjectId,
  lockedCourseId,
  onBackToMyCourses,
  currentTeacher,
  activeRole = 'docente',
  actorName = 'Docente Responsable',
  onActivateEarlyAlert,
}) => {
  const {
    state,
    setActivePeriod,
    upsertGrade,
    upsertGradeImprovement,
    createActivity,
  } = useSchool();

  const canConfigureMiee = canViewMieeConfig(activeRole);
  const viewAll = canViewAllAcademicRecords(activeRole) || !currentTeacher;
  const mieeConfig = state.mieeConfig ?? DEFAULT_ANDES_MIEE_CONFIG;

  const visibleSubjects = viewAll
    ? state.subjects
    : state.subjects.filter((s) => s.teacherId === currentTeacher.id);
  const allVisibleCourses = viewAll
    ? state.courses
    : state.courses.filter((c) => visibleSubjects.some((s) => s.courseId === c.id));
  const lockedCourse = lockedCourseId
    ? allVisibleCourses.find((c) => c.id === lockedCourseId)
    : undefined;
  const visibleCourses = lockedCourse ? [lockedCourse] : allVisibleCourses;
  const isCourseLocked = Boolean(lockedCourse);

  const [courseId, setCourseId] = useState<string>(
    lockedCourse?.id ??
      (initialCourseId && visibleCourses.some((c) => c.id === initialCourseId)
        ? initialCourseId
        : visibleCourses[0]?.id || '')
  );
  const effectiveCourseId = lockedCourse
    ? lockedCourse.id
    : visibleCourses.some((c) => c.id === courseId)
      ? courseId
      : (visibleCourses[0]?.id ?? '');
  const courseSubjects = visibleSubjects.filter((s) => s.courseId === effectiveCourseId);
  const [subjectId, setSubjectId] = useState<string>(
    initialSubjectId && courseSubjects.some((s) => s.id === initialSubjectId)
      ? initialSubjectId
      : courseSubjects[0]?.id || ''
  );

  const findExistingAlert = (
    studentId: string,
    subjectIdArg: string,
    activityId?: string
  ) =>
    (state.earlyAlerts ?? []).find(
      (a) =>
        a.studentId === studentId &&
        a.subjectId === subjectIdArg &&
        a.periodId === state.activePeriodId &&
        (activityId
          ? a.activityId === activityId || a.syncedActivityId === activityId
          : true)
    );

  const buildActivityPrefill = (
    studentId: string,
    act: Activity,
    score: number
  ): EarlyAlertPrefill => {
    const isSummative = act.type === 'examen' || act.type === 'interdisciplinar';
    return {
      studentId,
      courseId: effectiveCourseId,
      subjectId: activeSubject?.id ?? '',
      periodId: state.activePeriodId,
      activityId: act.id,
      activityTitle: act.title,
      initialScore: Number(score.toFixed(2)),
      moment: isSummative ? 'cierre_sumativa' : 'formativa_continua',
      evalOrigin: isSummative
        ? score > 7
          ? 'sumativa_directa'
          : 'sumativa_refuerzo'
        : 'formativa',
    };
  };

  const [viewMode, setViewMode] = useState<'leccionario' | 'resumen' | 'estudiante'>(
    'leccionario'
  );
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [showLawEditor, setShowLawEditor] = useState(false);
  const [showQuickCreate, setShowQuickCreate] = useState(false);
  const [showNormativaModal, setShowNormativaModal] = useState(false);
  const [evidenceTarget, setEvidenceTarget] = useState<{
    student: Student;
    activity: Activity;
    entry?: GradeEntry;
  } | null>(null);

  // In-place grade improvement modal state
  const [impTarget, setImpTarget] = useState<{
    studentId: string;
    studentName: string;
    activity: Activity;
    entry?: GradeEntry;
  } | null>(null);
  const [impProcedure, setImpProcedure] =
    useState<GradeImprovementProcedure>('sumativa_refuerzo');
  const [impAdditionalDraft, setImpAdditionalDraft] = useState('');
  const [impRequestDate, setImpRequestDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [impRequestedBy, setImpRequestedBy] = useState('');
  const [impEvidence, setImpEvidence] = useState('');

  const openImprovementModal = (
    studentId: string,
    studentName: string,
    activity: Activity,
    entry?: GradeEntry
  ) => {
    const score = entry?.improvement?.originalScore ?? entry?.score ?? 0;
    const isSummative =
      activity.type === 'examen' || activity.type === 'interdisciplinar';
    const defaultProc: GradeImprovementProcedure =
      entry?.improvement?.procedure ??
      (isSummative
        ? score > 7 && score < 9
          ? 'sumativa_directa'
          : 'sumativa_refuerzo'
        : 'formativa');
    setImpTarget({ studentId, studentName, activity, entry });
    setImpProcedure(defaultProc);
    setImpAdditionalDraft(
      entry?.improvement?.additionalScore !== null &&
        entry?.improvement?.additionalScore !== undefined
        ? String(entry.improvement.additionalScore)
        : ''
    );
    setImpRequestDate(
      entry?.improvement?.requestDate ?? new Date().toISOString().slice(0, 10)
    );
    setImpRequestedBy(entry?.improvement?.requestedBy ?? '');
    setImpEvidence(entry?.improvement?.reinforcementEvidence ?? '');
  };

  // Quick create activity inside Gradebook
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<ActivityType>('tarea');
  const [newDueDate, setNewDueDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );

  const activeSubject =
    courseSubjects.find((s) => s.id === subjectId) ?? courseSubjects[0];
  const courseStudents = state.students.filter((s) => s.courseId === effectiveCourseId);
  const activeStudent =
    courseStudents.find((st) => st.id === selectedStudentId) ?? courseStudents[0];

  const subjectActivities = state.activities
    .filter(
      (a) =>
        a.courseId === effectiveCourseId &&
        a.subjectId === activeSubject?.id &&
        a.periodId === state.activePeriodId
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const otherPeriodWithActivities =
    activeSubject && subjectActivities.length === 0
      ? state.periods
          .filter((p) => p.id !== state.activePeriodId)
          .map((p) => {
            const subjectCount = state.activities.filter(
              (a) =>
                a.courseId === effectiveCourseId &&
                a.subjectId === activeSubject.id &&
                a.periodId === p.id
            ).length;
            const visibleCount = state.activities.filter(
              (a) =>
                a.periodId === p.id &&
                visibleSubjects.some((vs) => vs.id === a.subjectId)
            ).length;
            return { period: p, subjectCount, visibleCount };
          })
          .find((item) => item.subjectCount > 0 || item.visibleCount > 0)
      : undefined;

  const activitiesByType: Record<ActivityType, Activity[]> = {
    tarea: subjectActivities.filter((a) => a.type === 'tarea'),
    leccion: subjectActivities.filter((a) => a.type === 'leccion'),
    taller: subjectActivities.filter((a) => a.type === 'taller'),
    proyecto: subjectActivities.filter((a) => a.type === 'proyecto'),
    interdisciplinar: subjectActivities.filter((a) => a.type === 'interdisciplinar'),
    examen: subjectActivities.filter((a) => a.type === 'examen'),
  };

  const weights = state.evaluationModel.weights;
  const formativeSum =
    weights.tarea + weights.leccion + weights.taller + weights.proyecto;
  const summativeSum = weights.interdisciplinar + weights.examen;
  const weightSum = formativeSum + summativeSum;

  const handleCourseSelect = (nextCourseId: string) => {
    setCourseId(nextCourseId);
    const firstSub = visibleSubjects.find((s) => s.courseId === nextCourseId);
    setSubjectId(firstSub?.id ?? '');
    const firstStu = state.students.find((st) => st.courseId === nextCourseId);
    setSelectedStudentId(firstStu?.id ?? '');
  };

  const handleSaveImprovement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!impTarget) return;
    const orig =
      impTarget.entry?.improvement?.originalScore ?? impTarget.entry?.score ?? 0;
    const parsedAdd =
      impAdditionalDraft.trim() === ''
        ? null
        : Number(impAdditionalDraft.trim().replace(',', '.'));
    const validAdd =
      parsedAdd !== null && !Number.isNaN(parsedAdd)
        ? Math.max(0, Math.min(10, parsedAdd))
        : null;
    const calc = computeGradeImprovement({
      originalScore: orig,
      additionalScore: validAdd,
      procedure: impProcedure,
      miee: mieeConfig,
    });
    const procLabel =
      impProcedure === 'sumativa_directa'
        ? 'Mejora Directa Sumativa'
        : impProcedure === 'sumativa_refuerzo'
          ? 'Sumativa con Refuerzo'
          : 'Mejora Formativa';
    upsertGradeImprovement(
      impTarget.studentId,
      impTarget.activity.id,
      {
        originalScore: orig,
        procedure: impProcedure,
        additionalScore: validAdd,
        finalScore: calc.finalScore,
        status: calc.status,
        requestDate: impRequestDate,
        requestedBy: impRequestedBy.trim() || undefined,
        reinforcementEvidence: impEvidence.trim() || undefined,
        formulaApplied: calc.formulaApplied,
        ruleVersion: mieeConfig.version,
        updatedBy: actorName,
        updatedAt: new Date().toISOString().slice(0, 10),
      },
      `${procLabel} · Orig. ${orig.toFixed(2)} -> Final ${calc.finalScore.toFixed(2)} (${mieeConfig.version})`
    );
    setImpTarget(null);
  };

  const handleQuickCreateActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubject || !effectiveCourseId || !newTitle.trim()) return;
    createActivity({
      courseId: effectiveCourseId,
      subjectId: activeSubject.id,
      periodId: state.activePeriodId,
      title: newTitle.trim(),
      description: `${ACTIVITY_TYPE_LABELS[newType]} registrada desde el leccionario.`,
      type: newType,
      dueDate: newDueDate,
      maxScore: state.evaluationModel.scaleMax,
      published: true,
    });
    setNewTitle('');
    setShowQuickCreate(false);
  };

  // Precompute student grades + class averages
  const studentComputedList = activeSubject
    ? courseStudents.map((st) => ({
        student: st,
        computed: computeStudentSubjectGrades(
          st.id,
          activeSubject.id,
          state.activePeriodId,
          state.activities,
          state.grades,
          state.evaluationModel
        ),
      }))
    : [];

  const getActivityCourseAvg = (actId: string): number | null => {
    const scores = courseStudents
      .map((st) =>
        state.grades.find((g) => g.studentId === st.id && g.activityId === actId)?.score
      )
      .filter((s): s is number => s !== null && s !== undefined);
    if (scores.length === 0) return null;
    return Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2));
  };

  const getItemCourseAvg = (itemType: ActivityType): number | null => {
    const avgs = studentComputedList
      .map((row) => row.computed.componentAverages[itemType])
      .filter((v): v is number => v !== null);
    if (avgs.length === 0) return null;
    return Number((avgs.reduce((a, b) => a + b, 0) / avgs.length).toFixed(2));
  };

  const getOverallCourseMetricAvg = (
    pick: (c: (typeof studentComputedList)[number]['computed']) => number | null
  ): number | null => {
    const vals = studentComputedList
      .map((r) => pick(r.computed))
      .filter((v): v is number => v !== null);
    if (vals.length === 0) return null;
    return Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2));
  };

  const handleExportGradebookCSV = () => {
    if (!activeSubject) return;
    const courseName =
      visibleCourses.find((c) => c.id === effectiveCourseId)?.name ?? '';

    const groupedActivityHeaders: string[] = [];
    for (const itemType of ACTIVITY_TYPE_ORDER) {
      for (const act of activitiesByType[itemType]) {
        groupedActivityHeaders.push(
          `[${ACTIVITY_TYPE_SHORT_LABELS[itemType]}] ${act.title}`
        );
      }
      groupedActivityHeaders.push(
        `Prom. ${ACTIVITY_TYPE_SHORT_LABELS[itemType]} (${weights[itemType]}%)`
      );
    }

    const headers = [
      'Código',
      'Estudiante',
      ...groupedActivityHeaders,
      `Formativo (${formativeSum}%)`,
      `Sumativo (${summativeSum}%)`,
      'Nota Trimestral',
      'Escala Cualitativa',
      'Estado',
    ];

    const rows = studentComputedList.map(({ student: st, computed }) => {
      const groupedScores: string[] = [];
      for (const itemType of ACTIVITY_TYPE_ORDER) {
        for (const act of activitiesByType[itemType]) {
          const g = state.grades.find(
            (gr) => gr.studentId === st.id && gr.activityId === act.id
          );
          groupedScores.push(
            g?.score !== null && g?.score !== undefined ? g.score.toFixed(2) : ''
          );
        }
        const itemAvg = computed.componentAverages[itemType];
        groupedScores.push(itemAvg !== null ? itemAvg.toFixed(2) : '');
      }
      return [
        st.code,
        st.fullName,
        ...groupedScores,
        computed.formativeWeighted?.toFixed(2) ?? '',
        computed.summativeWeighted?.toFixed(2) ?? '',
        computed.finalScore?.toFixed(2) ?? '',
        computed.qualitative.code,
        computed.qualitative.statusText,
      ];
    });

    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `leccionario_${courseName.replace(/\s+/g, '_')}_${activeSubject.shortCode}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Leccionario y Libro de Notas (LOEI 70% / 30%)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Actividades agrupadas por ítem formativo (Tareas, Lecciones, Act. Individuales y
            Grupales) y Examen Sumativo con promedios automáticos por estudiante y curso.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowQuickCreate((v) => !v)}
            className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva Actividad</span>
          </button>
          {canConfigureMiee && (
            <button
              type="button"
              onClick={() => setShowLawEditor((v) => !v)}
              className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-2 whitespace-nowrap"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>MIEE / Ponderación ({formativeSum}/{summativeSum})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowNormativaModal(true)}
            className="px-3.5 py-2 text-sm font-medium text-purple-700 bg-purple-50 border border-purple-200 rounded-lg hover:bg-purple-100 inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Scale className="w-4 h-4 text-purple-600" />
            <span>Normativa 2026 & Guías</span>
          </button>
          <button
            type="button"
            onClick={handleExportGradebookCSV}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Exportar Leccionario</span>
          </button>
        </div>
      </div>

      {/* Active Evaluation Model Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5">
            <Scale className="w-5 h-5 text-blue-700 shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <div className="text-sm font-semibold text-slate-900">
                {state.evaluationModel.lawReferenceName}
              </div>
              <div className="text-xs text-slate-500 tabular-nums mt-0.5">
                <strong className="text-slate-700">Formativo {formativeSum}%:</strong>{' '}
                Tareas {weights.tarea}% · Lecciones {weights.leccion}% · Act. Individuales{' '}
                {weights.taller}% · Act. Grupales {weights.proyecto}% {' · '}
                <strong className="text-slate-700">Sumativo {summativeSum}%:</strong> Proyecto
                Interdisciplinar {weights.interdisciplinar}% + Examen {weights.examen}%
                {' · '}
                <strong className="text-slate-700">MIEE:</strong>{' '}
                {mieeConfig.status === 'aprobado' ? 'Vigente' : 'Borrador'} ({mieeConfig.version})
              </div>
            </div>
          </div>

          <div
            className={`text-xs font-mono font-semibold tabular-nums shrink-0 ${
              weightSum === 100 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            Suma total: {weightSum}%
          </div>
        </div>

        {canConfigureMiee && showLawEditor && (
          <div className="pt-4 border-t border-slate-100">
            <MieeConfigPanel activeRole={activeRole} actorName={actorName} />
          </div>
        )}
      </section>

      {/* Quick Create Activity Inline Form */}
      {showQuickCreate && activeSubject && (
        <form
          onSubmit={handleQuickCreateActivity}
          className="bg-white border border-blue-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-4 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Ítem Evaluativo
            </label>
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as ActivityType)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {ACTIVITY_TYPE_ORDER.map((key) => (
                <option key={key} value={key}>
                  {ACTIVITY_TYPE_LABELS[key]} ({weights[key]}%)
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Título de la Actividad ({activeSubject.name})
            </label>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Ej. Lección 2: Estructuras condicionales"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              required
              value={newDueDate}
              onChange={(e) => setNewDueDate(e.target.value)}
              className="w-full px-2.5 py-2 text-xs font-mono border border-slate-200 rounded-lg tabular-nums"
            />
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
            >
              Crear
            </button>
          </div>
        </form>
      )}

      {/* Course + Subject Filters + View Mode */}
      {visibleCourses.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-900">
            Aún no tienes cursos ni asignaturas asignadas en tu Carga Horaria
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Por seguridad académica, cada docente visualiza únicamente las notas y promedios de los
            cursos donde imparte clases. Solicita la asignación a Coordinación o Secretaría.
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {isCourseLocked ? (
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="px-3.5 py-2 rounded-lg text-sm font-semibold bg-slate-900 text-white border border-slate-900 whitespace-nowrap">
                  {lockedCourse?.name}
                </span>
                {onBackToMyCourses && (
                  <button
                    type="button"
                    onClick={onBackToMyCourses}
                    className="px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Volver a Mis Cursos</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {visibleCourses.map((course) => (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => handleCourseSelect(course.id)}
                    className={`px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap ${
                      course.id === effectiveCourseId
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {course.name}
                  </button>
                ))}
              </div>
            )}

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setViewMode('leccionario')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                viewMode === 'leccionario'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Leccionario por Ítem</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('resumen')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'resumen'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Promedios por Ítem
            </button>
            <button
              type="button"
              onClick={() => setViewMode('estudiante')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                viewMode === 'estudiante'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Ficha por Estudiante</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600 whitespace-nowrap">
              Asignatura:
            </label>
            <select
              value={activeSubject?.id ?? ''}
              onChange={(e) => setSubjectId(e.target.value)}
              className="px-3 py-2 text-sm font-medium bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {courseSubjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name} · {sub.teacherName}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {activeSubject && subjectActivities.length === 0 && (
        <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-amber-900 space-y-0.5">
            <div className="font-semibold">
              No hay actividades ni calificaciones registradas en{' '}
              {state.periods.find((p) => p.id === state.activePeriodId)?.name ??
                'el trimestre seleccionado'}{' '}
              para {activeSubject.name}.
            </div>
            <div className="text-amber-800">
              {otherPeriodWithActivities
                ? `${otherPeriodWithActivities.period.name} ya tiene ${
                    otherPeriodWithActivities.subjectCount > 0
                      ? `${otherPeriodWithActivities.subjectCount} actividad(es) en esta asignatura`
                      : `${otherPeriodWithActivities.visibleCount} actividad(es) en tu carga horaria`
                  }.`
                : 'Usa «Nueva Actividad» para crear insumos evaluativos y comenzar a calificar.'}
            </div>
          </div>
          {otherPeriodWithActivities && (
            <button
              type="button"
              onClick={() => setActivePeriod(otherPeriodWithActivities.period.id)}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              Cambiar a {otherPeriodWithActivities.period.shortName} (
              {otherPeriodWithActivities.subjectCount > 0
                ? otherPeriodWithActivities.subjectCount
                : otherPeriodWithActivities.visibleCount}{' '}
              act.)
            </button>
          )}
        </div>
      )}

      {/* VIEW 1: Grouped Leccionario Table (Activities grouped by Item + Item Average) */}
      {activeSubject && viewMode === 'leccionario' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full min-w-[1060px] text-left border-collapse">
            <thead>
              {/* Group Header Row */}
              <tr className="border-b border-slate-200 text-xs font-semibold">
                <th
                  rowSpan={2}
                  className="py-3 px-4 sticky left-0 bg-slate-50 z-20 min-w-[210px] border-r border-slate-200 text-slate-700 align-bottom"
                >
                  Estudiante
                  <div className="text-[11px] font-normal text-slate-400 mt-0.5">
                    Clic en el nombre para ver ficha
                  </div>
                </th>
                {ACTIVITY_TYPE_ORDER.map((itemType) => {
                  const acts = activitiesByType[itemType];
                  const colSpan = Math.max(1, acts.length) + 1;
                  const st = ITEM_GROUP_STYLES[itemType];
                  return (
                    <th
                      key={itemType}
                      colSpan={colSpan}
                      className={`py-2 px-3 text-center border-r border-slate-200 ${st.headerBg} ${st.headerText}`}
                    >
                      <span>{ACTIVITY_TYPE_LABELS[itemType]}</span>{' '}
                      <span className="font-mono">({weights[itemType]}%)</span>
                    </th>
                  );
                })}
                <th
                  colSpan={4}
                  className="py-2 px-3 text-center bg-blue-50/90 text-blue-950"
                >
                  Consolidado Legal ({formativeSum}% / {summativeSum}%)
                </th>
              </tr>

              {/* Sub-header Row: Individual Activities + Prom. Column */}
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-600">
                {ACTIVITY_TYPE_ORDER.map((itemType) => {
                  const acts = activitiesByType[itemType];
                  const st = ITEM_GROUP_STYLES[itemType];
                  return (
                    <React.Fragment key={`${itemType}-sub`}>
                      {acts.length === 0 ? (
                        <th className="py-2 px-3 text-center text-slate-400 min-w-[90px] border-r border-slate-100">
                          Sin act.
                        </th>
                      ) : (
                        acts.map((act) => (
                          <th
                            key={act.id}
                            className="py-2 px-2.5 text-right min-w-[105px] border-r border-slate-100"
                          >
                            <div
                              className="truncate max-w-[115px] ml-auto font-semibold text-slate-700"
                              title={act.title}
                            >
                              {act.title}
                            </div>
                            <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                              {act.dueDate}
                            </div>
                          </th>
                        ))
                      )}
                      <th
                        className={`py-2 px-2.5 text-right min-w-[78px] border-r border-slate-200 font-semibold text-slate-800 ${st.avgBg}`}
                      >
                        Prom.
                        <div className="text-[10px] font-normal text-slate-500">
                          {ACTIVITY_TYPE_SHORT_LABELS[itemType]}
                        </div>
                      </th>
                    </React.Fragment>
                  );
                })}
                <th className="py-2 px-3 text-right bg-slate-100/80 whitespace-nowrap">
                  Form. ({formativeSum}%)
                </th>
                <th className="py-2 px-3 text-right bg-slate-100/80 whitespace-nowrap">
                  Sum. ({summativeSum}%)
                </th>
                <th className="py-2 px-3 text-right bg-blue-50/70 text-slate-900 font-semibold whitespace-nowrap">
                  Nota Final
                </th>
                <th className="py-2 px-3 text-left bg-blue-50/70 text-slate-900 font-semibold whitespace-nowrap">
                  Escala
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 text-sm">
              {studentComputedList.map(({ student, computed }) => (
                <tr key={student.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-2.5 px-4 sticky left-0 bg-white z-10 border-r border-slate-200">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStudentId(student.id);
                        setViewMode('estudiante');
                      }}
                      className="text-left group"
                    >
                      <div className="font-medium text-slate-900 group-hover:text-blue-700 transition-colors">
                        {student.fullName}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                        {student.code}
                      </div>
                    </button>
                  </td>

                  {ACTIVITY_TYPE_ORDER.map((itemType) => {
                    const acts = activitiesByType[itemType];
                    const st = ITEM_GROUP_STYLES[itemType];
                    const itemAvg = computed.componentAverages[itemType];

                    return (
                      <React.Fragment key={`${student.id}-${itemType}`}>
                        {acts.length === 0 ? (
                          <td className="py-2 px-3 text-center text-xs text-slate-300 border-r border-slate-100">
                            —
                          </td>
                        ) : (
                          acts.map((act) => {
                            const entry = state.grades.find(
                              (g) => g.studentId === student.id && g.activityId === act.id
                            );
                            const score = entry?.score;
                            const needsRat =
                              score !== null &&
                              score !== undefined &&
                              (score < 7 || (act.type === 'examen' && score > 7 && score < 9));
                            const existingActAlert = findExistingAlert(
                              student.id,
                              activeSubject.id,
                              act.id
                            );
                            const ratMeta = extractRatBackupMeta(
                              act.id,
                              entry?.observation,
                              existingActAlert
                            );
                            const imp = entry?.improvement;
                            const impMeta = imp ? getImprovementStatusMeta(imp.status) : null;
                            const canOpenImprovement =
                              score !== null && score !== undefined && !ratMeta.isRat;
                            return (
                              <td
                                key={act.id}
                                title={entry?.observation || undefined}
                                className="py-2 px-2.5 text-right border-r border-slate-100 align-top"
                              >
                                <div className="inline-flex flex-col items-end gap-1">
                                  <div className="inline-flex items-start justify-end gap-1">
                                    <GradeScoreInput
                                      value={entry?.score}
                                      submitted={entry?.submittedByStudent}
                                      isRatActivity={ratMeta.isRat}
                                      backupHint={
                                        imp
                                          ? `Orig. ${imp.originalScore.toFixed(2)}`
                                          : ratMeta.hint
                                      }
                                      onChange={(nextScore) =>
                                        upsertGrade(student.id, act.id, nextScore)
                                      }
                                    />
                                    <div className="flex flex-col gap-0.5 shrink-0">
                                      {entry?.submissionEvidenceTxt && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setEvidenceTarget({
                                              student,
                                              activity: act,
                                              entry,
                                            })
                                          }
                                          title="Ver evidencia cifrada entregada por el estudiante y exportar Excel/PDF/Word"
                                          className="px-1.5 py-0.5 text-[10px] font-semibold rounded border bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 inline-flex items-center gap-0.5 whitespace-nowrap shrink-0 transition-colors"
                                        >
                                          <FileCheck2 className="w-2.5 h-2.5 shrink-0" />
                                          <span>Evidencia</span>
                                        </button>
                                      )}
                                      {canOpenImprovement && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            openImprovementModal(
                                              student.id,
                                              student.fullName,
                                              act,
                                              entry
                                            )
                                          }
                                          title="Gestionar mejora o refuerzo sin duplicar insumo (reglas MIEE)"
                                          className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border inline-flex items-center gap-0.5 whitespace-nowrap shrink-0 transition-colors ${
                                            imp
                                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                          }`}
                                        >
                                          <Sparkles className="w-2.5 h-2.5 shrink-0" />
                                          <span>Mejora</span>
                                        </button>
                                      )}
                                      {needsRat &&
                                        onActivateEarlyAlert &&
                                        score !== null &&
                                        score !== undefined && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              onActivateEarlyAlert(
                                                buildActivityPrefill(student.id, act, score)
                                              )
                                            }
                                            title={
                                              score > 7
                                                ? 'Activar Mejora Directa (7.01–8.99)'
                                                : 'Activar Alerta Temprana RAT (< 7.00)'
                                            }
                                            className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border inline-flex items-center gap-0.5 whitespace-nowrap shrink-0 transition-colors ${
                                              existingActAlert
                                                ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                                                : score > 7
                                                  ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
                                                  : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                                            }`}
                                          >
                                            <ShieldAlert className="w-2.5 h-2.5 shrink-0" />
                                            <span>
                                              {existingActAlert
                                                ? 'En RAT'
                                                : score > 7
                                                  ? 'RAT Dir.'
                                                  : 'RAT'}
                                            </span>
                                          </button>
                                        )}
                                    </div>
                                  </div>
                                  {imp && impMeta && (
                                    <span
                                      className={`px-1.5 py-0.5 text-[9px] font-semibold rounded border whitespace-nowrap ${impMeta.className}`}
                                    >
                                      {impMeta.label}
                                    </span>
                                  )}
                                </div>
                              </td>
                            );
                          })
                        )}
                        <td
                          className={`py-2 px-2.5 text-right font-mono text-xs font-semibold tabular-nums border-r border-slate-200 text-slate-900 ${st.avgBg}`}
                        >
                          {itemAvg !== null ? itemAvg.toFixed(2) : '—'}
                        </td>
                      </React.Fragment>
                    );
                  })}

                  <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-700 tabular-nums bg-slate-50/50">
                    {computed.formativeWeighted !== null
                      ? computed.formativeWeighted.toFixed(2)
                      : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-700 tabular-nums bg-slate-50/50">
                    {computed.summativeWeighted !== null
                      ? computed.summativeWeighted.toFixed(2)
                      : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums bg-blue-50/30 text-slate-900">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <span>
                        {computed.finalScore !== null ? computed.finalScore.toFixed(2) : '—'}
                      </span>
                      {computed.finalScore !== null &&
                        computed.finalScore < 7 &&
                        onActivateEarlyAlert && (
                          <button
                            type="button"
                            onClick={() =>
                              onActivateEarlyAlert({
                                studentId: student.id,
                                courseId: effectiveCourseId,
                                subjectId: activeSubject.id,
                                periodId: state.activePeriodId,
                                initialScore: Number(computed.finalScore!.toFixed(2)),
                                moment: 'cierre_sumativa',
                                evalOrigin: 'sumativa_refuerzo',
                              })
                            }
                            title="Activar Ruta de Alerta Temprana de cierre / sumativa"
                            className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border inline-flex items-center gap-0.5 whitespace-nowrap shrink-0 transition-colors ${
                              findExistingAlert(student.id, activeSubject.id)
                                ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                                : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                            }`}
                          >
                            <ShieldAlert className="w-2.5 h-2.5 shrink-0" />
                            <span>
                              {findExistingAlert(student.id, activeSubject.id) ? 'En RAT' : 'RAT'}
                            </span>
                          </button>
                        )}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 bg-blue-50/30 whitespace-nowrap">
                    {computed.finalScore !== null ? (
                      <span
                        className={`text-xs font-semibold ${
                          computed.qualitative.tone === 'emerald'
                            ? 'text-emerald-700'
                            : computed.qualitative.tone === 'blue'
                              ? 'text-blue-700'
                              : computed.qualitative.tone === 'amber'
                                ? 'text-amber-700'
                                : 'text-red-700'
                        }`}
                      >
                        {computed.qualitative.code}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>

            {/* Class Averages Footer */}
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50/90 text-xs font-semibold text-slate-800">
                <td className="py-3 px-4 sticky left-0 bg-slate-50 z-10 border-r border-slate-200">
                  Promedio del Curso
                </td>
                {ACTIVITY_TYPE_ORDER.map((itemType) => {
                  const acts = activitiesByType[itemType];
                  const st = ITEM_GROUP_STYLES[itemType];
                  const itemCourseAvg = getItemCourseAvg(itemType);
                  return (
                    <React.Fragment key={`avg-${itemType}`}>
                      {acts.length === 0 ? (
                        <td className="py-3 px-3 text-center text-slate-400 border-r border-slate-100">
                          —
                        </td>
                      ) : (
                        acts.map((act) => {
                          const avg = getActivityCourseAvg(act.id);
                          return (
                            <td
                              key={`avg-${act.id}`}
                              className="py-3 px-2.5 text-right font-mono tabular-nums text-slate-600 border-r border-slate-100"
                            >
                              {avg !== null ? avg.toFixed(2) : '—'}
                            </td>
                          );
                        })
                      )}
                      <td
                        className={`py-3 px-2.5 text-right font-mono tabular-nums border-r border-slate-200 text-slate-900 ${st.avgBg}`}
                      >
                        {itemCourseAvg !== null ? itemCourseAvg.toFixed(2) : '—'}
                      </td>
                    </React.Fragment>
                  );
                })}
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {getOverallCourseMetricAvg((c) => c.formativeWeighted)?.toFixed(2) ?? '—'}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {getOverallCourseMetricAvg((c) => c.summativeWeighted)?.toFixed(2) ?? '—'}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-blue-800 bg-blue-50/50">
                  {getOverallCourseMetricAvg((c) => c.finalScore)?.toFixed(2) ?? '—'}
                </td>
                <td className="py-3 px-3 bg-blue-50/50 text-[11px] text-slate-500">
                  {courseStudents.length} est.
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* VIEW 2: Compact Summary by Item Averages */}
      {activeSubject && viewMode === 'resumen' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full min-w-[820px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 sticky left-0 bg-slate-50 z-10 min-w-[210px]">
                  Estudiante
                </th>
                {ACTIVITY_TYPE_ORDER.map((itemType) => (
                  <th key={itemType} className="py-3 px-3 text-right whitespace-nowrap">
                    <div>Prom. {ACTIVITY_TYPE_SHORT_LABELS[itemType]}</div>
                    <div className="text-[11px] font-normal text-slate-400 font-mono">
                      Peso {weights[itemType]}% · {activitiesByType[itemType].length} act.
                    </div>
                  </th>
                ))}
                <th className="py-3 px-3 text-right bg-slate-100/70">
                  Formativo ({formativeSum}%)
                </th>
                <th className="py-3 px-3 text-right bg-blue-50/60 text-slate-900">
                  Nota Final
                </th>
                <th className="py-3 px-4 text-left bg-blue-50/60 text-slate-900">
                  Escala Legal
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {studentComputedList.map(({ student, computed }) => (
                <tr key={student.id} className="hover:bg-slate-50/60">
                  <td className="py-2.5 px-4 sticky left-0 bg-white border-r border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStudentId(student.id);
                        setViewMode('estudiante');
                      }}
                      className="text-left group"
                    >
                      <div className="font-medium text-slate-900 group-hover:text-blue-700">
                        {student.fullName}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                        {student.code}
                      </div>
                    </button>
                  </td>
                  {ACTIVITY_TYPE_ORDER.map((itemType) => {
                    const avg = computed.componentAverages[itemType];
                    return (
                      <td
                        key={itemType}
                        className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800"
                      >
                        {avg !== null ? avg.toFixed(2) : '—'}
                      </td>
                    );
                  })}
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 bg-slate-50/50">
                    {computed.formativeWeighted !== null
                      ? computed.formativeWeighted.toFixed(2)
                      : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums bg-blue-50/30 text-slate-900">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <span>
                        {computed.finalScore !== null ? computed.finalScore.toFixed(2) : '—'}
                      </span>
                      {computed.finalScore !== null &&
                        computed.finalScore < 7 &&
                        onActivateEarlyAlert && (
                          <button
                            type="button"
                            onClick={() =>
                              onActivateEarlyAlert({
                                studentId: student.id,
                                courseId: effectiveCourseId,
                                subjectId: activeSubject.id,
                                periodId: state.activePeriodId,
                                initialScore: Number(computed.finalScore!.toFixed(2)),
                                moment: 'cierre_sumativa',
                                evalOrigin: 'sumativa_refuerzo',
                              })
                            }
                            title="Activar Ruta de Alerta Temprana"
                            className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border inline-flex items-center gap-0.5 whitespace-nowrap shrink-0 transition-colors ${
                              findExistingAlert(student.id, activeSubject.id)
                                ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                                : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                            }`}
                          >
                            <ShieldAlert className="w-2.5 h-2.5 shrink-0" />
                            <span>
                              {findExistingAlert(student.id, activeSubject.id) ? 'En RAT' : 'RAT'}
                            </span>
                          </button>
                        )}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 bg-blue-50/30 whitespace-nowrap">
                    {computed.finalScore !== null ? (
                      <span
                        className={`text-xs font-semibold ${
                          computed.qualitative.tone === 'emerald'
                            ? 'text-emerald-700'
                            : computed.qualitative.tone === 'blue'
                              ? 'text-blue-700'
                              : computed.qualitative.tone === 'amber'
                                ? 'text-amber-700'
                                : 'text-red-700'
                        }`}
                      >
                        {computed.qualitative.code} · {computed.qualitative.statusText}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">Sin notas</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800">
                <td className="py-3 px-4 sticky left-0 bg-slate-50 border-r border-slate-100">
                  Promedio del Curso
                </td>
                {ACTIVITY_TYPE_ORDER.map((itemType) => (
                  <td
                    key={itemType}
                    className="py-3 px-3 text-right font-mono tabular-nums"
                  >
                    {getItemCourseAvg(itemType)?.toFixed(2) ?? '—'}
                  </td>
                ))}
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {getOverallCourseMetricAvg((c) => c.formativeWeighted)?.toFixed(2) ?? '—'}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-blue-800 bg-blue-50/50">
                  {getOverallCourseMetricAvg((c) => c.finalScore)?.toFixed(2) ?? '—'}
                </td>
                <td className="py-3 px-4 bg-blue-50/50 text-slate-500">
                  {courseStudents.length} estudiantes
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* VIEW 3: Individual Student Leccionario Card (Grouped by Item with Averages) */}
      {activeSubject && viewMode === 'estudiante' && activeStudent && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-medium text-slate-600">Estudiante:</label>
              <select
                value={activeStudent.id}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="px-3 py-2 text-sm font-semibold bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {courseStudents.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.fullName} ({st.code})
                  </option>
                ))}
              </select>
            </div>

            {(() => {
              const comp = computeStudentSubjectGrades(
                activeStudent.id,
                activeSubject.id,
                state.activePeriodId,
                state.activities,
                state.grades,
                state.evaluationModel
              );
              return (
                <div className="flex flex-wrap items-center gap-6 text-xs tabular-nums">
                  <div>
                    <span className="text-slate-500">Formativo ({formativeSum}%): </span>
                    <span className="font-mono font-semibold text-slate-900">
                      {comp.formativeWeighted?.toFixed(2) ?? '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Sumativo ({summativeSum}%): </span>
                    <span className="font-mono font-semibold text-slate-900">
                      {comp.summativeWeighted?.toFixed(2) ?? '—'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200">
                      <span className="text-blue-900 font-medium">Promedio Final: </span>
                      <span className="font-mono font-bold text-blue-950 text-sm">
                        {comp.finalScore?.toFixed(2) ?? '—'}
                      </span>{' '}
                      {comp.finalScore !== null && (
                        <span className="font-semibold text-blue-800">
                          ({comp.qualitative.code})
                        </span>
                      )}
                    </div>
                    {comp.finalScore !== null &&
                      comp.finalScore < 7 &&
                      onActivateEarlyAlert && (
                        <button
                          type="button"
                          onClick={() =>
                            onActivateEarlyAlert({
                              studentId: activeStudent.id,
                              courseId: effectiveCourseId,
                              subjectId: activeSubject.id,
                              periodId: state.activePeriodId,
                              initialScore: Number(comp.finalScore!.toFixed(2)),
                              moment: 'cierre_sumativa',
                              evalOrigin: 'sumativa_refuerzo',
                            })
                          }
                          className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                            findExistingAlert(activeStudent.id, activeSubject.id)
                              ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                              : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                          }`}
                        >
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {findExistingAlert(activeStudent.id, activeSubject.id)
                              ? 'Ver en RAT'
                              : 'Activar RAT'}
                          </span>
                        </button>
                      )}
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {ACTIVITY_TYPE_ORDER.map((itemType) => {
              const acts = activitiesByType[itemType];
              const stStyle = ITEM_GROUP_STYLES[itemType];
              const comp = computeStudentSubjectGrades(
                activeStudent.id,
                activeSubject.id,
                state.activePeriodId,
                state.activities,
                state.grades,
                state.evaluationModel
              );
              const itemAvg = comp.componentAverages[itemType];

              return (
                <div
                  key={itemType}
                  className={`bg-white border border-slate-200 rounded-xl overflow-hidden ${
                    itemType === 'examen' ? 'lg:col-span-2' : ''
                  }`}
                >
                  <div
                    className={`px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3 ${stStyle.headerBg}`}
                  >
                    <div>
                      <div className={`text-sm font-semibold ${stStyle.headerText}`}>
                        {ACTIVITY_TYPE_LABELS[itemType]}{' '}
                        <span className="font-mono text-xs">({weights[itemType]}%)</span>
                      </div>
                      <div className="text-[11px] text-slate-600">
                        {acts.length}{' '}
                        {acts.length === 1 ? 'actividad registrada' : 'actividades registradas'}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-slate-500">Promedio del ítem</div>
                      <div className="text-base font-mono font-bold text-slate-900 tabular-nums">
                        {itemAvg !== null ? itemAvg.toFixed(2) : '—'}
                        <span className="text-xs font-normal text-slate-500"> / 10</span>
                      </div>
                    </div>
                  </div>

                  {acts.length === 0 ? (
                    <div className="p-4 text-xs text-slate-500">
                      No hay actividades registradas en este ítem para este periodo.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {acts.map((act) => {
                        const entry = state.grades.find(
                          (g) => g.studentId === activeStudent.id && g.activityId === act.id
                        );
                        const score = entry?.score;
                        const needsRat =
                          score !== null &&
                          score !== undefined &&
                          (score < 7 || (act.type === 'examen' && score > 7 && score < 9));
                        const existingActAlert = findExistingAlert(
                          activeStudent.id,
                          activeSubject.id,
                          act.id
                        );
                        const ratMeta = extractRatBackupMeta(
                          act.id,
                          entry?.observation,
                          existingActAlert
                        );
                        return (
                          <div
                            key={act.id}
                            className="p-3.5 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-slate-900 truncate">
                                {act.title}
                              </div>
                              <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                                <span className="font-mono tabular-nums">{act.dueDate}</span>
                                {entry?.submittedByStudent && (
                                  <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                                    <CheckCircle2 className="w-3 h-3" />
                                    Entregada
                                  </span>
                                )}
                                {entry?.submissionEvidenceTxt && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEvidenceTarget({
                                        student: activeStudent,
                                        activity: act,
                                        entry,
                                      })
                                    }
                                    className="px-2 py-0.5 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md inline-flex items-center gap-1"
                                  >
                                    <FileCheck2 className="w-3 h-3" />
                                    <span>Ver evidencia</span>
                                  </button>
                                )}
                                {entry?.observation && (
                                  <span className="text-[11px] text-amber-800 font-medium">
                                    {entry.observation}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <GradeScoreInput
                                value={entry?.score}
                                submitted={entry?.submittedByStudent}
                                isRatActivity={ratMeta.isRat}
                                backupHint={
                                  entry?.improvement
                                    ? `Orig. ${entry.improvement.originalScore.toFixed(2)}`
                                    : ratMeta.hint
                                }
                                onChange={(nextScore) =>
                                  upsertGrade(activeStudent.id, act.id, nextScore)
                                }
                              />
                              {score !== null && score !== undefined && !ratMeta.isRat && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openImprovementModal(
                                      activeStudent.id,
                                      activeStudent.fullName,
                                      act,
                                      entry
                                    )
                                  }
                                  className="px-2 py-1 text-[11px] font-semibold rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                                >
                                  <Sparkles className="w-3 h-3 shrink-0" />
                                  <span>Gestionar Mejora</span>
                                </button>
                              )}
                              {needsRat && onActivateEarlyAlert && score !== null && score !== undefined && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onActivateEarlyAlert(
                                      buildActivityPrefill(activeStudent.id, act, score)
                                    )
                                  }
                                  className={`px-2 py-1 text-[11px] font-semibold rounded-md border inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                                    existingActAlert
                                      ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                                      : score > 7
                                        ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
                                        : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                                  }`}
                                >
                                  <ShieldAlert className="w-3 h-3 shrink-0" />
                                  <span>
                                    {existingActAlert
                                      ? 'En RAT'
                                      : score > 7
                                        ? 'Mejora Directa'
                                        : 'Activar RAT'}
                                  </span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
        </>
      )}

      {impTarget && (() => {
        const origScore =
          impTarget.entry?.improvement?.originalScore ?? impTarget.entry?.score ?? 0;
        const parsedAdd =
          impAdditionalDraft.trim() === ''
            ? null
            : Number(impAdditionalDraft.trim().replace(',', '.'));
        const validAdd =
          parsedAdd !== null && !Number.isNaN(parsedAdd)
            ? Math.max(0, Math.min(10, parsedAdd))
            : null;
        const preview = computeGradeImprovement({
          originalScore: origScore,
          additionalScore: validAdd,
          procedure: impProcedure,
          miee: mieeConfig,
        });
        const statusMeta = getImprovementStatusMeta(preview.status);
        return (
          <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
            <form
              onSubmit={handleSaveImprovement}
              className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Gestionar Mejora / Refuerzo (Sin duplicar insumo)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {impTarget.studentName} · {impTarget.activity.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setImpTarget(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-xs">
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                    <div className="text-[11px] text-slate-500">Original respaldada</div>
                    <div className="text-base font-mono font-bold text-slate-900 tabular-nums">
                      {origScore.toFixed(2)}
                    </div>
                  </div>
                  <div className="p-2.5 bg-blue-50/70 border border-blue-200 rounded-lg">
                    <div className="text-[11px] text-blue-700">Resultado final</div>
                    <div className="text-base font-mono font-bold text-blue-950 tabular-nums">
                      {preview.finalScore.toFixed(2)}
                    </div>
                  </div>
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-col justify-between">
                    <div className="text-[11px] text-slate-500">Estado</div>
                    <span
                      className={`inline-block px-1.5 py-0.5 text-[10px] font-semibold rounded border w-fit ${statusMeta.className}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Procedimiento (regla MIEE fija)
                    </label>
                    <select
                      value={impProcedure}
                      onChange={(e) =>
                        setImpProcedure(e.target.value as GradeImprovementProcedure)
                      }
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="formativa">A) Mejora Formativa</option>
                      <option value="sumativa_directa">
                        B) Mejora Directa Sumativa (tope {mieeConfig.summativeDirectCap.toFixed(2)})
                      </option>
                      <option value="sumativa_refuerzo">
                        C) Sumativa con Refuerzo (tope {mieeConfig.summativeReinfCap.toFixed(2)})
                      </option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Evaluación adicional (0–10)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="Pendiente si está vacío"
                      value={impAdditionalDraft}
                      onChange={(e) => setImpAdditionalDraft(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Fecha de solicitud
                    </label>
                    <input
                      type="date"
                      value={impRequestDate}
                      onChange={(e) => setImpRequestDate(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Solicitado por (PPFF / Estudiante)
                    </label>
                    <input
                      type="text"
                      placeholder="Ej. Solicitud escrita representante"
                      value={impRequestedBy}
                      onChange={(e) => setImpRequestedBy(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Evidencia de retroalimentación y refuerzo
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Ej. Taller guiado, guía de práctica DUA y rúbrica revisada..."
                    value={impEvidence}
                    onChange={(e) => setImpEvidence(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>

                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-600 space-y-0.5">
                  <div>
                    <strong className="text-slate-800">Fórmula aplicada:</strong>{' '}
                    <span className="font-mono">{preview.formulaApplied}</span>
                  </div>
                  <div>
                    <strong className="text-slate-800">Versión MIEE:</strong>{' '}
                    <span className="font-mono">{mieeConfig.version}</span> · La nota original se
                    mantiene en el historial y el promedio se recalcula automáticamente sin
                    duplicar la actividad.
                  </div>
                </div>

                {preview.warning && (
                  <div className="p-2.5 bg-purple-50 border border-purple-200 rounded-lg text-[11px] text-purple-900 font-medium">
                    {preview.warning}
                  </div>
                )}
              </div>

              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setImpTarget(null)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                >
                  Guardar Mejora en el Aporte
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      <MinEducNormativaModal
        isOpen={showNormativaModal}
        onClose={() => setShowNormativaModal(false)}
      />

      <TeacherSubmissionModal
        isOpen={Boolean(evidenceTarget)}
        activity={evidenceTarget?.activity ?? null}
        student={evidenceTarget?.student ?? null}
        gradeEntry={evidenceTarget?.entry}
        institutionName={state.institutionName}
        courseName={
          visibleCourses.find((c) => c.id === effectiveCourseId)?.name ?? 'Curso'
        }
        subjectName={activeSubject?.name ?? 'Asignatura'}
        onClose={() => setEvidenceTarget(null)}
      />
    </div>
  );
};
