import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  FileCheck2,
  FileDown,
  FileText,
  Filter,
  PlayCircle,
  Plus,
  Printer,
  QrCode,
  Send,
  ShieldAlert,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  DECISIONES_CATALOG,
  DEFAULT_SKILL_BANK,
  DIFICULTADES_CATALOG,
  DURACIONES_CATALOG,
  ESTRATEGIAS_CATALOG,
  LOGROS_CATALOG,
  MESES_LECTIVOS,
  MODALIDADES_CATALOG,
  OBSERVACIONES_NOTA_CATALOG,
  SUGERENCIAS_CATALOG,
  TIPOS_ATENCION_CATALOG,
} from '../data/earlyAlertCatalogs';
import {
  EarlyAlertCase,
  EarlyAlertDecision,
  EarlyAlertEvalOrigin,
  EarlyAlertMoment,
  EarlyAlertPlanItem,
  EarlyAlertPrefill,
  MieeReinforcementMode,
  SkillBankItem,
  TeacherProfile,
  UserRole,
  canViewAllAcademicRecords,
} from '../types/education';
import {
  computeEarlyAlertFinalScore,
  computeRatBlockSimulation,
  getEarlyAlertMieeLevel,
  normalizeSlotIdPart,
  truncateToTwoDecimals,
} from '../utils/evaluation';
import { generateRatOfficialPdf } from '../utils/ratPdfGenerator';

const SKILL_BANK_STORAGE_KEY = 'khipuescolar_rat_skill_bank_v1';

interface EarlyAlertManagerProps {
  initialPrefill?: EarlyAlertPrefill | null;
  onConsumePrefill?: () => void;
  currentTeacher?: TeacherProfile | null;
  activeRole?: UserRole;
  onOpenTutorial?: () => void;
}

type RatTab = 'nomina' | 'notificaciones' | 'plan' | 'asistencia' | 'informe';

function loadSkillBank(): SkillBankItem[] {
  try {
    const raw = localStorage.getItem(SKILL_BANK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SkillBankItem[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_SKILL_BANK;
}

function buildDefaultPlanItem(bankItem?: SkillBankItem): EarlyAlertPlanItem {
  const firstStrategy = '1. Enseñanza directa';
  const tpl = ESTRATEGIAS_CATALOG[firstStrategy]?.[0];
  return {
    id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    destreza:
      bankItem?.destreza ??
      DEFAULT_SKILL_BANK[0]?.destreza ??
      'Destreza priorizada del currículo vigente.',
    objetivo:
      bankItem?.objetivo ??
      DEFAULT_SKILL_BANK[0]?.objetivo ??
      'O. Nivelar aprendizajes fundamentales durante la etapa formativa.',
    modalidad: MODALIDADES_CATALOG[0],
    tipoAtencion: TIPOS_ATENCION_CATALOG[0],
    duracion: DURACIONES_CATALOG[4],
    estrategia: firstStrategy,
    actividad: tpl?.act ?? '',
    evidencia: tpl?.ev ?? '',
  };
}

function createConsolidatedDraft(
  alert: EarlyAlertCase,
  studentName: string,
  courseName: string,
  subjectName: string,
  periodName: string
): string {
  const attended = alert.attendanceDays.filter(Boolean).length;
  const pct = Math.round((attended / 5) * 100);
  const momentText =
    alert.moment === 'formativa_continua'
      ? 'Momento 1 (Durante todo el trimestre · Evaluación Formativa Continua)'
      : 'Momento 2 (Cierre de Trimestre / Evaluación Sumativa)';
  const finalStr =
    alert.finalScore !== null ? alert.finalScore.toFixed(2) : 'Pendiente de evaluación';
  const decisionObj = DECISIONES_CATALOG.find((d) => d.id === alert.decision);
  const strategiesUsed =
    alert.planItems.map((p) => p.estrategia).filter(Boolean).join('; ') ||
    'Refuerzo pedagógico activo';
  const mieeLabel =
    (alert.mieeMode ?? 'insumo_adicional') === 'insumo_adicional'
      ? 'Opción A · Insumo adicional RAT (nota inicial respaldada intacta)'
      : 'Opción B · Promedio directo sobre insumo afectado (tope 7,00 / respaldo de nota inicial)';

  return [
    `INFORME DE SEGUIMIENTO RAT · MES: ${alert.reportMonth.toUpperCase()} (${periodName})`,
    `Expediente: ${alert.alertNumber} | Momento normativo: ${momentText}`,
    `Estudiante: ${studentName} (${courseName}) | Asignatura: ${subjectName}`,
    `Calificación inicial respaldada: ${alert.initialScore.toFixed(2)}/10 | Calificación refuerzo: ${
      alert.reinforcementScore !== null ? alert.reinforcementScore.toFixed(2) : 'Sin nota'
    } | Promedio directo referencia: ${finalStr}/10`,
    `Modalidad MIEE: ${mieeLabel}`,
    ...(alert.gradebookSyncSummary
      ? [`Colocación automática en Libro de Notas: ${alert.gradebookSyncSummary}`]
      : []),
    ...(alert.reportEmittedAt ? [`Fecha/hora de emisión: ${alert.reportEmittedAt}`] : []),
    `Asistencia al refuerzo: ${attended}/5 días (${pct}%). ${alert.attendanceNote}`,
    `Estrategias aplicadas: ${strategiesUsed}.`,
    `Dificultad observada: ${alert.dificultad || 'Sin novedad registrada.'}`,
    `Logro alcanzado: ${alert.logro || 'En proceso de consolidación.'}`,
    `Decisión técnica (Art. 10 AM 082-A): ${decisionObj?.label ?? alert.decision}.`,
    `Sugerencia / Acuerdos PPFF: ${alert.sugerencia || alert.guardianAgreement}`,
  ].join('\n');
}

export const EarlyAlertManager: React.FC<EarlyAlertManagerProps> = ({
  initialPrefill,
  onConsumePrefill,
  currentTeacher,
  activeRole = 'docente',
  onOpenTutorial,
}) => {
  const {
    state,
    upsertEarlyAlert,
    deleteEarlyAlert,
    notifyEarlyAlertRecipient,
    signEarlyAlertDigitally,
    emitEarlyAlertReportAndSyncGrade,
  } = useSchool();

  const viewAll = canViewAllAcademicRecords(activeRole) || !currentTeacher;
  const visibleSubjects = useMemo(() => {
    if (viewAll || !currentTeacher) return state.subjects;
    return state.subjects.filter(
      (s) =>
        s.teacherId === currentTeacher.id ||
        (activeRole === 'tutor' && currentTeacher.tutorCourseId === s.courseId)
    );
  }, [viewAll, currentTeacher, activeRole, state.subjects]);

  const visibleSubjectIds = useMemo(
    () => new Set(visibleSubjects.map((s) => s.id)),
    [visibleSubjects]
  );

  const visibleCourses = useMemo(() => {
    if (viewAll || !currentTeacher) return state.courses;
    return state.courses.filter(
      (c) =>
        visibleSubjects.some((s) => s.courseId === c.id) ||
        (activeRole === 'tutor' && currentTeacher.tutorCourseId === c.id)
    );
  }, [viewAll, currentTeacher, activeRole, state.courses, visibleSubjects]);

  const [activeTab, setActiveTab] = useState<RatTab>('nomina');
  const [selectedCourseId, setSelectedCourseId] = useState<string>('all');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('all');
  const [selectedMoment, setSelectedMoment] = useState<'all' | EarlyAlertMoment>('all');
  const [selectedLevel, setSelectedLevel] = useState<'all' | '1' | '2' | '3'>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [selectedAlertId, setSelectedAlertId] = useState<string>('');
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [reinfDraft, setReinfDraft] = useState<string>('');
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [signingInProgress, setSigningInProgress] = useState(false);
  const [signerName, setSignerName] = useState<string>(
    currentTeacher?.fullName ?? ''
  );
  const [signerCedula, setSignerCedula] = useState<string>(
    currentTeacher?.cedula ?? ''
  );
  const [signerRole, setSignerRole] = useState<string>(
    currentTeacher?.title ?? 'Docente Responsable'
  );
  const [qrPreviewDataUrl, setQrPreviewDataUrl] = useState<string | null>(null);

  // Skill bank persisted in localStorage
  const [skillBank, setSkillBank] = useState<SkillBankItem[]>(loadSkillBank);
  const [showSkillBankEditor, setShowSkillBankEditor] = useState(false);
  const [newBankDestreza, setNewBankDestreza] = useState('');
  const [newBankObjetivo, setNewBankObjetivo] = useState('');

  // Create new RAT case modal/drawer
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [draftCourseId, setDraftCourseId] = useState<string>(visibleCourses[0]?.id ?? '');
  const [draftStudentId, setDraftStudentId] = useState<string>('');
  const [draftSubjectId, setDraftSubjectId] = useState<string>('');
  const [draftMoment, setDraftMoment] = useState<EarlyAlertMoment>('formativa_continua');
  const [draftEvalOrigin, setDraftEvalOrigin] = useState<EarlyAlertEvalOrigin>('formativa');
  const [draftReportMonth, setDraftReportMonth] = useState<string>('Octubre');
  const [draftInitialScore, setDraftInitialScore] = useState<string>('5.50');
  const [draftActivityTitle, setDraftActivityTitle] = useState<string>('');

  const showToast = (msg: string) => {
    setFeedbackMessage(msg);
    setTimeout(() => {
      setFeedbackMessage((curr) => (curr === msg ? null : curr));
    }, 3600);
  };

  useEffect(() => {
    if (currentTeacher) {
      setSignerName(currentTeacher.fullName);
      setSignerCedula(currentTeacher.cedula);
      setSignerRole(currentTeacher.title || 'Docente Responsable');
    }
  }, [currentTeacher]);

  // Persist skill bank locally
  useEffect(() => {
    try {
      localStorage.setItem(SKILL_BANK_STORAGE_KEY, JSON.stringify(skillBank));
    } catch {
      // ignore
    }
  }, [skillBank]);

  // Handle incoming prefill from Gradebook / Dashboard inline RAT button
  useEffect(() => {
    if (!initialPrefill) return;

    const existing = (state.earlyAlerts ?? []).find(
      (a) =>
        a.studentId === initialPrefill.studentId &&
        a.subjectId === initialPrefill.subjectId &&
        a.periodId === initialPrefill.periodId &&
        (!initialPrefill.activityId || a.activityId === initialPrefill.activityId)
    );

    if (existing) {
      setSelectedCourseId(existing.courseId);
      setSelectedSubjectId(existing.subjectId);
      setSelectedAlertId(existing.id);
      setActiveTab('nomina');
      showToast('Expediente RAT existente cargado desde el leccionario.');
      onConsumePrefill?.();
      return;
    }

    const student = state.students.find((s) => s.id === initialPrefill.studentId);
    const subject = state.subjects.find((s) => s.id === initialPrefill.subjectId);
    const course = state.courses.find((c) => c.id === initialPrefill.courseId);
    const today = new Date().toISOString().slice(0, 10);
    const nextEnd = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const score = truncateToTwoDecimals(initialPrefill.initialScore);
    const alertSeq = String((state.earlyAlerts?.length ?? 0) + 1).padStart(2, '0');
    const newId = normalizeSlotIdPart(`alert-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`);

    const bankMatch =
      skillBank.find((b) =>
        subject?.illustrationType === 'robotica'
          ? b.destreza.includes('TEC.ROB')
          : subject?.illustrationType === 'computacion'
            ? b.destreza.includes('TEC.COMP')
            : false
      ) ?? skillBank[0];

    const createdCase: EarlyAlertCase = {
      id: newId,
      studentId: initialPrefill.studentId,
      courseId: initialPrefill.courseId,
      subjectId: initialPrefill.subjectId,
      periodId: initialPrefill.periodId,
      ...(initialPrefill.activityId ? { activityId: initialPrefill.activityId } : {}),
      ...(initialPrefill.activityTitle ? { activityTitle: initialPrefill.activityTitle } : {}),
      moment: initialPrefill.moment,
      evalOrigin: initialPrefill.evalOrigin,
      alertNumber: `RAT-${alertSeq}`,
      reportMonth: 'Noviembre',
      initialScore: score,
      reinforcementScore: null,
      finalScore: null,
      notifStudent: true,
      notifGuardian: false,
      notifDECE: score <= 4.0,
      nee: 'NO',
      guardianNameCI: student
        ? `${student.guardianName} (${student.guardianRelation})`
        : 'Representante Legal',
      guardianAgreement:
        initialPrefill.moment === 'formativa_continua'
          ? 'Se activa refuerzo pedagógico inmediato en etapa formativa y acompañamiento semanal en casa (Art. 5 y 10 AM 082-A).'
          : 'Compromiso de refuerzo y seguimiento ante cierre trimestral inferior a 7,00 (Arts. 11–13 y 23 AM 082-A).',
      attendanceDays: [false, false, false, false, false],
      attendanceNote: 'En seguimiento programado (5 sesiones).',
      planItems: [buildDefaultPlanItem(bankMatch)],
      logro: LOGROS_CATALOG[1],
      dificultad: DIFICULTADES_CATALOG[1],
      sugerencia: SUGERENCIAS_CATALOG[0],
      decision: score <= 4.0 ? 'dece' : 'continuar',
      obsNota: OBSERVACIONES_NOTA_CATALOG[1],
      ppffNotifFinal: 'Pendiente de notificación en App Familiar',
      deceResponsible: 'Psic. Laura Méndez · DECE',
      directorArea: subject?.teacherName ?? course?.tutorName ?? 'Coordinación Académica',
      authorityName: 'Vicerrectorado / Dirección Académica',
      consolidatedReport: '',
      startDate: today,
      endDate: nextEnd,
      updatedAt: today,
    };

    upsertEarlyAlert(createdCase);
    setSelectedCourseId(createdCase.courseId);
    setSelectedSubjectId(createdCase.subjectId);
    setSelectedAlertId(createdCase.id);
    setActiveTab('notificaciones');
    showToast(
      `Alerta temprana ${createdCase.alertNumber} activada para ${student?.fullName ?? 'estudiante'} (${score.toFixed(2)}).`
    );
    onConsumePrefill?.();
  }, [initialPrefill, state.earlyAlerts, state.students, state.subjects, state.courses, skillBank, upsertEarlyAlert, onConsumePrefill]);

  // Synchronize draft selectors when opening create form
  useEffect(() => {
    if (!showCreateForm) return;
    const cId =
      draftCourseId && visibleCourses.some((c) => c.id === draftCourseId)
        ? draftCourseId
        : (visibleCourses[0]?.id ?? '');
    if (draftCourseId !== cId) setDraftCourseId(cId);
    const courseStudents = state.students.filter((s) => s.courseId === cId);
    if (courseStudents.length > 0 && !courseStudents.some((s) => s.id === draftStudentId)) {
      setDraftStudentId(courseStudents[0].id);
    }
    const courseSubjects = visibleSubjects.filter((s) => s.courseId === cId);
    if (courseSubjects.length > 0 && !courseSubjects.some((s) => s.id === draftSubjectId)) {
      setDraftSubjectId(courseSubjects[0].id);
    }
  }, [showCreateForm, draftCourseId, draftStudentId, draftSubjectId, visibleCourses, state.students, visibleSubjects]);

  const filteredAlerts = useMemo(() => {
    return (state.earlyAlerts ?? []).filter((a) => {
      if (
        !viewAll &&
        !visibleSubjectIds.has(a.subjectId) &&
        !(activeRole === 'tutor' && currentTeacher?.tutorCourseId === a.courseId)
      ) {
        return false;
      }
      if (selectedCourseId !== 'all' && a.courseId !== selectedCourseId) return false;
      if (selectedSubjectId !== 'all' && a.subjectId !== selectedSubjectId) return false;
      if (selectedMoment !== 'all' && a.moment !== selectedMoment) return false;
      if (selectedMonth !== 'all' && a.reportMonth !== selectedMonth) return false;
      if (selectedLevel !== 'all' && String(getEarlyAlertMieeLevel(a).level) !== selectedLevel) {
        return false;
      }
      return true;
    });
  }, [
    state.earlyAlerts,
    viewAll,
    visibleSubjectIds,
    activeRole,
    currentTeacher,
    selectedCourseId,
    selectedSubjectId,
    selectedMoment,
    selectedMonth,
    selectedLevel,
  ]);

  // Auto-select first matching case when selection becomes invalid
  useEffect(() => {
    if (filteredAlerts.length === 0) {
      if (selectedAlertId) setSelectedAlertId('');
      return;
    }
    if (!filteredAlerts.some((a) => a.id === selectedAlertId)) {
      setSelectedAlertId(filteredAlerts[0].id);
    }
  }, [filteredAlerts, selectedAlertId]);

  const activeCase = useMemo(
    () => filteredAlerts.find((a) => a.id === selectedAlertId) ?? filteredAlerts[0] ?? null,
    [filteredAlerts, selectedAlertId]
  );

  useEffect(() => {
    setReinfDraft(
      activeCase?.reinforcementScore !== null && activeCase?.reinforcementScore !== undefined
        ? activeCase.reinforcementScore.toFixed(2)
        : ''
    );
  }, [activeCase?.id, activeCase?.reinforcementScore]);

  const availableSubjectsForFilter = useMemo(() => {
    if (selectedCourseId === 'all') {
      return visibleSubjects;
    }
    return visibleSubjects.filter((s) => s.courseId === selectedCourseId);
  }, [visibleSubjects, selectedCourseId]);

  // Metrics
  const kpis = useMemo(() => {
    const list = filteredAlerts;
    const total = list.length;
    const momento1 = list.filter((a) => a.moment === 'formativa_continua').length;
    const momento2 = list.filter((a) => a.moment === 'cierre_sumativa').length;
    const underSeven = list.filter((a) => a.initialScore < 7.0).length;
    const passedOrClosed = list.filter(
      (a) => (a.finalScore !== null && a.finalScore >= 7.0) || a.decision === 'cerrar'
    ).length;
    const deceCount = list.filter((a) => a.decision === 'dece' || a.notifDECE).length;
    const nivel1 = list.filter((a) => getEarlyAlertMieeLevel(a).level === 1).length;
    const nivel2 = list.filter((a) => getEarlyAlertMieeLevel(a).level === 2).length;
    const nivel3 = list.filter((a) => getEarlyAlertMieeLevel(a).level === 3).length;
    return { total, momento1, momento2, underSeven, passedOrClosed, deceCount, nivel1, nivel2, nivel3 };
  }, [filteredAlerts]);

  const getNamesForCase = (c: EarlyAlertCase) => {
    const student = state.students.find((s) => s.id === c.studentId);
    const course = state.courses.find((cr) => cr.id === c.courseId);
    const subject = state.subjects.find((sb) => sb.id === c.subjectId);
    const period = state.periods.find((p) => p.id === c.periodId);
    return {
      studentName: student?.fullName ?? 'Estudiante',
      studentCode: student?.code ?? '',
      courseName: course?.shortName ?? course?.name ?? 'Curso',
      subjectName: subject?.name ?? 'Asignatura',
      periodName: period?.name ?? 'Trimestre Activo',
    };
  };

  const patchCase = (target: EarlyAlertCase, updates: Partial<EarlyAlertCase>) => {
    const merged: EarlyAlertCase = {
      ...target,
      ...updates,
    };
    const scoreEval = computeEarlyAlertFinalScore(
      merged.initialScore,
      merged.reinforcementScore,
      merged.evalOrigin
    );
    merged.finalScore = scoreEval.finalScore;
    upsertEarlyAlert(merged);
  };

  const handleScoreInlineChange = (
    c: EarlyAlertCase,
    field: 'initialScore' | 'reinforcementScore',
    rawVal: string
  ) => {
    if (field === 'reinforcementScore' && rawVal.trim() === '') {
      patchCase(c, { reinforcementScore: null });
      return;
    }
    const num = Number(rawVal);
    if (Number.isNaN(num)) return;
    const bounded = Math.max(0, Math.min(10, truncateToTwoDecimals(num)));
    patchCase(c, { [field]: bounded } as Partial<EarlyAlertCase>);
  };

  const handleCreateManualAlert = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftCourseId || !draftStudentId || !draftSubjectId) return;
    const scoreNum = Math.max(0.01, Math.min(9.99, truncateToTwoDecimals(Number(draftInitialScore) || 5.5)));
    const student = state.students.find((s) => s.id === draftStudentId);
    const subject = state.subjects.find((s) => s.id === draftSubjectId);
    const course = state.courses.find((c) => c.id === draftCourseId);
    const today = new Date().toISOString().slice(0, 10);
    const nextEnd = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const seq = String((state.earlyAlerts?.length ?? 0) + 1).padStart(2, '0');
    const newId = normalizeSlotIdPart(`alert-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`);

    const newCase: EarlyAlertCase = {
      id: newId,
      studentId: draftStudentId,
      courseId: draftCourseId,
      subjectId: draftSubjectId,
      periodId: state.activePeriodId,
      ...(draftActivityTitle.trim() ? { activityTitle: draftActivityTitle.trim().slice(0, 180) } : {}),
      moment: draftMoment,
      evalOrigin: draftEvalOrigin,
      alertNumber: `RAT-${seq}`,
      reportMonth: draftReportMonth,
      initialScore: scoreNum,
      reinforcementScore: null,
      finalScore: null,
      notifStudent: true,
      notifGuardian: false,
      notifDECE: scoreNum <= 4.0,
      nee: 'NO',
      guardianNameCI: student
        ? `${student.guardianName} (${student.guardianRelation})`
        : 'Representante Legal',
      guardianAgreement:
        draftMoment === 'formativa_continua'
          ? 'Activación temprana durante el trimestre tras resultado < 7,00. Refuerzo semanal con corresponsabilidad familiar (Art. 10 AM 082-A).'
          : 'Plan de refuerzo e intervención al cierre / evaluación sumativa (Arts. 11–13 AM 082-A).',
      attendanceDays: [false, false, false, false, false],
      attendanceNote: 'En seguimiento programado (5 sesiones).',
      planItems: [buildDefaultPlanItem(skillBank[0])],
      logro: LOGROS_CATALOG[1],
      dificultad: DIFICULTADES_CATALOG[1],
      sugerencia: SUGERENCIAS_CATALOG[0],
      decision: scoreNum <= 4.0 ? 'dece' : 'continuar',
      obsNota: OBSERVACIONES_NOTA_CATALOG[1],
      ppffNotifFinal: 'Pendiente de notificación en App Familiar',
      deceResponsible: 'Psic. Laura Méndez · DECE',
      directorArea: subject?.teacherName ?? course?.tutorName ?? 'Coordinación Académica',
      authorityName: 'Vicerrectorado / Dirección Académica',
      consolidatedReport: '',
      startDate: today,
      endDate: nextEnd,
      updatedAt: today,
    };

    upsertEarlyAlert(newCase);
    setSelectedCourseId('all');
    setSelectedSubjectId('all');
    setSelectedMoment('all');
    setSelectedMonth('all');
    setSelectedAlertId(newCase.id);
    setShowCreateForm(false);
    setDraftActivityTitle('');
    setActiveTab('notificaciones');
    showToast(`Expediente ${newCase.alertNumber} registrado en la Ruta de Alerta Temprana.`);
  };

  const handleExportCSV = () => {
    const headers = [
      'Codigo RAT',
      'Mes',
      'Momento',
      'Estudiante',
      'Curso',
      'Asignatura',
      'Insumo / Evaluacion',
      'Origen Normativo',
      'Nota Inicial',
      'Nota Refuerzo',
      'Nota Final Truncada',
      'Estado Normativo',
      'Notif. Representante',
      'NEE',
      'Asistencia (5 dias)',
      'Decision',
    ];
    const rows = filteredAlerts.map((a) => {
      const names = getNamesForCase(a);
      const calc = computeEarlyAlertFinalScore(a.initialScore, a.reinforcementScore, a.evalOrigin);
      const attCount = a.attendanceDays.filter(Boolean).length;
      const decisionObj = DECISIONES_CATALOG.find((d) => d.id === a.decision);
      return [
        a.alertNumber,
        a.reportMonth,
        a.moment === 'formativa_continua' ? 'Durante trimestre' : 'Cierre / Sumativa',
        names.studentName,
        names.courseName,
        names.subjectName,
        a.activityTitle || 'Promedio general',
        a.evalOrigin,
        a.initialScore.toFixed(2),
        a.reinforcementScore !== null ? a.reinforcementScore.toFixed(2) : '',
        a.finalScore !== null ? a.finalScore.toFixed(2) : '',
        calc.statusLabel,
        a.notifGuardian ? 'Si' : 'Pendiente',
        a.nee,
        `${attCount}/5`,
        decisionObj?.label ?? a.decision,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',');
    });

    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `RAT_KhipuEscolar_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Reporte CSV descargado correctamente.');
  };

  const handleExportJSON = () => {
    const payload = {
      institution: state.institutionName,
      academicYear: state.academicYear,
      exportedAt: new Date().toISOString(),
      earlyAlerts: filteredAlerts,
      skillBank,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Respaldo_RAT_${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Respaldo JSON de expedientes RAT descargado.');
  };

  const handleAddSkillBankItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBankDestreza.trim() || !newBankObjetivo.trim()) return;
    setSkillBank((prev) => [
      { destreza: newBankDestreza.trim(), objetivo: newBankObjetivo.trim() },
      ...prev,
    ]);
    setNewBankDestreza('');
    setNewBankObjetivo('');
    showToast('Destreza agregada al banco institucional.');
  };

  const renderStatusLabel = (c: EarlyAlertCase) => {
    const res = computeEarlyAlertFinalScore(c.initialScore, c.reinforcementScore, c.evalOrigin);
    if (c.decision === 'dece' || c.initialScore <= 4.0) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-red-200 bg-red-50 text-red-700 text-[11px] font-semibold whitespace-nowrap">
          <AlertTriangle className="w-3 h-3 shrink-0" />
          {c.decision === 'dece' ? 'Derivado DECE / UDAI' : res.statusLabel}
        </span>
      );
    }
    if (c.finalScore !== null && c.finalScore >= 7.0) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 text-[11px] font-semibold whitespace-nowrap">
          <CheckCircle2 className="w-3 h-3 shrink-0" />
          Supera (≥ 7,00)
        </span>
      );
    }
    if (res.statusTone === 'warn') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-blue-200 bg-blue-50 text-blue-700 text-[11px] font-semibold whitespace-nowrap">
          <ClipboardCheck className="w-3 h-3 shrink-0" />
          Mejora Directa
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-amber-200 bg-amber-50 text-amber-800 text-[11px] font-semibold whitespace-nowrap">
        <ShieldAlert className="w-3 h-3 shrink-0" />
        En Refuerzo (&lt; 7,00)
      </span>
    );
  };

  const activeNames = activeCase ? getNamesForCase(activeCase) : null;
  const activeCalc = activeCase
    ? computeEarlyAlertFinalScore(
        activeCase.initialScore,
        activeCase.reinforcementScore,
        activeCase.evalOrigin
      )
    : null;

  useEffect(() => {
    let active = true;
    const payload = activeCase?.digitalSignature?.qrPayload;
    if (!payload) {
      setQrPreviewDataUrl(null);
      return;
    }
    QRCode.toDataURL(payload, {
      width: 200,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrPreviewDataUrl(url);
      })
      .catch(() => {
        if (active) setQrPreviewDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [activeCase?.digitalSignature?.qrPayload]);

  const handleSignActiveCase = async () => {
    if (!activeCase) return;
    setSigningInProgress(true);
    try {
      const sig = await signEarlyAlertDigitally(
        activeCase.id,
        signerName,
        signerCedula,
        signerRole
      );
      if (sig) {
        showToast(
          `Firma digital verificable registrada: ${sig.signedDayOfWeek} ${sig.signedDate} ${sig.signedTime} (${sig.verificationCode}).`
        );
      }
    } finally {
      setSigningInProgress(false);
    }
  };

  const handleDownloadOfficialPdf = async () => {
    if (!activeCase) return;
    setPdfGenerating(true);
    try {
      let caseForPdf = activeCase;
      if (!caseForPdf.digitalSignature) {
        const signed = await signEarlyAlertDigitally(
          activeCase.id,
          signerName,
          signerCedula,
          signerRole
        );
        if (signed) {
          caseForPdf = { ...activeCase, digitalSignature: signed };
        }
      }
      const student = state.students.find((s) => s.id === caseForPdf.studentId);
      const course = state.courses.find((c) => c.id === caseForPdf.courseId);
      const subject = state.subjects.find((sb) => sb.id === caseForPdf.subjectId);
      const period = state.periods.find((p) => p.id === caseForPdf.periodId);
      const { fileName } = await generateRatOfficialPdf({
        alertCase: caseForPdf,
        student,
        course,
        subject,
        periodName: period?.name ?? 'Trimestre Activo',
        institutionName: state.institutionName,
        academicYear: state.academicYear,
        fallbackSigner: {
          name: signerName,
          cedula: signerCedula,
          role: signerRole,
        },
      });
      showToast(`Acta oficial generada en hoja membretada Andes College: ${fileName}`);
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'No se pudo generar el PDF en hoja membretada.'
      );
    } finally {
      setPdfGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Normative Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-medium">
              <span>Acuerdo Ministerial Nro. MINEDEC-2026-00082-A</span>
              <span aria-hidden="true">·</span>
              <span>Sierra–Amazonía 2026–2027</span>
              <span aria-hidden="true">·</span>
              <span>Art. 10, 11–13 y 23–27</span>
            </div>
            <h1 className="text-xl font-bold text-slate-900 mt-1">
              Ruta de Alerta Temprana y Refuerzo Pedagógico (RAT)
            </h1>
            <p className="text-sm text-slate-600 mt-1 max-w-4xl">
              Seguimiento preventivo continuo ante calificaciones de{' '}
              <span className="font-mono font-semibold text-slate-900">0,01 a 6,99</span>{' '}
              durante todo el trimestre (evaluación formativa) y escalamiento al cierre trimestral o
              evaluación sumativa.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nueva Alerta RAT
            </button>
            {activeCase && (
              <button
                type="button"
                disabled={pdfGenerating}
                onClick={handleDownloadOfficialPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                {pdfGenerating ? 'Generando PDF...' : 'Descargar Acta PDF'}
              </button>
            )}
            {onOpenTutorial && (
              <button
                type="button"
                onClick={onOpenTutorial}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PlayCircle className="w-3.5 h-3.5" />
                Tutorial Video RAT
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={handleExportJSON}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              JSON
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir
            </button>
          </div>
        </div>

        {/* Two Operational Moments Strip */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4 pt-4 border-t border-slate-200">
          <button
            type="button"
            onClick={() =>
              setSelectedMoment((curr) =>
                curr === 'formativa_continua' ? 'all' : 'formativa_continua'
              )
            }
            className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
              selectedMoment === 'formativa_continua'
                ? 'border-blue-600 bg-blue-50/70'
                : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900">
                Momento 1 · Durante todo el trimestre (Evaluación Formativa)
              </span>
              <span className="font-mono tabular-nums text-xs font-semibold text-blue-700 whitespace-nowrap shrink-0">
                {kpis.momento1} casos
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              Ante notas de 0,01 a 6,99: notificación inmediata al representante, refuerzo activo,
              promedio truncado con tope 7,00 y consolidado mensual.
            </p>
          </button>

          <button
            type="button"
            onClick={() =>
              setSelectedMoment((curr) => (curr === 'cierre_sumativa' ? 'all' : 'cierre_sumativa'))
            }
            className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
              selectedMoment === 'cierre_sumativa'
                ? 'border-blue-600 bg-blue-50/70'
                : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900">
                Momento 2 · Al cierre del trimestre o evaluación sumativa
              </span>
              <span className="font-mono tabular-nums text-xs font-semibold text-blue-700 whitespace-nowrap shrink-0">
                {kpis.momento2} casos
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              Si persiste &lt; 7,00: acta de compromiso PPFF, derivación DECE / evaluación
              psicopedagógica UDAI-PIAE, mejora sumativa con refuerzo o mejora directa (7,01–8,99).
            </p>
          </button>
        </div>

        {feedbackMessage && (
          <div className="mt-3 p-2.5 rounded-lg border border-blue-200 bg-blue-50 text-xs font-medium text-blue-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-blue-700" />
            <span>{feedbackMessage}</span>
          </div>
        )}
      </div>

      {/* Inline Create Modal / Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateManualAlert}
          className="bg-white border border-blue-200 rounded-xl p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Registrar Nuevo Expediente en Ruta de Alerta Temprana
              </h2>
              <p className="text-xs text-slate-500">
                Puede activarse de forma preventiva durante el trimestre o tras una evaluación sumativa.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 px-2.5 py-1.5 rounded-md border border-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cancelar
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Curso</label>
              <select
                value={draftCourseId}
                onChange={(e) => setDraftCourseId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-900"
              >
                {visibleCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Estudiante</label>
              <select
                value={draftStudentId}
                onChange={(e) => setDraftStudentId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-900"
              >
                {state.students
                  .filter((s) => s.courseId === draftCourseId)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Asignatura</label>
              <select
                value={draftSubjectId}
                onChange={(e) => setDraftSubjectId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-900"
              >
                {visibleSubjects
                  .filter((s) => s.courseId === draftCourseId)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mes del Seguimiento
              </label>
              <select
                value={draftReportMonth}
                onChange={(e) => setDraftReportMonth(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-900"
              >
                {MESES_LECTIVOS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Momento Normativo
              </label>
              <select
                value={draftMoment}
                onChange={(e) => {
                  const nextM = e.target.value as EarlyAlertMoment;
                  setDraftMoment(nextM);
                  setDraftEvalOrigin(nextM === 'formativa_continua' ? 'formativa' : 'sumativa_refuerzo');
                }}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-900"
              >
                <option value="formativa_continua">Momento 1 · Durante el trimestre</option>
                <option value="cierre_sumativa">Momento 2 · Cierre / Sumativa</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Origen Evaluativo
              </label>
              <select
                value={draftEvalOrigin}
                onChange={(e) => setDraftEvalOrigin(e.target.value as EarlyAlertEvalOrigin)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-900"
              >
                <option value="formativa">Formativa (0,01–6,99 · tope 7,00)</option>
                <option value="sumativa_refuerzo">Sumativa con Refuerzo (0,01–6,99 · tope 7,00)</option>
                <option value="sumativa_directa">Mejora Directa (7,01–8,99 · tope 9,00)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Calificación Inicial (0,01–10)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max="10"
                value={draftInitialScore}
                onChange={(e) => setDraftInitialScore(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg bg-white text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Insumo / Actividad (opcional)
              </label>
              <input
                type="text"
                placeholder="Ej. Taller Práctico 2 / Examen T1"
                value={draftActivityTitle}
                onChange={(e) => setDraftActivityTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-900"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Crear Expediente y Notificar
            </button>
          </div>
        </form>
      )}

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Expedientes en Ruta RAT</p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {kpis.total}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            N1: {kpis.nivel1} · N2: {kpis.nivel2} · N3: {kpis.nivel3}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Alerta Temprana (&lt; 7,00)</p>
          <p className="text-2xl font-bold text-amber-700 font-mono tabular-nums mt-1">
            {kpis.underSeven}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Rango 0,01 a 6,99 (Art. 10 AM 082-A)</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Superan / Cierran Ruta</p>
          <p className="text-2xl font-bold text-emerald-700 font-mono tabular-nums mt-1">
            {kpis.passedOrClosed}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Promedio final ≥ 7,00 o plan cerrado</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Derivados DECE / UDAI</p>
          <p className="text-2xl font-bold text-red-700 font-mono tabular-nums mt-1">
            {kpis.deceCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Seguimiento psicosocial o PIAE</p>
        </div>
      </div>

      {/* Filters & 5-Tab Workspace */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Filter Toolbar */}
        <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Filter className="w-3.5 h-3.5 text-slate-500" />
            <span>Filtros:</span>
          </div>

          <select
            value={selectedCourseId}
            onChange={(e) => {
              setSelectedCourseId(e.target.value);
              setSelectedSubjectId('all');
            }}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800"
          >
            <option value="all">Todos los cursos ({visibleCourses.length})</option>
            {visibleCourses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={selectedSubjectId}
            onChange={(e) => setSelectedSubjectId(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800"
          >
            <option value="all">Todas las asignaturas</option>
            {availableSubjectsForFilter.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={selectedMoment}
            onChange={(e) => setSelectedMoment(e.target.value as 'all' | EarlyAlertMoment)}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800"
          >
            <option value="all">Todos los momentos</option>
            <option value="formativa_continua">Momento 1 · Durante el trimestre</option>
            <option value="cierre_sumativa">Momento 2 · Cierre / Sumativa</option>
          </select>

          <select
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value as 'all' | '1' | '2' | '3')}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800"
          >
            <option value="all">Todos los niveles MIEE</option>
            <option value="1">Nivel 1 · Alerta preventiva</option>
            <option value="2">Nivel 2 · Intervención institucional</option>
            <option value="3">Nivel 3 · Apoyo especializado</option>
          </select>

          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800"
          >
            <option value="all">Todos los meses</option>
            {MESES_LECTIVOS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          {activeCase && activeNames && (
            <div className="ml-auto text-xs text-slate-600 flex items-center gap-2">
              <span className="font-semibold text-slate-900">{activeNames.studentName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-blue-700 font-semibold">{activeCase.alertNumber}</span>
            </div>
          )}
        </div>

        {/* 5 Operational Tabs */}
        <div className="px-4 pt-3 border-b border-slate-200 flex items-center gap-1 overflow-x-auto bg-white">
          {[
            { id: 'nomina', label: '1. Nómina y Cálculo', icon: Users },
            { id: 'notificaciones', label: '2. Notificaciones y PPFF', icon: Send },
            { id: 'plan', label: '3. Plan de Destrezas', icon: BookOpen },
            { id: 'asistencia', label: '4. Asistencia (5 Días)', icon: CalendarCheck },
            { id: 'informe', label: '5. Resultados e Informe', icon: FileText },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as RatTab)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-blue-700 text-blue-700 bg-blue-50/40'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="p-5">
          {/* TAB 1: NOMINA, REGISTRO Y CALCULO NORMATIVO */}
          {activeTab === 'nomina' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span>
                  Regla de cálculo (Art. 8 y 10 AM 082-A): Promedio simple entre nota inicial y
                  refuerzo truncado a 2 decimales sin redondeo. Tope 7,00 en refuerzo formativo o
                  sumativo (hasta 9,00 en Mejora Directa). Si no supera la nota inicial, se mantiene
                  la inicial.
                </span>
              </div>

              {filteredAlerts.length === 0 ? (
                <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl">
                  <ShieldAlert className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-700">
                    No existen alertas con los filtros seleccionados
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Usa el botón &ldquo;Nueva Alerta RAT&rdquo; o activa el botón RAT junto a una
                    calificación menor a 7,00 en el Leccionario.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                        <th className="py-2.5 px-3">Expediente</th>
                        <th className="py-2.5 px-3">Estudiante y Curso</th>
                        <th className="py-2.5 px-3">Asignatura / Momento</th>
                        <th className="py-2.5 px-3 text-right">Inicial</th>
                        <th className="py-2.5 px-3 text-right">Refuerzo</th>
                        <th className="py-2.5 px-3 text-right">Final Trunc.</th>
                        <th className="py-2.5 px-3">Estado</th>
                        <th className="py-2.5 px-3 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredAlerts.map((c) => {
                        const names = getNamesForCase(c);
                        const isSelected = activeCase?.id === c.id;
                        return (
                          <tr
                            key={c.id}
                            onClick={() => setSelectedAlertId(c.id)}
                            className={`transition-colors cursor-pointer ${
                              isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-2.5 px-3 align-top">
                              <div className="font-mono font-bold text-slate-900">
                                {c.alertNumber}
                              </div>
                              <div className="text-[11px] text-slate-500">{c.reportMonth}</div>
                              {(() => {
                                const lvl = getEarlyAlertMieeLevel(c);
                                const cls =
                                  lvl.tone === 'red'
                                    ? 'bg-red-50 text-red-700 border-red-200'
                                    : lvl.tone === 'amber'
                                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                                      : 'bg-blue-50 text-blue-700 border-blue-200';
                                return (
                                  <span
                                    title={lvl.responsible}
                                    className={`inline-block mt-1 px-1.5 py-0.5 text-[10px] font-semibold rounded border whitespace-nowrap ${cls}`}
                                  >
                                    {lvl.shortLabel} · {lvl.label}
                                  </span>
                                );
                              })()}
                            </td>
                            <td className="py-2.5 px-3 align-top">
                              <div className="font-semibold text-slate-900">{names.studentName}</div>
                              <div className="text-[11px] text-slate-500">
                                {names.courseName} · {names.periodName}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 align-top">
                              <div className="font-medium text-slate-800">{names.subjectName}</div>
                              <div className="text-[11px] text-slate-500">
                                {c.moment === 'formativa_continua'
                                  ? 'Momento 1: Durante trimestre'
                                  : 'Momento 2: Cierre / Sumativa'}
                                {c.activityTitle ? ` · ${c.activityTitle}` : ''}
                              </div>
                            </td>
                            <td
                              className="py-2.5 px-3 text-right align-top"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                max="10"
                                value={c.initialScore}
                                onChange={(e) =>
                                  handleScoreInlineChange(c, 'initialScore', e.target.value)
                                }
                                className="w-16 px-2 py-1 text-right font-mono tabular-nums border border-slate-200 rounded bg-white text-slate-900"
                              />
                            </td>
                            <td
                              className="py-2.5 px-3 text-right align-top"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                max="10"
                                placeholder="—"
                                value={c.reinforcementScore ?? ''}
                                onChange={(e) =>
                                  handleScoreInlineChange(c, 'reinforcementScore', e.target.value)
                                }
                                className="w-16 px-2 py-1 text-right font-mono tabular-nums border border-slate-200 rounded bg-white text-slate-900"
                              />
                            </td>
                            <td className="py-2.5 px-3 text-right align-top font-mono tabular-nums font-bold text-slate-900">
                              {c.finalScore !== null ? c.finalScore.toFixed(2) : '—'}
                            </td>
                            <td className="py-2.5 px-3 align-top">{renderStatusLabel(c)}</td>
                            <td
                              className="py-2.5 px-3 text-right align-top"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center gap-1.5">
                                {c.reinforcementScore !== null && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const res = emitEarlyAlertReportAndSyncGrade(
                                        c.id,
                                        undefined,
                                        undefined,
                                        currentTeacher?.fullName ?? signerName
                                      );
                                      showToast(
                                        res?.gradebookSyncSummary
                                          ? `Libro de Notas actualizado: ${res.gradebookSyncSummary}`
                                          : 'Nota de refuerzo colocada en el Libro de Notas.'
                                      );
                                    }}
                                    className="px-2.5 py-1 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    {c.reportEmittedAt ? 'Actualizar Nota' : 'Aplicar Nota'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedAlertId(c.id);
                                    setActiveTab('notificaciones');
                                  }}
                                  className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  Gestionar
                                </button>
                                <button
                                  type="button"
                                  title="Eliminar expediente RAT"
                                  onClick={() => {
                                    deleteEarlyAlert(c.id);
                                    showToast(`Expediente ${c.alertNumber} eliminado.`);
                                  }}
                                  className="p-1.5 rounded-md border border-slate-200 text-slate-400 hover:text-red-700 hover:border-red-200 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PROGRAMACION, NOTIFICACIONES Y COMPROMISO PPFF */}
          {activeTab === 'notificaciones' && (
            <div>
              {!activeCase || !activeNames || !activeCalc ? (
                <p className="text-sm text-slate-500">
                  Selecciona o crea un expediente RAT para configurar notificaciones y compromisos.
                </p>
              ) : (
                <div className="space-y-5">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-200">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        {activeNames.studentName} · {activeNames.subjectName}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {activeNames.courseName} · {activeCase.alertNumber} · Estado:{' '}
                        <span className="font-semibold text-slate-800">{activeCalc.statusLabel}</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const entry = notifyEarlyAlertRecipient(
                            activeCase.id,
                            'estudiante',
                            currentTeacher?.fullName
                          );
                          if (entry) {
                            showToast(
                              `Estudiante notificado: ${entry.dayOfWeek} ${entry.date} a las ${entry.time}.`
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5 text-blue-700" />
                        Notificar Estudiante
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const entry = notifyEarlyAlertRecipient(
                            activeCase.id,
                            'representante',
                            currentTeacher?.fullName
                          );
                          if (entry) {
                            showToast(
                              `Representante notificado: ${entry.dayOfWeek} ${entry.date} a las ${entry.time}.`
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Notificar Representante
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const entry = notifyEarlyAlertRecipient(
                            activeCase.id,
                            'ambos',
                            currentTeacher?.fullName
                          );
                          if (entry) {
                            showToast(
                              `Notificación conjunta registrada el ${entry.dayOfWeek} ${entry.date} a las ${entry.time}.`
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Users className="w-3.5 h-3.5" />
                        Notificar Ambos y App Familiar
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Código de Alerta
                      </label>
                      <input
                        type="text"
                        value={activeCase.alertNumber}
                        onChange={(e) => patchCase(activeCase, { alertNumber: e.target.value })}
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Mes de Reporte Mensual
                      </label>
                      <select
                        value={activeCase.reportMonth}
                        onChange={(e) => patchCase(activeCase, { reportMonth: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                      >
                        {MESES_LECTIVOS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Momento Normativo
                      </label>
                      <select
                        value={activeCase.moment}
                        onChange={(e) =>
                          patchCase(activeCase, { moment: e.target.value as EarlyAlertMoment })
                        }
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                      >
                        <option value="formativa_continua">
                          Momento 1 · Durante todo el trimestre
                        </option>
                        <option value="cierre_sumativa">
                          Momento 2 · Al cierre o evaluación sumativa
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Fecha Inicio Refuerzo
                      </label>
                      <input
                        type="date"
                        value={activeCase.startDate}
                        onChange={(e) => patchCase(activeCase, { startDate: e.target.value })}
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Fecha Cierre / Evaluación
                      </label>
                      <input
                        type="date"
                        value={activeCase.endDate}
                        onChange={(e) => patchCase(activeCase, { endDate: e.target.value })}
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        ¿Asociado a NEE (DUA / PIAE)?
                      </label>
                      <select
                        value={activeCase.nee}
                        onChange={(e) =>
                          patchCase(activeCase, { nee: e.target.value as 'SI' | 'NO' })
                        }
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                      >
                        <option value="NO">NO · Atención preventiva estándar</option>
                        <option value="SI">SI · Requiere ajustes razonables DUA / UDAI</option>
                      </select>
                    </div>
                  </div>

                  {/* Notification Checkboxes */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="flex items-center gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeCase.notifStudent}
                        onChange={(e) =>
                          patchCase(activeCase, { notifStudent: e.target.checked })
                        }
                        className="rounded border-slate-300 text-blue-700"
                      />
                      <span className="text-xs font-semibold text-slate-800">
                        Estudiante informado
                      </span>
                    </label>
                    <label className="flex items-center gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeCase.notifGuardian}
                        onChange={(e) =>
                          patchCase(activeCase, { notifGuardian: e.target.checked })
                        }
                        className="rounded border-slate-300 text-blue-700"
                      />
                      <span className="text-xs font-semibold text-slate-800">
                        Representante notificado
                      </span>
                    </label>
                    <label className="flex items-center gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeCase.notifDECE}
                        onChange={(e) => patchCase(activeCase, { notifDECE: e.target.checked })}
                        className="rounded border-slate-300 text-blue-700"
                      />
                      <span className="text-xs font-semibold text-slate-800">
                        DECE / Autoridad en conocimiento
                      </span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Representante Legal / Cédula
                      </label>
                      <input
                        type="text"
                        value={activeCase.guardianNameCI}
                        onChange={(e) => patchCase(activeCase, { guardianNameCI: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Compromiso y Acuerdos de Corresponsabilidad (Art. 5 AM 082-A)
                      </label>
                      <textarea
                        rows={2}
                        value={activeCase.guardianAgreement}
                        onChange={(e) =>
                          patchCase(activeCase, { guardianAgreement: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-700 space-y-1">
                    <div className="font-bold text-slate-900">
                      Marco Legal de Corresponsabilidad Familiar (Art. 5 Acuerdo MINEDEC-2026-00082-A)
                    </div>
                    <p>
                      Las madres, padres, representantes legales o adultos cuidadores son
                      responsables del seguimiento y acompañamiento permanente. Si tras el refuerzo
                      persiste un desempeño inferior a 7,00 o existen incumplimientos documentados de
                      compromisos o dilatación injustificada de informe psicopedagógico, la
                      institución podrá activar actas formales y el Código de Convivencia.
                    </p>
                  </div>

                  {/* Audit Trail of Notifications (Day, Date, Time) */}
                  <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                    <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-blue-700" />
                        <h4 className="text-xs font-bold text-slate-900">
                          Bitácora Legal de Notificaciones Emitidas (Día, Fecha y Hora Exacta)
                        </h4>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-slate-600 font-semibold">
                        {(activeCase.notificationLogs ?? []).length} registros guardados
                      </span>
                    </div>

                    {(activeCase.notificationLogs ?? []).length === 0 ? (
                      <div className="p-4 text-xs text-slate-500">
                        Aún no se registran envíos con sello de fecha y hora. Usa los botones{' '}
                        <span className="font-semibold text-slate-700">Notificar Estudiante</span>,{' '}
                        <span className="font-semibold text-slate-700">Notificar Representante</span> o{' '}
                        <span className="font-semibold text-slate-700">Notificar Ambos</span> para generar constancia automática con día de la semana, fecha y hora.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-600">
                              <th className="py-2.5 px-3 font-semibold">Día</th>
                              <th className="py-2.5 px-3 font-semibold">Fecha</th>
                              <th className="py-2.5 px-3 font-semibold">Hora</th>
                              <th className="py-2.5 px-3 font-semibold">Destinatario</th>
                              <th className="py-2.5 px-3 font-semibold">Canal</th>
                              <th className="py-2.5 px-3 font-semibold">Emitido por / Detalle</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-xs">
                            {(activeCase.notificationLogs ?? []).map((log) => (
                              <tr key={log.id} className="hover:bg-slate-50/70">
                                <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                                  {log.dayOfWeek}
                                </td>
                                <td className="py-2.5 px-3 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                                  {log.date}
                                </td>
                                <td className="py-2.5 px-3 font-mono tabular-nums text-blue-700 font-semibold whitespace-nowrap">
                                  {log.time}
                                </td>
                                <td className="py-2.5 px-3 text-slate-800 font-medium">
                                  {log.recipientLabel}
                                </td>
                                <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                                  {log.channel}
                                </td>
                                <td className="py-2.5 px-3 text-slate-600">
                                  <div className="font-medium text-slate-800">{log.actorName}</div>
                                  <div className="text-[11px] text-slate-500">{log.detail}</div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PLANIFICACION DE DESTREZAS PRIORIZADAS */}
          {activeTab === 'plan' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Planificación de Destrezas Priorizadas y Metodologías DUA
                  </h3>
                  <p className="text-xs text-slate-500">
                    Selecciona estrategias del catálogo ministerial para autocompletar actividades y
                    evidencias verificables.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSkillBankEditor((v) => !v)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {showSkillBankEditor ? 'Ocultar Banco de Destrezas' : 'Banco de Destrezas'}
                  </button>
                  {activeCase && (
                    <button
                      type="button"
                      disabled={activeCase.planItems.length >= 10}
                      onClick={() =>
                        patchCase(activeCase, {
                          planItems: [...activeCase.planItems, buildDefaultPlanItem(skillBank[0])],
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Agregar Destreza
                    </button>
                  )}
                </div>
              </div>

              {/* Editable Skill Bank */}
              {showSkillBankEditor && (
                <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/40 space-y-3">
                  <div className="text-xs font-bold text-slate-900">
                    Banco Editable de Destrezas y Objetivos ({skillBank.length} guardados)
                  </div>
                  <form onSubmit={handleAddSkillBankItem} className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="Código y enunciado de la destreza..."
                      value={newBankDestreza}
                      onChange={(e) => setNewBankDestreza(e.target.value)}
                      className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                    />
                    <input
                      type="text"
                      placeholder="Objetivo de aprendizaje asociado..."
                      value={newBankObjetivo}
                      onChange={(e) => setNewBankObjetivo(e.target.value)}
                      className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Guardar en Banco
                    </button>
                  </form>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {skillBank.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-start justify-between gap-2 p-2 rounded-lg bg-white border border-slate-200 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800">{item.destreza}</div>
                          <div className="text-slate-500">{item.objetivo}</div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {activeCase && (
                            <button
                              type="button"
                              onClick={() => {
                                if (activeCase.planItems.length >= 10) return;
                                patchCase(activeCase, {
                                  planItems: [...activeCase.planItems, buildDefaultPlanItem(item)],
                                });
                                showToast('Destreza incorporada al plan de refuerzo.');
                              }}
                              className="px-2 py-1 rounded bg-blue-50 text-blue-700 font-semibold hover:bg-blue-100 whitespace-nowrap cursor-pointer"
                            >
                              Usar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setSkillBank((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-1 text-slate-400 hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeCase ? (
                <div className="space-y-4">
                  {activeCase.planItems.map((item, idx) => {
                    const templates = ESTRATEGIAS_CATALOG[item.estrategia] ?? [];
                    const updateItem = (patch: Partial<EarlyAlertPlanItem>) => {
                      const nextPlan = activeCase.planItems.map((p) =>
                        p.id === item.id ? { ...p, ...patch } : p
                      );
                      patchCase(activeCase, { planItems: nextPlan });
                    };
                    return (
                      <div
                        key={item.id}
                        className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900">
                            Destreza Priorizada {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="flex items-center gap-2">
                            <select
                              value=""
                              onChange={(e) => {
                                const found = skillBank[Number(e.target.value)];
                                if (found) {
                                  updateItem({
                                    destreza: found.destreza,
                                    objetivo: found.objetivo,
                                  });
                                }
                              }}
                              className="px-2 py-1 text-[11px] border border-slate-200 rounded bg-white text-slate-700"
                            >
                              <option value="">Cargar del banco...</option>
                              {skillBank.map((sb, sIdx) => (
                                <option key={sIdx} value={sIdx}>
                                  {sb.destreza.slice(0, 58)}...
                                </option>
                              ))}
                            </select>
                            {activeCase.planItems.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  patchCase(activeCase, {
                                    planItems: activeCase.planItems.filter((p) => p.id !== item.id),
                                  })
                                }
                                className="p-1 rounded text-slate-400 hover:text-red-700 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Destreza con Criterio de Desempeño
                            </label>
                            <textarea
                              rows={2}
                              value={item.destreza}
                              onChange={(e) => updateItem({ destreza: e.target.value })}
                              className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Objetivo de Aprendizaje
                            </label>
                            <textarea
                              rows={2}
                              value={item.objetivo}
                              onChange={(e) => updateItem({ objetivo: e.target.value })}
                              className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Modalidad
                            </label>
                            <select
                              value={item.modalidad}
                              onChange={(e) => updateItem({ modalidad: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                            >
                              {MODALIDADES_CATALOG.map((m) => (
                                <option key={m} value={m}>
                                  {m}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Tipo de Atención
                            </label>
                            <select
                              value={item.tipoAtencion}
                              onChange={(e) => updateItem({ tipoAtencion: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                            >
                              {TIPOS_ATENCION_CATALOG.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Duración Programada
                            </label>
                            <select
                              value={item.duracion}
                              onChange={(e) => updateItem({ duracion: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                            >
                              {DURACIONES_CATALOG.map((d) => (
                                <option key={d} value={d}>
                                  {d}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Estrategia Metodológica (8 oficiales)
                            </label>
                            <select
                              value={item.estrategia}
                              onChange={(e) => {
                                const strat = e.target.value;
                                const firstTpl = ESTRATEGIAS_CATALOG[strat]?.[0];
                                updateItem({
                                  estrategia: strat,
                                  actividad: firstTpl?.act ?? item.actividad,
                                  evidencia: firstTpl?.ev ?? item.evidencia,
                                });
                              }}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                            >
                              {Object.keys(ESTRATEGIAS_CATALOG).map((k) => (
                                <option key={k} value={k}>
                                  {k}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Plantilla Sugerida de Actividad
                            </label>
                            <select
                              value=""
                              onChange={(e) => {
                                const tpl = templates[Number(e.target.value)];
                                if (tpl) {
                                  updateItem({ actividad: tpl.act, evidencia: tpl.ev });
                                }
                              }}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                            >
                              <option value="">Seleccionar variante de actividad...</option>
                              {templates.map((tpl, tIdx) => (
                                <option key={tIdx} value={tIdx}>
                                  Opción {tIdx + 1}: {tpl.act.slice(0, 62)}...
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Actividad de Refuerzo
                            </label>
                            <textarea
                              rows={2}
                              value={item.actividad}
                              onChange={(e) => updateItem({ actividad: e.target.value })}
                              className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Evidencia Verificable
                            </label>
                            <textarea
                              rows={2}
                              value={item.evidencia}
                              onChange={(e) => updateItem({ evidencia: e.target.value })}
                              className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  Selecciona un expediente RAT para editar su plan de destrezas.
                </p>
              )}
            </div>
          )}

          {/* TAB 4: ASISTENCIA AL REFUERZO (5 DIAS) */}
          {activeTab === 'asistencia' && (
            <div>
              {!activeCase || !activeNames ? (
                <p className="text-sm text-slate-500">
                  Selecciona un expediente RAT para registrar la asistencia al refuerzo pedagógico.
                </p>
              ) : (
                <div className="space-y-5">
                  {(() => {
                    const attendedCount = activeCase.attendanceDays.filter(Boolean).length;
                    const pct = Math.round((attendedCount / 5) * 100);
                    return (
                      <>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
                          <div>
                            <h3 className="text-base font-bold text-slate-900">
                              Control de Asistencia al Refuerzo Pedagógico (5 Jornadas)
                            </h3>
                            <p className="text-xs text-slate-500">
                              {activeNames.studentName} · {activeNames.subjectName} · Conforme
                              cronograma Art. 10 y Sección 9 Instructivo 2026.
                            </p>
                          </div>
                          <div className="text-right">
                            <div className="text-xl font-bold font-mono tabular-nums text-blue-700">
                              {pct}% Asistencia
                            </div>
                            <div className="text-xs text-slate-500 font-mono tabular-nums">
                              {attendedCount} de 5 sesiones cumplidas
                            </div>
                          </div>
                        </div>

                        <div className="w-full h-2.5 bg-slate-100 rounded-lg overflow-hidden border border-slate-200">
                          <div
                            className="h-full bg-blue-700 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                          {[0, 1, 2, 3, 4].map((dayIdx) => {
                            const checked = Boolean(activeCase.attendanceDays[dayIdx]);
                            return (
                              <label
                                key={dayIdx}
                                className={`flex flex-col items-center justify-center p-4 rounded-xl border cursor-pointer transition-colors ${
                                  checked
                                    ? 'border-blue-600 bg-blue-50/70 text-blue-900'
                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) => {
                                    const nextDays = [...activeCase.attendanceDays];
                                    nextDays[dayIdx] = e.target.checked;
                                    patchCase(activeCase, { attendanceDays: nextDays });
                                  }}
                                  className="mb-2 w-4 h-4 text-blue-700 rounded border-slate-300"
                                />
                                <span className="text-xs font-bold">Día {dayIdx + 1}</span>
                                <span className="text-[11px] text-slate-500 mt-0.5">
                                  {checked ? 'Asistió' : 'Pendiente / Falta'}
                                </span>
                              </label>
                            );
                          })}
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Observación de Asistencia / Justificación
                          </label>
                          <textarea
                            rows={3}
                            value={activeCase.attendanceNote}
                            onChange={(e) =>
                              patchCase(activeCase, { attendanceNote: e.target.value })
                            }
                            placeholder="Registra puntualidad, entrega de guías o justificación del representante..."
                            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                          />
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: RESULTADOS, DERIVACION DECE/UDAI E INFORME CONSOLIDADO */}
          {activeTab === 'informe' && (
            <div>
              {!activeCase || !activeNames ? (
                <p className="text-sm text-slate-500">
                  Selecciona un expediente RAT para generar resultados e informe mensual consolidado.
                </p>
              ) : (
                <div className="space-y-5">
                  {/* 5.1 Calificacion del Refuerzo Pedagogico y Colocacion Automatica en Libro de Notas */}
                  {(() => {
                    const effectiveMieeMode: MieeReinforcementMode =
                      activeCase.mieeMode ??
                      state.evaluationModel.mieeReinforcementMode ??
                      'insumo_adicional';
                    const parsedDraft = reinfDraft.trim().replace(',', '.');
                    const parsedNum = parsedDraft === '' ? null : Number(parsedDraft);
                    const liveReinfScore =
                      parsedNum !== null && !Number.isNaN(parsedNum)
                        ? Math.max(0.01, Math.min(10, truncateToTwoDecimals(parsedNum)))
                        : activeCase.reinforcementScore;
                    const linkedAct = activeCase.activityId
                      ? state.activities.find((a) => a.id === activeCase.activityId)
                      : undefined;
                    const inferredType =
                      linkedAct?.type ??
                      (activeCase.moment === 'cierre_sumativa' && !activeCase.activityId
                        ? 'examen'
                        : 'tarea');
                    const sim = computeRatBlockSimulation({
                      studentId: activeCase.studentId,
                      subjectId: activeCase.subjectId,
                      periodId: activeCase.periodId,
                      activityType: inferredType,
                      targetActivityId: activeCase.activityId,
                      ratActivityId: normalizeSlotIdPart(`act-rat-${activeCase.id}`),
                      initialScore: activeCase.initialScore,
                      reinforcementScore: liveReinfScore,
                      evalOrigin: activeCase.evalOrigin,
                      mieeMode: effectiveMieeMode,
                      activities: state.activities,
                      grades: state.grades,
                      scaleMax: state.evaluationModel.scaleMax,
                    });

                    const commitDraft = (raw: string) => {
                      const clean = raw.trim().replace(',', '.');
                      if (clean === '') {
                        setReinfDraft('');
                        patchCase(activeCase, { reinforcementScore: null });
                        return;
                      }
                      const num = Number(clean);
                      if (Number.isNaN(num)) {
                        setReinfDraft(
                          activeCase.reinforcementScore !== null
                            ? activeCase.reinforcementScore.toFixed(2)
                            : ''
                        );
                        return;
                      }
                      const bounded = Math.max(0.01, Math.min(10, truncateToTwoDecimals(num)));
                      setReinfDraft(bounded.toFixed(2));
                      patchCase(activeCase, { reinforcementScore: bounded });
                    };

                    return (
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 border-b border-slate-200 pb-3">
                          <div>
                            <h4 className="text-sm font-semibold text-slate-900">
                              5.1 Calificación del Refuerzo Pedagógico (/10,00) y Colocación Automática en Libro de Notas
                            </h4>
                            <p className="text-xs text-slate-600 mt-0.5">
                              La nota baja inicial ({activeCase.initialScore.toFixed(2)}/10) se conserva como respaldo obligatorio. Al emitir el informe, la calificación se registra automáticamente en el Libro de Notas según el MIEE institucional.
                            </p>
                          </div>
                          <span className="text-[11px] font-mono font-semibold text-blue-800 bg-blue-50 border border-blue-200 rounded-md px-2.5 py-1 whitespace-nowrap shrink-0 self-start lg:self-center">
                            AM 082-A · Art. 10 y 11–14
                          </span>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                          {/* Grade Input */}
                          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-3.5 space-y-3">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-600 font-medium">Nota inicial respaldada:</span>
                              <span className="font-mono tabular-nums font-bold text-red-700">
                                {activeCase.initialScore.toFixed(2)} / 10.00
                              </span>
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-slate-800 mb-1">
                                Nota obtenida en Refuerzo (/10,00)
                              </label>
                              <input
                                type="text"
                                inputMode="decimal"
                                placeholder="Ej: 9.00"
                                value={reinfDraft}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => {
                                  const val = e.target.value.replace(',', '.');
                                  if (/^\d{0,2}(\.\d{0,2})?$/.test(val)) {
                                    setReinfDraft(val);
                                    if (val === '') {
                                      patchCase(activeCase, { reinforcementScore: null });
                                    } else {
                                      const parsed = Number(val);
                                      if (!Number.isNaN(parsed) && parsed >= 0.01 && parsed <= 10) {
                                        patchCase(activeCase, {
                                          reinforcementScore: truncateToTwoDecimals(parsed),
                                        });
                                      }
                                    }
                                  }
                                }}
                                onBlur={() => commitDraft(reinfDraft)}
                                className="w-full px-3 py-2 text-base font-mono tabular-nums font-semibold border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                              />
                              <p className="text-[11px] text-slate-500 mt-1">
                                Escala normal 1,00 a 10,00 con dos decimales truncados.
                              </p>
                            </div>
                          </div>

                          {/* MIEE Institutional Option Selector */}
                          <div className="lg:col-span-8 space-y-2.5">
                            <label className="block text-xs font-semibold text-slate-800">
                              Modalidad MIEE Institucional para Registro Automático en Libro de Notas
                            </label>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <button
                                type="button"
                                onClick={() =>
                                  patchCase(activeCase, { mieeMode: 'insumo_adicional' })
                                }
                                className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                                  effectiveMieeMode === 'insumo_adicional'
                                    ? 'border-blue-600 bg-blue-50/70'
                                    : 'border-slate-200 bg-white hover:bg-slate-50'
                                }`}
                              >
                                <div className="text-xs font-bold text-slate-900">
                                  Opción A: 5.º Insumo / Insumo Adicional RAT
                                </div>
                                <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                                  Conserva intacta la nota inicial baja ({activeCase.initialScore.toFixed(2)}) y crea un insumo de refuerzo adicional. Si el promedio previo del bloque era &lt; 7,00 aplica tope 7,00 (Art. 10); si ya superaba 7,00 conserva su cálculo real.
                                </p>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  patchCase(activeCase, { mieeMode: 'promedio_insumo_tope_7' })
                                }
                                className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                                  effectiveMieeMode === 'promedio_insumo_tope_7'
                                    ? 'border-blue-600 bg-blue-50/70'
                                    : 'border-slate-200 bg-white hover:bg-slate-50'
                                }`}
                              >
                                <div className="text-xs font-bold text-slate-900">
                                  Opción B: Promedio Directo sobre Insumo (Tope 7,00)
                                </div>
                                <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                                  Mantiene el número original de insumos: promedia la nota inicial con el refuerzo (tope 7,00 en alerta temprana o 9,00 en mejora directa) y guarda la nota inicial como respaldo auditado.
                                </p>
                              </button>
                            </div>

                            {/* Live Simulation Box */}
                            <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                                <div className="bg-slate-50 rounded-lg p-2">
                                  <div className="text-[10px] text-slate-500">Bloque ({sim.activityTypeLabel})</div>
                                  <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                                    {sim.initialCount} {'->'} {sim.resultingCount} ins.
                                  </div>
                                </div>
                                <div className="bg-slate-50 rounded-lg p-2">
                                  <div className="text-[10px] text-slate-500">Prom. bloque previo</div>
                                  <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                                    {sim.initialBlockAvg !== null ? sim.initialBlockAvg.toFixed(2) : '—'}
                                  </div>
                                </div>
                                <div className="bg-slate-50 rounded-lg p-2">
                                  <div className="text-[10px] text-slate-500">
                                    {effectiveMieeMode === 'insumo_adicional'
                                      ? 'Nota Insumo RAT'
                                      : `Insumo (tope ${sim.capApplied.toFixed(2)})`}
                                  </div>
                                  <div className="font-mono tabular-nums font-bold text-blue-700 mt-0.5">
                                    {sim.insumoFinalScore !== null ? sim.insumoFinalScore.toFixed(2) : '—'}
                                  </div>
                                </div>
                                <div className="bg-blue-50/70 border border-blue-100 rounded-lg p-2">
                                  <div className="text-[10px] text-blue-700 font-medium">
                                    Prom. bloque resultante
                                  </div>
                                  <div className="font-mono tabular-nums font-bold text-slate-900 mt-0.5">
                                    {sim.resultingBlockAvg !== null ? sim.resultingBlockAvg.toFixed(2) : '—'}
                                    {sim.blockCappedAtSeven && (
                                      <span className="ml-1 text-[10px] font-normal text-amber-700">
                                        (Tope 7,00)
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                              <p className="text-[11px] text-slate-700 leading-relaxed">
                                {sim.summaryText}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-200">
                          <div className="text-xs text-slate-600">
                            {activeCase.reportEmittedAt ? (
                              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800">
                                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                                <span>
                                  Última emisión y sincronización:{' '}
                                  <strong className="font-mono tabular-nums">
                                    {activeCase.reportEmittedAt}
                                  </strong>
                                  {activeCase.gradebookSyncSummary
                                    ? ` · ${activeCase.gradebookSyncSummary}`
                                    : ''}
                                </span>
                              </span>
                            ) : (
                              <span>
                                Ingresa la nota de refuerzo y emite el informe para actualizar el Libro de Notas automáticamente.
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={liveReinfScore === null}
                            onClick={() => {
                              if (liveReinfScore === null) return;
                              const updated = emitEarlyAlertReportAndSyncGrade(
                                activeCase.id,
                                liveReinfScore,
                                effectiveMieeMode,
                                currentTeacher?.fullName ?? signerName
                              );
                              if (updated) {
                                showToast(
                                  `Informe RAT emitido y nota colocada en Libro de Notas (${updated.reportEmittedAt}).`
                                );
                              }
                            }}
                            className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <ClipboardCheck className="w-4 h-4" />
                            <span>Emitir Informe RAT y Colocar Nota en Libro de Notas</span>
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Logro Observado (Catálogo Oficial)
                      </label>
                      <select
                        value={activeCase.logro}
                        onChange={(e) => patchCase(activeCase, { logro: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                      >
                        {LOGROS_CATALOG.map((l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Dificultad Identificada
                      </label>
                      <select
                        value={activeCase.dificultad}
                        onChange={(e) => patchCase(activeCase, { dificultad: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                      >
                        {DIFICULTADES_CATALOG.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Sugerencia Pedagógica y Familiar
                      </label>
                      <select
                        value={activeCase.sugerencia}
                        onChange={(e) => patchCase(activeCase, { sugerencia: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                      >
                        {SUGERENCIAS_CATALOG.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Observación en Calificación
                      </label>
                      <select
                        value={activeCase.obsNota}
                        onChange={(e) => patchCase(activeCase, { obsNota: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                      >
                        {OBSERVACIONES_NOTA_CATALOG.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Decision Radios */}
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      Decisión de Seguimiento y Escalamiento (Art. 10 AM 082-A)
                    </label>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {DECISIONES_CATALOG.map((dec) => {
                        const selected = activeCase.decision === dec.id;
                        return (
                          <button
                            key={dec.id}
                            type="button"
                            onClick={() =>
                              patchCase(activeCase, {
                                decision: dec.id as EarlyAlertDecision,
                                notifDECE: dec.id === 'dece' ? true : activeCase.notifDECE,
                              })
                            }
                            className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                              selected
                                ? 'border-blue-600 bg-blue-50/70'
                                : 'border-slate-200 bg-white hover:bg-slate-50'
                            }`}
                          >
                            <div className="text-xs font-bold text-slate-900">{dec.label}</div>
                            <div className="text-[11px] text-slate-600 mt-1">{dec.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Consolidated Monthly Report */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-slate-700">
                        Informe Mensual Consolidado de Seguimiento RAT
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const draft = createConsolidatedDraft(
                            activeCase,
                            activeNames.studentName,
                            activeNames.courseName,
                            activeNames.subjectName,
                            activeNames.periodName
                          );
                          patchCase(activeCase, { consolidatedReport: draft });
                          showToast('Borrador de informe mensual generado automáticamente.');
                        }}
                        className="px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Generar Borrador Consolidado
                      </button>
                    </div>
                    <textarea
                      rows={6}
                      value={activeCase.consolidatedReport}
                      onChange={(e) =>
                        patchCase(activeCase, { consolidatedReport: e.target.value })
                      }
                      placeholder="Haz clic en 'Generar Borrador Consolidado' o redacta el resumen mensual de avances y acuerdos para el expediente..."
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-sans leading-relaxed"
                    />
                  </div>

                  {/* 3-Party Signature Block */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-slate-200">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Responsable DECE / Tutor
                      </label>
                      <input
                        type="text"
                        value={activeCase.deceResponsible}
                        onChange={(e) =>
                          patchCase(activeCase, { deceResponsible: e.target.value })
                        }
                        className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Director(a) de Área / Coordinador
                      </label>
                      <input
                        type="text"
                        value={activeCase.directorArea}
                        onChange={(e) => patchCase(activeCase, { directorArea: e.target.value })}
                        className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Autoridad / Vicerrectorado
                      </label>
                      <input
                        type="text"
                        value={activeCase.authorityName}
                        onChange={(e) => patchCase(activeCase, { authorityName: e.target.value })}
                        className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>

                  {/* Legal Digital Signature (Scannable QR + OCR Day/Time Stamp, Zero Signature Images) */}
                  <div className="border border-slate-200 rounded-xl bg-slate-50/70 p-4 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200">
                      <div>
                        <div className="flex items-center gap-2">
                          <QrCode className="w-4 h-4 text-blue-700" />
                          <h4 className="text-sm font-bold text-slate-900">
                            Firma Digital Legal con QR y Sello OCR (Sin Imagen de Firma Manuscrita)
                          </h4>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Valida el expediente con código QR escaneable, resumen legible por OCR, día de la semana, fecha y hora exacta antes de descargar el PDF en hoja membretada.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={signingInProgress}
                          onClick={handleSignActiveCase}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <FileCheck2 className="w-3.5 h-3.5" />
                          {signingInProgress
                            ? 'Generando sello...'
                            : activeCase.digitalSignature
                              ? 'Refrescar Firma Digital'
                              : 'Firmar Digitalmente Ahora'}
                        </button>
                        <button
                          type="button"
                          disabled={pdfGenerating}
                          onClick={handleDownloadOfficialPdf}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          {pdfGenerating
                            ? 'Generando Acta...'
                            : 'Descargar Acta Membretada (.pdf)'}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Firmante Responsable
                        </label>
                        <input
                          type="text"
                          value={signerName}
                          onChange={(e) => setSignerName(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Cédula de Identidad
                        </label>
                        <input
                          type="text"
                          value={signerCedula}
                          onChange={(e) => setSignerCedula(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Cargo / Rol Institucional
                        </label>
                        <input
                          type="text"
                          value={signerRole}
                          onChange={(e) => setSignerRole(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                        />
                      </div>
                    </div>

                    {activeCase.digitalSignature ? (
                      <div className="bg-white border border-slate-300 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                        <div className="shrink-0 p-2 bg-white border border-slate-200 rounded-lg text-center">
                          {qrPreviewDataUrl ? (
                            <img
                              src={qrPreviewDataUrl}
                              alt={`QR verificación ${activeCase.digitalSignature.verificationCode}`}
                              className="w-28 h-28 object-contain"
                            />
                          ) : (
                            <div className="w-28 h-28 flex items-center justify-center text-xs text-slate-400 font-mono">
                              QR...
                            </div>
                          )}
                          <div className="text-[10px] font-mono font-bold text-slate-600 mt-1">
                            QR ESCANEABLE
                          </div>
                        </div>

                        <div className="min-w-0 flex-1 font-mono text-[11px] leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
                          <div className="font-bold text-blue-800">
                            SELLO LEGAL ELECTRONICO VERIFICABLE · LECTURA OCR
                          </div>
                          <div>
                            FOLIO: <span className="font-bold">{activeCase.alertNumber}</span> | CODIGO SHA-256:{' '}
                            <span className="font-bold">{activeCase.digitalSignature.verificationCode}</span>
                          </div>
                          <div>
                            FIRMANTE: {activeCase.digitalSignature.signerName.toUpperCase()} | C.I.:{' '}
                            {activeCase.digitalSignature.signerCedula}
                          </div>
                          <div>
                            CARGO: {activeCase.digitalSignature.signerRole.toUpperCase()}
                          </div>
                          <div className="font-bold text-slate-900">
                            ACCION: {activeCase.digitalSignature.signedDayOfWeek.toUpperCase()} {activeCase.digitalSignature.signedDate} · HORA EXACTA: {activeCase.digitalSignature.signedTime}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            ISO-8601: {activeCase.digitalSignature.signedAtIso} · SIN IMAGEN DE FIRMA MANUSCRITA
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="p-3.5 rounded-lg border border-dashed border-slate-300 bg-white text-xs text-slate-600">
                        Este expediente aún no tiene sello electrónico aplicado. Haz clic en{' '}
                        <span className="font-semibold text-slate-900">Firmar Digitalmente Ahora</span>{' '}
                        para estampar el código QR escaneable y bloque OCR con día y hora exactos, o presiona directamente{' '}
                        <span className="font-semibold text-slate-900">Descargar Acta Membretada (.pdf)</span>{' '}
                        para sellarlo y descargarlo automáticamente.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
