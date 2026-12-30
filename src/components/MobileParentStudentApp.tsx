import React, { useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileCheck2,
  GraduationCap,
  Home,
  Send,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  ACTIVITY_TYPE_LABELS,
  ACTIVITY_TYPE_ORDER,
  ACTIVITY_TYPE_SHORT_LABELS,
  DAYS_OF_WEEK,
  computeStudentOverallAverage,
  computeStudentSubjectGrades,
  getCourseTimeBlocks,
  getImprovementStatusMeta,
} from '../utils/evaluation';
import { Activity, DayOfWeek, Student } from '../types/education';
import { Avatar } from './Avatar';
import { StudentSubmissionModal } from './StudentSubmissionModal';

type MobileTab = 'inicio' | 'tareas' | 'notas' | 'asistencia' | 'horario';
type FamilyRole = 'alumno' | 'padre';

interface MobileParentStudentAppProps {
  selectedStudentId: string;
  onSelectStudent: (studentId: string) => void;
  onBackToTeacherPortal: () => void;
  lockedStudent?: Student;
  onStudentLogout?: () => void;
}

export const MobileParentStudentApp: React.FC<MobileParentStudentAppProps> = ({
  selectedStudentId,
  onSelectStudent,
  onBackToTeacherPortal,
  lockedStudent,
  onStudentLogout,
}) => {
  const {
    state,
    lastSyncAt,
    submitStudentEvidence,
    submitParentJustification,
  } = useSchool();

  const isStudentAuthMode = Boolean(lockedStudent);
  const [activeTab, setActiveTab] = useState<MobileTab>('inicio');
  const [familyRole, setFamilyRole] = useState<FamilyRole>('alumno');
  const effectiveFamilyRole: FamilyRole = isStudentAuthMode ? 'alumno' : familyRole;
  const [taskFilter, setTaskFilter] = useState<'pendientes' | 'todas'>('todas');
  const [expandedSubjectId, setExpandedSubjectId] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>('Lunes');
  const [submissionActivity, setSubmissionActivity] = useState<Activity | null>(null);

  // Justification sheet state
  const [justifyingDate, setJustifyingDate] = useState<string | null>(null);
  const [justificationText, setJustificationText] = useState('');
  const [justSentMsg, setJustSentMsg] = useState<string | null>(null);

  const student = lockedStudent
    ? (state.students.find((s) => s.id === lockedStudent.id) ?? lockedStudent)
    : (state.students.find((s) => s.id === selectedStudentId) ?? state.students[0]);
  const course = state.courses.find((c) => c.id === student?.courseId);
  const courseSubjects = state.subjects.filter((s) => s.courseId === student?.courseId);

  const overall = student
    ? computeStudentOverallAverage(
        student.id,
        student.courseId,
        state.activePeriodId,
        state.subjects,
        state.activities,
        state.grades,
        state.evaluationModel
      )
    : { average: null, qualitative: null };

  const publishedActivities = state.activities
    .filter(
      (a) =>
        a.courseId === student?.courseId &&
        a.periodId === state.activePeriodId &&
        a.published
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const filteredTasks = publishedActivities.filter((act) => {
    if (taskFilter === 'todas') return true;
    const g = state.grades.find(
      (gr) => gr.studentId === student?.id && gr.activityId === act.id
    );
    return !g?.submittedByStudent && (g?.score === null || g?.score === undefined);
  });

  const studentAttendance = state.attendance
    .filter((r) => r.studentId === student?.id)
    .sort((a, b) => b.date.localeCompare(a.date));

  const attendanceCounts = {
    presente: studentAttendance.filter((a) => a.status === 'presente').length,
    atraso: studentAttendance.filter((a) => a.status === 'atraso').length,
    faltas: studentAttendance.filter(
      (a) => a.status === 'injustificada' || a.status === 'justificada'
    ).length,
  };

  const fortyEightHoursAgoMs = Date.now() - 48 * 60 * 60 * 1000;
  const studentEvents = state.realtimeEvents
    .filter((e) => {
      const matchesTarget =
        e.courseId === student?.courseId &&
        (e.targetStudentId === 'all' || e.targetStudentId === student?.id);
      if (!matchesTarget) return false;
      const ts = Date.parse(e.timestamp);
      return !Number.isNaN(ts) && ts >= fortyEightHoursAgoMs;
    })
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

  const daySlots = state.schedule
    .filter((sl) => sl.courseId === student?.courseId && sl.day === selectedDay)
    .sort((a, b) => a.blockIndex - b.blockIndex);

  const handleSendJustification = (e: React.FormEvent) => {
    e.preventDefault();
    if (!student || !justifyingDate || !justificationText.trim()) return;
    submitParentJustification(
      student.courseId,
      student.id,
      justifyingDate,
      justificationText.trim()
    );
    setJustifyingDate(null);
    setJustificationText('');
    setJustSentMsg('Justificación enviada en tiempo real a Inspección y Docentes.');
    setTimeout(() => setJustSentMsg(null), 4000);
  };

  const openSecondTabMobile = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('vista', 'movil');
    url.searchParams.set('alumno', student.id);
    // Open via anchor or location hint without window.open if blocked, fallback safely
    const anchor = document.createElement('a');
    anchor.href = url.toString();
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.click();
  };

  // Shared Mobile Viewport Inner UI (used both inside phone frame on desktop & full-bleed on mobile)
  const MobileAppContent = (
    <div className="flex flex-col h-full bg-slate-50 text-slate-900 relative">
      {/* Compact Mobile Top App Bar (<= 56px) */}
      <div className="h-14 px-4 bg-white/95 backdrop-blur-md border-b border-slate-200 flex items-center justify-between gap-3 shrink-0 sticky top-0 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar
            name={
              effectiveFamilyRole === 'padre' ? student.guardianName : student.fullName
            }
            src={
              effectiveFamilyRole === 'padre'
                ? '/src/assets/images/avatar_padre_familia_1797552629229.jpg'
                : student.avatarUrl
            }
            size="sm"
          />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 truncate">
              {effectiveFamilyRole === 'padre' ? student.guardianName : student.fullName}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {effectiveFamilyRole === 'padre'
                ? `Representante · ${student.fullName.split(' ')[0]}`
                : course?.name}
            </div>
          </div>
        </div>

        {!isStudentAuthMode && (
          <button
            type="button"
            onClick={() =>
              setFamilyRole((r) => (r === 'alumno' ? 'padre' : 'alumno'))
            }
            className="min-h-[36px] px-2.5 py-1 text-[11px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg whitespace-nowrap shrink-0"
          >
            {effectiveFamilyRole === 'alumno' ? 'Modo Alumno' : 'Modo Padre'}
          </button>
        )}
      </div>

      {/* Scrollable Body Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4 pb-24 space-y-4">
        {justSentMsg && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-medium text-emerald-900">
            {justSentMsg}
          </div>
        )}

        {activeTab === 'inicio' && (
          <div className="space-y-4">
            {/* Academic Standing Summary */}
            <div className="bg-slate-900 text-white rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>
                  {
                    state.periods.find((p) => p.id === state.activePeriodId)
                      ?.shortName
                  }{' '}
                  · {course?.name}
                </span>
                <span className="font-mono tabular-nums">
                  Sync{' '}
                  {new Date(lastSyncAt).toLocaleTimeString('es-EC', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>

              <div className="flex items-end justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-300">Promedio General</div>
                  <div className="text-3xl font-semibold tabular-nums mt-0.5">
                    {overall.average !== null ? overall.average.toFixed(2) : '—'}
                    <span className="text-sm font-normal text-slate-400">
                      {' '}
                      / 10.00
                    </span>
                  </div>
                </div>
                {overall.qualitative && overall.average !== null && (
                  <div className="text-right">
                    <div className="text-xs font-semibold text-blue-300">
                      {overall.qualitative.code}
                    </div>
                    <div className="text-[11px] text-slate-300">
                      {overall.qualitative.statusText}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-center">
                <div>
                  <div className="text-base font-semibold tabular-nums">
                    {publishedActivities.length}
                  </div>
                  <div className="text-[11px] text-slate-400">Actividades</div>
                </div>
                <div>
                  <div className="text-base font-semibold tabular-nums">
                    {attendanceCounts.presente}
                  </div>
                  <div className="text-[11px] text-slate-400">Presentes</div>
                </div>
                <div>
                  <div className="text-base font-semibold tabular-nums">
                    {attendanceCounts.faltas}
                  </div>
                  <div className="text-[11px] text-slate-400">Faltas</div>
                </div>
              </div>
            </div>

            {/* Quick Thumb Action Tiles */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('tareas')}
                className="min-h-[68px] p-3.5 bg-white border border-slate-200 rounded-2xl text-left hover:bg-slate-50 active:scale-[0.99] transition-all"
              >
                <BookOpen className="w-5 h-5 text-blue-700 mb-1.5" />
                <div className="text-sm font-semibold text-slate-900">
                  Tareas y Exámenes
                </div>
                <div className="text-xs text-slate-500">
                  Revisar entregas y fechas
                </div>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('notas')}
                className="min-h-[68px] p-3.5 bg-white border border-slate-200 rounded-2xl text-left hover:bg-slate-50 active:scale-[0.99] transition-all"
              >
                <GraduationCap className="w-5 h-5 text-blue-700 mb-1.5" />
                <div className="text-sm font-semibold text-slate-900">
                  Libreta de Notas
                </div>
                <div className="text-xs text-slate-500">
                  Detalle por ley vigente
                </div>
              </button>
            </div>

            {/* Live Feed */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Avisos en Tiempo Real
                </h3>
                <Bell className="w-4 h-4 text-slate-400" />
              </div>

              <div className="divide-y divide-slate-100">
                {studentEvents.length === 0 ? (
                  <p className="py-4 text-xs text-slate-500 text-center">
                    Sin novedades recientes para este estudiante.
                  </p>
                ) : (
                  studentEvents.slice(0, 6).map((evt) => {
                    const isAlert = evt.category === 'alerta';
                    return (
                      <div
                        key={evt.id}
                        className={`py-2.5 space-y-0.5 ${
                          isAlert
                            ? 'bg-red-50/70 border border-red-200 px-3 rounded-lg my-1'
                            : ''
                        }`}
                      >
                        {isAlert && (
                          <div className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-red-700">
                            <ShieldAlert className="w-3 h-3 shrink-0" />
                            <span>Alerta Temprana RAT</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">
                            {evt.title}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
                            {new Date(evt.timestamp).toLocaleTimeString('es-EC', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">{evt.detail}</p>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'tareas' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Tareas y Evaluaciones
              </h2>
              <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                <button
                  type="button"
                  onClick={() => setTaskFilter('todas')}
                  className={`min-h-[32px] px-2.5 text-xs font-medium rounded-md ${
                    taskFilter === 'todas'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  Todas
                </button>
                <button
                  type="button"
                  onClick={() => setTaskFilter('pendientes')}
                  className={`min-h-[32px] px-2.5 text-xs font-medium rounded-md ${
                    taskFilter === 'pendientes'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  Pendientes
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {filteredTasks.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center text-xs text-slate-500">
                  No tienes tareas pendientes en este filtro.
                </div>
              ) : (
                filteredTasks.map((act) => {
                  const subj = state.subjects.find((s) => s.id === act.subjectId);
                  const grade = state.grades.find(
                    (g) => g.studentId === student.id && g.activityId === act.id
                  );
                  const isScored =
                    grade?.score !== null && grade?.score !== undefined;

                  return (
                    <div
                      key={act.id}
                      className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span>
                          {subj?.name} · {ACTIVITY_TYPE_LABELS[act.type]}
                        </span>
                        <span className="font-mono tabular-nums">
                          Entrega {act.dueDate}
                        </span>
                      </div>

                      <div className="text-sm font-semibold text-slate-900">
                        {act.title}
                      </div>
                      <p className="text-xs text-slate-600">{act.description}</p>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
                        {isScored ? (
                          <span className="text-xs font-mono font-semibold text-blue-700 tabular-nums">
                            Calificado: {grade.score!.toFixed(2)} / {act.maxScore}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">
                            {grade?.submittedByStudent
                              ? 'Entregada · Por calificar'
                              : 'Sin calificación aún'}
                          </span>
                        )}

                        {effectiveFamilyRole === 'alumno' && !isScored ? (
                          <button
                            type="button"
                            onClick={() => setSubmissionActivity(act)}
                            className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                              grade?.submittedByStudent
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                : 'bg-blue-700 text-white border-blue-700 hover:bg-blue-800'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              {grade?.submittedByStudent
                                ? 'Entregada ✓ (Ver evidencia)'
                                : 'Marcar Entregada'}
                            </span>
                          </button>
                        ) : grade?.submissionEvidenceTxt ? (
                          <button
                            type="button"
                            onClick={() => setSubmissionActivity(act)}
                            className="min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-xl border bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Entregada ✓ (Ver evidencia)</span>
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {activeTab === 'notas' && (
          <div className="space-y-3">
            <div className="space-y-0.5">
              <h2 className="text-base font-semibold text-slate-900">
                Boletín de Notas en Tiempo Real
              </h2>
              <p className="text-xs text-slate-500">
                {state.evaluationModel.lawReferenceName}
              </p>
            </div>

            <div className="space-y-2.5">
              {courseSubjects.map((sub) => {
                const comp = computeStudentSubjectGrades(
                  student.id,
                  sub.id,
                  state.activePeriodId,
                  state.activities,
                  state.grades,
                  state.evaluationModel
                );
                const isExpanded = expandedSubjectId === sub.id;
                const subjActs = publishedActivities.filter(
                  (a) => a.subjectId === sub.id
                );

                return (
                  <div
                    key={sub.id}
                    className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSubjectId(isExpanded ? null : sub.id)
                      }
                      className="w-full min-h-[64px] p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {sub.name}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {sub.teacherName} · {comp.gradedCount} notas
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="text-right tabular-nums">
                          <div className="text-base font-mono font-semibold text-slate-900">
                            {comp.finalScore !== null
                              ? comp.finalScore.toFixed(2)
                              : '—'}
                          </div>
                          <div
                            className={`text-[11px] font-semibold ${
                              comp.finalScore === null
                                ? 'text-slate-400'
                                : comp.qualitative.tone === 'emerald'
                                  ? 'text-emerald-700'
                                  : comp.qualitative.tone === 'blue'
                                    ? 'text-blue-700'
                                    : comp.qualitative.tone === 'amber'
                                      ? 'text-amber-700'
                                      : 'text-red-700'
                            }`}
                          >
                            {comp.finalScore !== null
                              ? comp.qualitative.code
                              : 'Pendiente'}
                          </div>
                        </div>
                        <ChevronRight
                          className={`w-4 h-4 text-slate-400 transition-transform ${
                            isExpanded ? 'rotate-90' : ''
                          }`}
                        />
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-2.5 bg-slate-50/50">
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="p-2 bg-white border border-slate-200 rounded-xl">
                            <div className="text-slate-500">
                              Formativo (
                              {state.evaluationModel.weights.tarea +
                                state.evaluationModel.weights.leccion +
                                state.evaluationModel.weights.taller +
                                state.evaluationModel.weights.proyecto}
                              %)
                            </div>
                            <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                              {comp.formativeWeighted?.toFixed(2) ?? '—'}
                            </div>
                          </div>
                          <div className="p-2 bg-white border border-slate-200 rounded-xl">
                            <div className="text-slate-500">
                              Sumativo (
                              {state.evaluationModel.weights.interdisciplinar +
                                state.evaluationModel.weights.examen}
                              %)
                            </div>
                            <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                              {comp.summativeWeighted?.toFixed(2) ?? '—'}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                          {ACTIVITY_TYPE_ORDER.filter((t) => t !== 'examen').map((itemType) => (
                            <div
                              key={itemType}
                              className="px-2.5 py-1.5 bg-white border border-slate-200/80 rounded-lg flex items-center justify-between gap-2"
                            >
                              <span className="text-slate-600 truncate">
                                {ACTIVITY_TYPE_SHORT_LABELS[itemType]} ({state.evaluationModel.weights[itemType]}%)
                              </span>
                              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                                {comp.componentAverages[itemType]?.toFixed(2) ?? '—'}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="divide-y divide-slate-200/70">
                          {subjActs.map((act) => {
                            const g = state.grades.find(
                              (gr) =>
                                gr.studentId === student.id &&
                                gr.activityId === act.id
                            );
                            const impMeta = g?.improvement
                              ? getImprovementStatusMeta(g.improvement.status)
                              : null;
                            return (
                              <div
                                key={act.id}
                                className="py-2 flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="font-medium text-slate-800 truncate">
                                    {act.title}
                                  </div>
                                  <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5">
                                    <span>{ACTIVITY_TYPE_LABELS[act.type]}</span>
                                    {g?.improvement && impMeta && (
                                      <span
                                        className={`px-1.5 py-0.5 rounded border text-[10px] font-medium ${impMeta.className}`}
                                      >
                                        Orig. {g.improvement.originalScore.toFixed(2)} ·{' '}
                                        {impMeta.label}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                                  {g?.score !== null && g?.score !== undefined
                                    ? g.score.toFixed(2)
                                    : '—'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'asistencia' && (
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-slate-900">
              Asistencia en Tiempo Real
            </h2>

            {/* Summary counts */}
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-white border border-slate-200 rounded-2xl p-3 text-center">
                <div className="text-xl font-semibold text-emerald-700 tabular-nums">
                  {attendanceCounts.presente}
                </div>
                <div className="text-[11px] text-slate-500">Presentes</div>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-3 text-center">
                <div className="text-xl font-semibold text-amber-700 tabular-nums">
                  {attendanceCounts.atraso}
                </div>
                <div className="text-[11px] text-slate-500">Atrasos</div>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-3 text-center">
                <div className="text-xl font-semibold text-red-700 tabular-nums">
                  {attendanceCounts.faltas}
                </div>
                <div className="text-[11px] text-slate-500">Faltas</div>
              </div>
            </div>

            {justifyingDate && (
              <form
                onSubmit={handleSendJustification}
                className="bg-white border border-blue-200 rounded-2xl p-4 space-y-3"
              >
                <div className="text-xs font-semibold text-slate-900">
                  Enviar justificación del día{' '}
                  <span className="font-mono tabular-nums">{justifyingDate}</span>
                </div>
                <textarea
                  rows={2}
                  required
                  value={justificationText}
                  onChange={(e) => setJustificationText(e.target.value)}
                  placeholder="Describe el motivo médico o calamidad doméstica..."
                  className="w-full p-2.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="min-h-[40px] px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-xl inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Enviar a Inspección</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setJustifyingDate(null)}
                    className="min-h-[40px] px-3 py-2 text-xs text-slate-600"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            )}

            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
              {studentAttendance.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No hay registros de asistencia todavía.
                </div>
              ) : (
                studentAttendance.map((rec) => {
                  const statusLabel =
                    rec.status === 'presente'
                      ? 'Presente'
                      : rec.status === 'atraso'
                        ? 'Atraso'
                        : rec.status === 'justificada'
                          ? 'Falta Justificada'
                          : 'Falta Injustificada';
                  const statusColor =
                    rec.status === 'presente'
                      ? 'text-emerald-700'
                      : rec.status === 'atraso'
                        ? 'text-amber-700'
                        : rec.status === 'justificada'
                          ? 'text-blue-700'
                          : 'text-red-700';

                  return (
                    <div key={rec.id} className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-medium text-slate-800 tabular-nums">
                          {rec.date}
                        </span>
                        <span className={`text-xs font-semibold ${statusColor}`}>
                          {statusLabel}
                        </span>
                      </div>
                      {rec.note && (
                        <p className="text-xs text-slate-500">{rec.note}</p>
                      )}
                      {rec.justificationRequest && (
                        <p className="text-xs text-blue-700">
                          Justificación ({rec.justificationStatus}): &ldquo;
                          {rec.justificationRequest}&rdquo;
                        </p>
                      )}
                      {effectiveFamilyRole === 'padre' &&
                        (rec.status === 'injustificada' || rec.status === 'atraso') &&
                        !rec.justificationRequest && (
                          <button
                            type="button"
                            onClick={() => setJustifyingDate(rec.date)}
                            className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 rounded-xl hover:bg-blue-100"
                          >
                            Justificar en línea
                          </button>
                        )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {activeTab === 'horario' && (
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-slate-900">
              Horario de Clases · {course?.name}
            </h2>

            {/* Horizontal Day Selector */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {DAYS_OF_WEEK.map((day) => {
                const active = selectedDay === day;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDay(day)}
                    className={`min-h-[40px] px-3.5 py-2 text-xs font-medium rounded-full whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
              {getCourseTimeBlocks(course?.stage ?? 'egb_inicial_media').map((block) => {
                if (block.kind === 'recreo') {
                  return (
                    <div
                      key={`recreo-${block.index}`}
                      className="px-3.5 py-2.5 bg-slate-50 flex items-center justify-between gap-3"
                    >
                      <div className="w-24 shrink-0 text-xs font-mono font-medium text-slate-500 tabular-nums">
                        {block.start}–{block.end}
                      </div>
                      <div className="flex-1 text-xs font-semibold text-slate-600">
                        {block.label} (40 min)
                      </div>
                    </div>
                  );
                }

                const slot = daySlots.find((s) => s.blockIndex === block.index);
                const subj = slot
                  ? courseSubjects.find((sub) => sub.id === slot.subjectId)
                  : null;
                return (
                  <div
                    key={block.index}
                    className="p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="w-24 shrink-0">
                      <div className="text-xs font-mono font-semibold text-slate-900 tabular-nums">
                        {block.start}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                        {block.end}
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      {subj ? (
                        <>
                          <div className="text-sm font-semibold text-slate-900 truncate">
                            {subj.name}
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            {subj.teacherName} · {slot?.room}
                          </div>
                        </>
                      ) : (
                        <div className="text-xs text-slate-400">Hora libre</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-500 text-center font-mono tabular-nums">
              {course?.stage === 'egb_superior_bgu'
                ? 'Colegio · Clases de 40 min · Fin de jornada 14:00'
                : 'Escuela · Clases de 40 min · Fin de jornada 13:20'}
            </p>
          </div>
        )}
      </div>

      {/* Fixed Bottom Tab Bar (Thumb Zone) */}
      <nav
        aria-label="Navegación móvil"
        className="h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 items-center px-1 shrink-0 sticky bottom-0 z-30"
      >
        {(
          [
            ['inicio', 'Inicio', Home],
            ['tareas', 'Tareas', FileCheck2],
            ['notas', 'Notas', GraduationCap],
            ['asistencia', 'Asistencia', UserCheck],
            ['horario', 'Horario', Calendar],
          ] as [MobileTab, string, React.ElementType][]
        ).map(([tabKey, label, Icon]) => {
          const active = activeTab === tabKey;
          return (
            <button
              key={tabKey}
              type="button"
              onClick={() => setActiveTab(tabKey)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-lg transition-colors ${
                active ? 'text-blue-700' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium tracking-tight">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );

  if (!student) return null;

  const pendingTasksCount = publishedActivities.filter((act) => {
    const g = state.grades.find(
      (gr) => gr.studentId === student.id && gr.activityId === act.id
    );
    return !g?.submittedByStudent && (g?.score === null || g?.score === undefined);
  }).length;

  return (
    <div className="space-y-6">
      {/* Mobile Native Fullscreen Mode on < lg */}
      <div className="lg:hidden -mx-4 -my-6 min-h-[calc(100vh-3.5rem)] flex flex-col">
        {!isStudentAuthMode && (
          <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2">
            <select
              value={student.id}
              onChange={(e) => onSelectStudent(e.target.value)}
              className="text-xs font-medium bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 max-w-[200px]"
            >
              {state.students.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.fullName}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onBackToTeacherPortal}
              className="text-xs font-medium text-blue-700 whitespace-nowrap"
            >
              Portal Docente
            </button>
          </div>
        )}
        <div className="flex-1 flex flex-col">{MobileAppContent}</div>
      </div>

      {/* Desktop View (>= lg): Real Full-Width Student Portal when authenticated as Student, OR 390px Phone Simulator for Staff */}
      {isStudentAuthMode ? (
        <div className="hidden lg:grid lg:grid-cols-12 gap-6 items-start">
          {/* Left 3 cols: Student Profile, Course Info & Navigation */}
          <aside className="lg:col-span-3 space-y-4 sticky top-24">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-3">
                <Avatar name={student.fullName} src={student.avatarUrl} size="md" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {student.fullName}
                  </div>
                  <div className="text-xs font-mono text-slate-500 tabular-nums">
                    {student.cedula ? `C.I. ${student.cedula}` : student.code}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Curso</span>
                  <span className="font-semibold text-blue-700">
                    {course?.name ?? 'Asignado'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Tutor</span>
                  <span className="font-medium text-slate-800 truncate">
                    {course?.tutorName ?? '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Periodo</span>
                  <span className="font-medium text-slate-800">
                    {state.periods.find((p) => p.id === state.activePeriodId)?.shortName ??
                      'Actual'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-slate-500">Promedio</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {overall.average !== null ? `${overall.average.toFixed(2)} / 10` : '—'}
                  </span>
                </div>
              </div>

              <nav aria-label="Menú estudiantil" className="pt-3 border-t border-slate-100 space-y-1">
                {(
                  [
                    ['inicio', 'Inicio y Avisos', Home],
                    ['tareas', 'Tareas y Evidencias', FileCheck2],
                    ['notas', 'Notas (LOEI)', GraduationCap],
                    ['asistencia', 'Asistencia', UserCheck],
                    ['horario', 'Horario del Curso', Calendar],
                  ] as [MobileTab, string, React.ElementType][]
                ).map(([tabKey, label, Icon]) => {
                  const active = activeTab === tabKey;
                  return (
                    <button
                      key={tabKey}
                      type="button"
                      onClick={() => setActiveTab(tabKey)}
                      className={`w-full px-3 py-2.5 rounded-xl text-xs font-medium flex items-center justify-between gap-2 transition-colors ${
                        active
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{label}</span>
                      </span>
                      {tabKey === 'tareas' && pendingTasksCount > 0 && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono tabular-nums ${
                            active
                              ? 'bg-white/20 text-white'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {pendingTasksCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              {onStudentLogout && (
                <button
                  type="button"
                  onClick={onStudentLogout}
                  className="w-full py-2 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors"
                >
                  Cerrar sesión
                </button>
              )}
            </div>
          </aside>

          {/* Right 9 cols: Course-scoped Workspace */}
          <div className="lg:col-span-9 space-y-6">
            {justSentMsg && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-medium text-emerald-900">
                {justSentMsg}
              </div>
            )}

            {activeTab === 'inicio' && (
              <div className="space-y-6">
                <div className="bg-slate-900 text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-6">
                  <div className="space-y-1">
                    <div className="text-xs text-slate-300">
                      {course?.name} · {state.evaluationModel.lawReferenceName}
                    </div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                      Bienvenido/a, {student.fullName.split(' ')[0]}
                    </h1>
                    <p className="text-xs text-slate-300">
                      Visualiza tus tareas, sube evidencias y consulta tus calificaciones de este curso.
                    </p>
                  </div>
                  <div className="flex items-center gap-6 tabular-nums">
                    <div>
                      <div className="text-xs text-slate-400">Promedio</div>
                      <div className="text-3xl font-semibold">
                        {overall.average !== null ? overall.average.toFixed(2) : '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">Pendientes</div>
                      <div className="text-3xl font-semibold text-amber-300">
                        {pendingTasksCount}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">Asistencias</div>
                      <div className="text-3xl font-semibold text-emerald-300">
                        {attendanceCounts.presente}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                  <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-slate-900">
                        Actividades Recientes de {course?.name}
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('tareas')}
                        className="text-xs font-medium text-blue-700 hover:underline"
                      >
                        Ver todas ({publishedActivities.length})
                      </button>
                    </div>
                    {publishedActivities.length === 0 ? (
                      <p className="text-xs text-slate-500 py-6 text-center">
                        Aún no hay actividades publicadas en tu curso.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {publishedActivities.slice(0, 5).map((act) => {
                          const subj = state.subjects.find((s) => s.id === act.subjectId);
                          const g = state.grades.find(
                            (gr) => gr.studentId === student.id && gr.activityId === act.id
                          );
                          const isScored = g?.score !== null && g?.score !== undefined;
                          return (
                            <div
                              key={act.id}
                              className="py-3 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-slate-900 truncate">
                                  {act.title}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {subj?.name} · Entrega {act.dueDate}
                                </div>
                              </div>
                              {isScored ? (
                                <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums shrink-0">
                                  {g.score!.toFixed(2)} / {act.maxScore}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setSubmissionActivity(act)}
                                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border shrink-0 ${
                                    g?.submittedByStudent
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                      : 'bg-blue-700 text-white border-blue-700 hover:bg-blue-800'
                                  }`}
                                >
                                  {g?.submittedByStudent ? 'Entregada ✓' : 'Entregar'}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-slate-900">
                        Notificaciones Recientes (48 h)
                      </h2>
                      <Bell className="w-4 h-4 text-slate-400" />
                    </div>
                    {studentEvents.length === 0 ? (
                      <p className="text-xs text-slate-500 py-6 text-center">
                        Sin avisos recientes en las últimas 48 horas.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {studentEvents.slice(0, 6).map((evt) => (
                          <div key={evt.id} className="py-2.5 space-y-0.5">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-slate-900">{evt.title}</span>
                              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                                {new Date(evt.timestamp).toLocaleTimeString('es-EC', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600">{evt.detail}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              </div>
            )}

            {activeTab === 'tareas' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <h2 className="text-xl font-semibold text-slate-900">
                      Tareas, Lecciones y Actividades · {course?.name}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Sube fotos comprimidas, redacta tu respuesta o adjunta un enlace externo cifrado.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setTaskFilter('todas')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                        taskFilter === 'todas'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      Todas ({publishedActivities.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setTaskFilter('pendientes')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                        taskFilter === 'pendientes'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      Pendientes ({pendingTasksCount})
                    </button>
                  </div>
                </div>

                {filteredTasks.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
                    No tienes actividades pendientes en esta vista.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredTasks.map((act) => {
                      const subj = state.subjects.find((s) => s.id === act.subjectId);
                      const grade = state.grades.find(
                        (g) => g.studentId === student.id && g.activityId === act.id
                      );
                      const isScored =
                        grade?.score !== null && grade?.score !== undefined;

                      return (
                        <div
                          key={act.id}
                          className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                              <span className="font-medium text-slate-700">
                                {subj?.name} · {ACTIVITY_TYPE_LABELS[act.type]}
                              </span>
                              <span className="font-mono tabular-nums">
                                Entrega {act.dueDate}
                              </span>
                            </div>
                            <h3 className="text-base font-semibold text-slate-900">
                              {act.title}
                            </h3>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              {act.description}
                            </p>
                          </div>

                          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                            {isScored ? (
                              <span className="text-xs font-mono font-semibold text-blue-700 tabular-nums">
                                Calificado: {grade.score!.toFixed(2)} / {act.maxScore}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-500">
                                {grade?.submittedByStudent
                                  ? 'Entregada · Por calificar'
                                  : 'Sin entregar'}
                              </span>
                            )}

                            {!isScored ? (
                              <button
                                type="button"
                                onClick={() => setSubmissionActivity(act)}
                                className={`px-3.5 py-2 text-xs font-medium rounded-xl border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                                  grade?.submittedByStudent
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                    : 'bg-blue-700 text-white border-blue-700 hover:bg-blue-800'
                                }`}
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>
                                  {grade?.submittedByStudent
                                    ? 'Entregada ✓ (Ver evidencia)'
                                    : 'Subir Evidencia / Entregar'}
                                </span>
                              </button>
                            ) : grade?.submissionEvidenceTxt ? (
                              <button
                                type="button"
                                onClick={() => setSubmissionActivity(act)}
                                className="px-3.5 py-2 text-xs font-medium rounded-xl border bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 inline-flex items-center gap-1.5 whitespace-nowrap"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>Ver evidencia</span>
                              </button>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'notas' && (
              <div className="space-y-4">
                <div className="border-b border-slate-200 pb-4">
                  <h2 className="text-xl font-semibold text-slate-900">
                    Boletín de Calificaciones · {course?.name}
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {state.evaluationModel.lawReferenceName}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {courseSubjects.map((sub) => {
                    const comp = computeStudentSubjectGrades(
                      student.id,
                      sub.id,
                      state.activePeriodId,
                      state.activities,
                      state.grades,
                      state.evaluationModel
                    );
                    const isExpanded = expandedSubjectId === sub.id;
                    const subjActs = publishedActivities.filter(
                      (a) => a.subjectId === sub.id
                    );

                    return (
                      <div
                        key={sub.id}
                        className="bg-white border border-slate-200 rounded-2xl overflow-hidden self-start"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSubjectId(isExpanded ? null : sub.id)
                          }
                          className="w-full p-5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 truncate">
                              {sub.name}
                            </div>
                            <div className="text-xs text-slate-500 truncate">
                              {sub.teacherName} · {comp.gradedCount} calificaciones
                            </div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <div className="text-right tabular-nums">
                              <div className="text-lg font-mono font-semibold text-slate-900">
                                {comp.finalScore !== null
                                  ? comp.finalScore.toFixed(2)
                                  : '—'}
                              </div>
                              <div className="text-[11px] font-semibold text-blue-700">
                                {comp.finalScore !== null
                                  ? comp.qualitative.code
                                  : 'Pendiente'}
                              </div>
                            </div>
                            <ChevronRight
                              className={`w-4 h-4 text-slate-400 transition-transform ${
                                isExpanded ? 'rotate-90' : ''
                              }`}
                            />
                          </div>
                        </button>

                        {isExpanded && (
                          <div className="px-5 pb-5 pt-3 border-t border-slate-100 space-y-3 bg-slate-50/50">
                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <div className="p-2.5 bg-white border border-slate-200 rounded-xl">
                                <div className="text-slate-500">Formativo</div>
                                <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                                  {comp.formativeWeighted?.toFixed(2) ?? '—'}
                                </div>
                              </div>
                              <div className="p-2.5 bg-white border border-slate-200 rounded-xl">
                                <div className="text-slate-500">Sumativo</div>
                                <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                                  {comp.summativeWeighted?.toFixed(2) ?? '—'}
                                </div>
                              </div>
                            </div>

                            <div className="divide-y divide-slate-200/70">
                              {subjActs.map((act) => {
                                const g = state.grades.find(
                                  (gr) =>
                                    gr.studentId === student.id &&
                                    gr.activityId === act.id
                                );
                                return (
                                  <div
                                    key={act.id}
                                    className="py-2 flex items-center justify-between gap-2 text-xs"
                                  >
                                    <div className="min-w-0">
                                      <div className="font-medium text-slate-800 truncate">
                                        {act.title}
                                      </div>
                                      <div className="text-[11px] text-slate-500">
                                        {ACTIVITY_TYPE_LABELS[act.type]}
                                      </div>
                                    </div>
                                    <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                                      {g?.score !== null && g?.score !== undefined
                                        ? g.score.toFixed(2)
                                        : '—'}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === 'asistencia' && (
              <div className="space-y-4">
                <div className="border-b border-slate-200 pb-4">
                  <h2 className="text-xl font-semibold text-slate-900">
                    Registro de Asistencia · {student.fullName}
                  </h2>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-white border border-slate-200 rounded-2xl p-4">
                    <div className="text-xs text-slate-500">Presentes</div>
                    <div className="text-2xl font-semibold text-emerald-700 tabular-nums mt-1">
                      {attendanceCounts.presente}
                    </div>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl p-4">
                    <div className="text-xs text-slate-500">Atrasos</div>
                    <div className="text-2xl font-semibold text-amber-700 tabular-nums mt-1">
                      {attendanceCounts.atraso}
                    </div>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl p-4">
                    <div className="text-xs text-slate-500">Faltas</div>
                    <div className="text-2xl font-semibold text-red-700 tabular-nums mt-1">
                      {attendanceCounts.faltas}
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
                  {studentAttendance.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      No hay registros de asistencia todavía.
                    </div>
                  ) : (
                    studentAttendance.map((rec) => (
                      <div
                        key={rec.id}
                        className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs"
                      >
                        <div>
                          <span className="font-mono font-medium text-slate-900 tabular-nums">
                            {rec.date}
                          </span>
                          {rec.note && (
                            <span className="text-slate-500 ml-3">{rec.note}</span>
                          )}
                        </div>
                        <span
                          className={`font-semibold ${
                            rec.status === 'presente'
                              ? 'text-emerald-700'
                              : rec.status === 'atraso'
                                ? 'text-amber-700'
                                : rec.status === 'justificada'
                                  ? 'text-blue-700'
                                  : 'text-red-700'
                          }`}
                        >
                          {rec.status === 'presente'
                            ? 'Presente'
                            : rec.status === 'atraso'
                              ? 'Atraso'
                              : rec.status === 'justificada'
                                ? 'Falta Justificada'
                                : 'Falta Injustificada'}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeTab === 'horario' && (
              <div className="space-y-4">
                <div className="border-b border-slate-200 pb-4">
                  <h2 className="text-xl font-semibold text-slate-900">
                    Horario Semanal · {course?.name}
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {course?.stage === 'egb_superior_bgu'
                      ? 'Colegio · Clases de 40 min · Fin de jornada 14:00'
                      : 'Escuela · Clases de 40 min · Fin de jornada 13:20'}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-900 text-white text-xs">
                        <th className="py-3 px-4 font-semibold w-28">Hora</th>
                        {DAYS_OF_WEEK.map((d) => (
                          <th key={d} className="py-3 px-3 font-semibold">
                            {d}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {getCourseTimeBlocks(course?.stage ?? 'egb_inicial_media').map((block) => {
                        if (block.kind === 'recreo') {
                          return (
                            <tr key={`desk-recreo-${block.index}`} className="bg-slate-50">
                              <td className="py-2.5 px-4 font-mono text-slate-500 tabular-nums">
                                {block.start} – {block.end}
                              </td>
                              <td
                                colSpan={5}
                                className="py-2.5 px-3 text-center font-semibold text-slate-600"
                              >
                                {block.label} (40 min)
                              </td>
                            </tr>
                          );
                        }
                        return (
                          <tr key={`desk-blk-${block.index}`}>
                            <td className="py-3 px-4 font-mono font-semibold text-slate-700 tabular-nums">
                              {block.start} – {block.end}
                            </td>
                            {DAYS_OF_WEEK.map((day) => {
                              const slot = state.schedule.find(
                                (sl) =>
                                  sl.courseId === student.courseId &&
                                  sl.day === day &&
                                  sl.blockIndex === block.index
                              );
                              const subj = slot
                                ? courseSubjects.find((sub) => sub.id === slot.subjectId)
                                : null;
                              return (
                                <td key={`${day}-${block.index}`} className="py-2.5 px-3 align-top">
                                  {subj ? (
                                    <div className="p-2 rounded-lg bg-blue-50/70 border border-blue-100">
                                      <div className="font-semibold text-slate-900">
                                        {subj.name}
                                      </div>
                                      <div className="text-[11px] text-slate-600 truncate">
                                        {subj.teacherName}
                                      </div>
                                    </div>
                                  ) : (
                                    <span className="text-slate-300">—</span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="hidden lg:grid lg:grid-cols-12 gap-8 items-start">
          {/* Left 5 cols: Interactive Smartphone Viewport */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div className="w-[390px] h-[740px] bg-slate-900 rounded-[40px] p-3 shadow-xl border border-slate-800 flex flex-col">
              <div className="flex-1 bg-slate-50 rounded-[30px] overflow-hidden flex flex-col">
                {MobileAppContent}
              </div>
            </div>
          </div>

          {/* Right 7 cols: Real-Time Control & Family Sync Inspector */}
          <div className="lg:col-span-7 space-y-6">
          <div className="border-b border-slate-200 pb-5 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Sincronización Bidireccional en Tiempo Real
              </p>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 mt-0.5">
                Aplicación Móvil para Padres y Alumnos
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Todo lo que el docente califica, publica o registra en asistencia se refleja al
                instante en el teléfono de la familia.
              </p>
            </div>
            <button
              type="button"
              onClick={openSecondTabMobile}
              className="px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Abrir en Pestaña Independiente
            </button>
          </div>

          {/* Student & Role Switcher */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Estudiante / Cuenta Familiar Activa
                </label>
                <select
                  value={student.id}
                  onChange={(e) => onSelectStudent(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {state.students.map((st) => {
                    const crs = state.courses.find((c) => c.id === st.courseId);
                    return (
                      <option key={st.id} value={st.id}>
                        {st.fullName} ({crs?.name})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Perfil Visualizado en el Teléfono
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setFamilyRole('alumno')}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                      familyRole === 'alumno'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Estudiante
                  </button>
                  <button
                    type="button"
                    onClick={() => setFamilyRole('padre')}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                      familyRole === 'padre'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Padre / Representante
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-4 text-xs">
              <div>
                <div className="text-slate-500">Representante</div>
                <div className="font-medium text-slate-900 mt-0.5">
                  {student.guardianName} ({student.guardianRelation})
                </div>
              </div>
              <div>
                <div className="text-slate-500">Contacto</div>
                <div className="font-mono text-slate-900 mt-0.5 tabular-nums">
                  {student.guardianPhone}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Última Sincronización</div>
                <div className="font-mono text-emerald-700 mt-0.5 tabular-nums flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {new Date(lastSyncAt).toLocaleTimeString('es-EC', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* How real-time sync works + Interactive actions guide */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Capacidades Activas en Tiempo Real
            </h2>
            <div className="divide-y divide-slate-100 text-xs text-slate-600">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span>
                  <strong className="font-medium text-slate-900">
                    Consulta de Tareas y Entregas:
                  </strong>{' '}
                  El alumno puede marcar tareas como entregadas desde el móvil y el docente
                  lo ve al instante en su lista de calificación.
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('tareas')}
                  className="text-blue-700 font-medium whitespace-nowrap hover:underline"
                >
                  Ir a Tareas
                </button>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span>
                  <strong className="font-medium text-slate-900">
                    Notas bajo Ley Educativa Vigente:
                  </strong>{' '}
                  Cálculo transparente de {state.evaluationModel.lawReferenceName} con
                  escala DAR/AAR/PAR/NAR.
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('notas')}
                  className="text-blue-700 font-medium whitespace-nowrap hover:underline"
                >
                  Ir a Notas
                </button>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span>
                  <strong className="font-medium text-slate-900">
                    Justificación de Asistencia en Línea:
                  </strong>{' '}
                  En Modo Padre, las faltas o atrasos permiten enviar una justificación
                  directa a Inspección.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setFamilyRole('padre');
                    setActiveTab('asistencia');
                  }}
                  className="text-blue-700 font-medium whitespace-nowrap hover:underline"
                >
                  Ir a Asistencia
                </button>
              </div>
            </div>
          </section>

          {/* Real-time Event Log */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Historial Reciente Transmitido al Dispositivo
            </h2>
            <div className="divide-y divide-slate-100">
              {studentEvents.slice(0, 5).map((evt) => {
                const isAlert = evt.category === 'alerta';
                return (
                  <div
                    key={evt.id}
                    className={`py-2.5 flex items-start justify-between gap-4 text-xs ${
                      isAlert
                        ? 'bg-red-50/70 border border-red-200 px-3 rounded-lg my-1'
                        : ''
                    }`}
                  >
                    <div>
                      {isAlert && (
                        <div className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-red-700 mb-0.5">
                          <ShieldAlert className="w-3 h-3 shrink-0" />
                          <span>Alerta Temprana RAT</span>
                        </div>
                      )}
                      <div className="font-medium text-slate-900">{evt.title}</div>
                      <div className="text-slate-500 mt-0.5">{evt.detail}</div>
                    </div>
                    <span className="font-mono text-slate-400 tabular-nums shrink-0">
                      {new Date(evt.timestamp).toLocaleTimeString('es-EC', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                );
              })}
              </div>
            </section>
          </div>
        </div>
      )}

      {(() => {
        const subAct = submissionActivity;
        const subSubjectName = subAct
          ? state.subjects.find((s) => s.id === subAct.subjectId)?.name ?? 'Asignatura'
          : '';
        const subGrade = subAct
          ? state.grades.find(
              (g) => g.studentId === student.id && g.activityId === subAct.id
            )
          : undefined;
        const subIsScored =
          subGrade?.score !== null && subGrade?.score !== undefined;

        return (
          <StudentSubmissionModal
            isOpen={Boolean(subAct)}
            activity={subAct}
            subjectName={subSubjectName}
            studentId={student.id}
            studentName={student.fullName}
            existingEncryptedTxt={subGrade?.submissionEvidenceTxt}
            isScored={subIsScored}
            scoreValue={subGrade?.score}
            readOnly={effectiveFamilyRole !== 'alumno'}
            onClose={() => setSubmissionActivity(null)}
            onConfirmSubmit={(encryptedTxt) => {
              if (!subAct) return;
              submitStudentEvidence(student.id, subAct.id, encryptedTxt);
              setSubmissionActivity(null);
              setJustSentMsg(
                `Entrega de "${subAct.title}" cifrada y enviada en tiempo real.`
              );
              window.setTimeout(() => setJustSentMsg(null), 4000);
            }}
          />
        );
      })()}
    </div>
  );
};
