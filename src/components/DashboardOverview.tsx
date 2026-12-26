import React from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Users,
  AlertTriangle,
  ShieldAlert,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  ACTIVITY_TYPE_LABELS,
  computeStudentOverallAverage,
  computeStudentSubjectGrades,
  getQualitativeScale,
} from '../utils/evaluation';
import { EarlyAlertPrefill } from '../types/education';

export type PortalSection =
  | 'mis_cursos'
  | 'leccionario'
  | 'coordinacion'
  | 'resumen'
  | 'cursos'
  | 'horarios'
  | 'actividades'
  | 'notas'
  | 'asistencia'
  | 'alertas'
  | 'tutoriales';

interface DashboardOverviewProps {
  onNavigate: (section: PortalSection) => void;
  onOpenMobilePreview: (studentId?: string) => void;
  onActivateEarlyAlert?: (prefill: EarlyAlertPrefill) => void;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  onNavigate,
  onOpenMobilePreview,
  onActivateEarlyAlert,
}) => {
  const { state } = useSchool();
  const todayISO = new Date().toISOString().slice(0, 10);

  const activePeriod =
    state.periods.find((p) => p.id === state.activePeriodId) ?? state.periods[0];

  // Compute student averages & distribution
  const studentStandings = state.students.map((student) => {
    const { average, qualitative } = computeStudentOverallAverage(
      student.id,
      student.courseId,
      state.activePeriodId,
      state.subjects,
      state.activities,
      state.grades,
      state.evaluationModel
    );
    const course = state.courses.find((c) => c.id === student.courseId);
    return { student, course, average, qualitative };
  });

  const gradedStandings = studentStandings.filter((s) => s.average !== null);
  const institutionalAverage =
    gradedStandings.length > 0
      ? (
          gradedStandings.reduce((acc, s) => acc + (s.average ?? 0), 0) /
          gradedStandings.length
        ).toFixed(2)
      : '—';

  const darCount = gradedStandings.filter((s) => s.qualitative.code === 'DAR').length;
  const aarCount = gradedStandings.filter((s) => s.qualitative.code === 'AAR').length;
  const parCount = gradedStandings.filter((s) => s.qualitative.code === 'PAR').length;
  const narCount = gradedStandings.filter((s) => s.qualitative.code === 'NAR').length;
  const atRiskStudents = gradedStandings
    .filter((s) => (s.average ?? 10) < state.evaluationModel.passingScore)
    .sort((a, b) => (a.average ?? 0) - (b.average ?? 0));

  // Today's attendance metrics
  const todayAttendance = state.attendance.filter((a) => a.date === todayISO);
  const presentToday = todayAttendance.filter(
    (a) => a.status === 'presente' || a.status === 'atraso'
  ).length;
  const attendancePct =
    todayAttendance.length > 0
      ? Math.round((presentToday / todayAttendance.length) * 100)
      : 100;

  const pendingJustifications = state.attendance.filter(
    (a) => a.justificationRequest && a.justificationStatus === 'pendiente'
  );

  const upcomingActivities = [...state.activities]
    .filter((a) => a.periodId === state.activePeriodId)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 5);

  const instQual =
    institutionalAverage !== '—'
      ? getQualitativeScale(Number(institutionalAverage))
      : null;

  return (
    <div className="space-y-8">
      {/* Institutional Context Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500">
            {state.institutionName} · Año Lectivo {state.academicYear} · {activePeriod.name}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Panel Académico Institucional
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Gestión unificada de cursos, horarios sin choques, actividades evaluativas bajo{' '}
            <span className="font-medium text-slate-800">
              {state.evaluationModel.lawReferenceName}
            </span>{' '}
            y sincronización directa con la aplicación móvil familiar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('horarios')}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            Generar Horarios
          </button>
          <button
            type="button"
            onClick={() => onOpenMobilePreview()}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <span>Abrir App Padres y Alumnos</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Estudiantes Matriculados</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-3xl font-semibold text-slate-900 tabular-nums">
            {state.students.length}
          </div>
          <p className="text-xs text-slate-500">
            {state.courses.length} paralelos activos · {state.subjects.length} asignaturas
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Promedio Institucional</span>
            <GraduationCap className="w-4 h-4 text-slate-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-semibold text-slate-900 tabular-nums">
              {institutionalAverage}
            </span>
            <span className="text-xs font-mono text-slate-500">/ 10.00</span>
          </div>
          <p className="text-xs text-slate-600">
            {instQual ? `${instQual.code} · ${instQual.label}` : 'Sin notas registradas'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Asistencia del Día</span>
            <ClipboardCheck className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-3xl font-semibold text-slate-900 tabular-nums">
            {attendancePct}%
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            {todayAttendance.length > 0
              ? `${presentToday} de ${todayAttendance.length} registros tomados hoy`
              : 'Pendiente de registro hoy'}
            {pendingJustifications.length > 0
              ? ` · ${pendingJustifications.length} justificación por revisar`
              : ''}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Seguimiento Académico</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-3xl font-semibold text-slate-900 tabular-nums">
            {atRiskStudents.length}
          </div>
          <p className="text-xs text-slate-600">
            {atRiskStudents.length > 0
              ? `Estudiantes bajo ${state.evaluationModel.passingScore.toFixed(2)} pts (PAR / NAR)`
              : 'Todos alcanzan el mínimo legal'}
          </p>
        </div>
      </div>

      {/* Main Content Split: Legal Scale Distribution + Upcoming Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 cols: Distribution & At-risk watchlist */}
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Distribución según Escala Cualitativa Vigente
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {state.evaluationModel.regimeLabel} · Ponderación Formativa{' '}
                  {100 - state.evaluationModel.weights.examen}% / Sumativa{' '}
                  {state.evaluationModel.weights.examen}%
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('notas')}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                Abrir Libro de Notas
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1">
                <div className="text-xs font-medium text-emerald-700">DAR · 9.00–10.00</div>
                <div className="text-2xl font-semibold text-slate-900 tabular-nums">
                  {darCount}
                </div>
                <div className="text-xs text-slate-500">Domina aprendizajes</div>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1">
                <div className="text-xs font-medium text-blue-700">AAR · 7.00–8.99</div>
                <div className="text-2xl font-semibold text-slate-900 tabular-nums">
                  {aarCount}
                </div>
                <div className="text-xs text-slate-500">Alcanza aprendizajes</div>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1">
                <div className="text-xs font-medium text-amber-700">PAR · 4.01–6.99</div>
                <div className="text-2xl font-semibold text-slate-900 tabular-nums">
                  {parCount}
                </div>
                <div className="text-xs text-slate-500">Próximo a alcanzar</div>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1">
                <div className="text-xs font-medium text-red-700">NAR · ≤ 4.00</div>
                <div className="text-2xl font-semibold text-slate-900 tabular-nums">
                  {narCount}
                </div>
                <div className="text-xs text-slate-500">No alcanza</div>
              </div>
            </div>

            {atRiskStudents.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-3">
                <h3 className="text-xs font-semibold text-slate-700">
                  Estudiantes que requieren refuerzo pedagógico inmediato
                </h3>
                <div className="divide-y divide-slate-100">
                  {atRiskStudents.map(({ student, course, average, qualitative }) => {
                    const courseSubjects = state.subjects.filter(
                      (s) => s.courseId === student.courseId
                    );
                    let targetSubjectId = courseSubjects[0]?.id ?? '';
                    let lowestScore: number | null = null;
                    for (const sub of courseSubjects) {
                      const subRes = computeStudentSubjectGrades(
                        student.id,
                        sub.id,
                        state.activePeriodId,
                        state.activities,
                        state.grades,
                        state.evaluationModel
                      );
                      if (
                        subRes.finalScore !== null &&
                        (lowestScore === null || subRes.finalScore < lowestScore)
                      ) {
                        lowestScore = subRes.finalScore;
                        targetSubjectId = sub.id;
                      }
                    }
                    const existingAlert = (state.earlyAlerts ?? []).some(
                      (a) =>
                        a.studentId === student.id &&
                        a.periodId === state.activePeriodId
                    );

                    return (
                      <div
                        key={student.id}
                        className="py-2.5 flex items-center justify-between gap-4 text-sm"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 truncate">
                            {student.fullName}
                          </div>
                          <div className="text-xs text-slate-500">
                            {course?.name} · Rep. {student.guardianName} ({student.guardianPhone})
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span
                            className={`text-xs font-medium tabular-nums ${
                              qualitative.tone === 'red' ? 'text-red-700' : 'text-amber-700'
                            }`}
                          >
                            {qualitative.code} · {average?.toFixed(2)}
                          </span>
                          {onActivateEarlyAlert && targetSubjectId && (
                            <button
                              type="button"
                              onClick={() =>
                                onActivateEarlyAlert({
                                  studentId: student.id,
                                  courseId: student.courseId,
                                  subjectId: targetSubjectId,
                                  periodId: state.activePeriodId,
                                  initialScore: Number(
                                    (lowestScore ?? average ?? 0).toFixed(2)
                                  ),
                                  moment: 'cierre_sumativa',
                                  evalOrigin: 'sumativa_refuerzo',
                                })
                              }
                              className={`px-2 py-1 text-[11px] font-semibold rounded-md border inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                                existingAlert
                                  ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                                  : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                              }`}
                            >
                              <ShieldAlert className="w-3 h-3 shrink-0" />
                              <span>{existingAlert ? 'En RAT' : 'Activar RAT'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenMobilePreview(student.id)}
                            className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
                          >
                            Ver en App
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Courses summary table */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Cursos y Carga Horaria Semanal
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('cursos')}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
              >
                Administrar Cursos
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2.5 pr-4">Curso / Paralelo</th>
                    <th className="py-2.5 pr-4">Tutor(a)</th>
                    <th className="py-2.5 pr-4 text-right">Alumnos</th>
                    <th className="py-2.5 text-right">Horas Horario</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {state.courses.map((course) => {
                    const countStudents = state.students.filter(
                      (s) => s.courseId === course.id
                    ).length;
                    const countSlots = state.schedule.filter(
                      (sl) => sl.courseId === course.id
                    ).length;
                    return (
                      <tr key={course.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 pr-4">
                          <div className="font-medium text-slate-900">{course.name}</div>
                          <div className="text-xs text-slate-500">{course.classroom}</div>
                        </td>
                        <td className="py-3 pr-4 text-slate-700">{course.tutorName}</td>
                        <td className="py-3 pr-4 text-right font-mono text-slate-900 tabular-nums">
                          {countStudents}
                        </td>
                        <td className="py-3 text-right font-mono text-slate-900 tabular-nums">
                          {countSlots} h/sem
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Right 5 cols: Upcoming Activities + Live Sync Stream */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Agenda de Tareas, Lecciones y Exámenes
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('actividades')}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
              >
                Gestionar
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {upcomingActivities.map((act) => {
                const subj = state.subjects.find((s) => s.id === act.subjectId);
                const course = state.courses.find((c) => c.id === act.courseId);
                return (
                  <div key={act.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs text-slate-500">
                        {ACTIVITY_TYPE_LABELS[act.type]} · {subj?.name} · {course?.name}
                      </div>
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {act.title}
                      </div>
                    </div>
                    <div className="text-xs font-mono text-slate-600 tabular-nums shrink-0 pt-0.5">
                      {act.dueDate}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Flujo de Sincronización con Familias
              </h2>
              <CalendarClock className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-xs text-slate-500">
              Cada calificación, tarea o asistencia registrada aquí se refleja al instante en la
              aplicación móvil de estudiantes y padres.
            </p>
            <div className="divide-y divide-slate-100">
              {state.realtimeEvents.slice(0, 5).map((evt) => (
                <div key={evt.id} className="py-2.5 space-y-0.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800">{evt.title}</span>
                    <span className="font-mono text-slate-400 tabular-nums shrink-0">
                      {new Date(evt.timestamp).toLocaleTimeString('es-EC', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{evt.detail}</p>
                </div>
              ))}
            </div>
          </section>

          {pendingJustifications.length > 0 && (
            <section className="bg-white border border-amber-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                  <CheckCircle2 className="w-4 h-4 text-amber-600" />
                  <span>Justificaciones enviadas desde App Móvil</span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('asistencia')}
                  className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
                >
                  Revisar en Asistencia
                </button>
              </div>
              <div className="space-y-2 text-xs text-slate-700">
                {pendingJustifications.map((rec) => {
                  const st = state.students.find((s) => s.id === rec.studentId);
                  return (
                    <div key={rec.id} className="flex items-center justify-between gap-2">
                      <span>
                        <strong className="font-medium">{st?.fullName}</strong> ({rec.date}):{' '}
                        {rec.justificationRequest}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Quick Feature Access Footer */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
        <button
          type="button"
          onClick={() => onNavigate('actividades')}
          className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-slate-300 transition-colors flex items-center justify-between gap-3"
        >
          <div>
            <div className="text-sm font-semibold text-slate-900">
              Publicar Tarea o Examen
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Clasificación directa por insumo de ley
            </div>
          </div>
          <BookOpen className="w-5 h-5 text-blue-700 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('notas')}
          className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-slate-300 transition-colors flex items-center justify-between gap-3"
        >
          <div>
            <div className="text-sm font-semibold text-slate-900">
              Calificar Libro de Notas
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Cálculo automático DAR / AAR / PAR / NAR
            </div>
          </div>
          <GraduationCap className="w-5 h-5 text-blue-700 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('asistencia')}
          className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-slate-300 transition-colors flex items-center justify-between gap-3"
        >
          <div>
            <div className="text-sm font-semibold text-slate-900">
              Tomar Asistencia Diaria
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Notificación inmediata a representantes
            </div>
          </div>
          <ClipboardCheck className="w-5 h-5 text-blue-700 shrink-0" />
        </button>
      </div>
    </div>
  );
};
