import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckSquare,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Plus,
  Trash2,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  ACTIVITY_TYPE_LABELS,
  ACTIVITY_TYPE_ORDER,
  ACTIVITY_TYPE_SHORT_LABELS,
} from '../utils/evaluation';
import {
  ActivityType,
  Student,
  TeacherProfile,
  UserRole,
  canViewAllAcademicRecords,
} from '../types/education';
import { ActivityModal } from './ActivityModal';
import { TeacherSubmissionModal } from './TeacherSubmissionModal';
import {
  SubmissionExportMeta,
  SubmissionExportRow,
  decryptSubmissionEvidenceTxt,
  downloadSubmissionExcel,
  downloadSubmissionPdf,
  downloadSubmissionWordDoc,
} from '../utils/submissionCrypto';

interface ActivitiesManagerProps {
  initialCourseId?: string;
  initialSubjectId?: string;
  lockedCourseId?: string;
  onBackToMyCourses?: () => void;
  currentTeacher?: TeacherProfile | null;
  activeRole?: UserRole;
}

export const ActivitiesManager: React.FC<ActivitiesManagerProps> = ({
  initialCourseId,
  initialSubjectId,
  lockedCourseId,
  onBackToMyCourses,
  currentTeacher,
  activeRole = 'docente',
}) => {
  const {
    state,
    setActivePeriod,
    toggleActivityPublished,
    deleteActivity,
    upsertGrade,
  } = useSchool();

  const viewAll = canViewAllAcademicRecords(activeRole) || !currentTeacher;
  const visibleSubjects = viewAll
    ? state.subjects
    : state.subjects.filter((s) => s.teacherId === currentTeacher.id);
  const visibleSubjectIds = new Set(visibleSubjects.map((s) => s.id));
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
  const activeSubject =
    courseSubjects.find((s) => s.id === subjectId) ?? courseSubjects[0];

  const [typeFilter, setTypeFilter] = useState<ActivityType | 'all'>('all');
  const [gradingActivityId, setGradingActivityId] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [inspectStudent, setInspectStudent] = useState<Student | null>(null);
  const [exportingGroup, setExportingGroup] = useState<null | 'xlsx' | 'pdf' | 'doc'>(null);

  const buildGroupExportPayload = async (
    act: NonNullable<typeof activeGradingActivity>
  ): Promise<{ rows: SubmissionExportRow[]; meta: SubmissionExportMeta; baseName: string }> => {
    const crs = state.courses.find((c) => c.id === act.courseId);
    const subj = state.subjects.find((s) => s.id === act.subjectId);
    const meta: SubmissionExportMeta = {
      institutionName: state.institutionName,
      courseName: crs?.name ?? 'Curso',
      subjectName: subj?.name ?? 'Asignatura',
      activityTitle: act.title,
      dueDate: act.dueDate,
      maxScore: act.maxScore,
    };
    const rows = await Promise.all(
      courseStudents.map(async (st) => {
        const entry = state.grades.find(
          (g) => g.studentId === st.id && g.activityId === act.id
        );
        const payload = entry?.submissionEvidenceTxt
          ? await decryptSubmissionEvidenceTxt(entry.submissionEvidenceTxt)
          : null;
        return {
          studentCode: st.code,
          studentName: st.fullName,
          submitted: Boolean(entry?.submittedByStudent),
          score: entry?.score ?? null,
          maxScore: act.maxScore,
          payload,
        };
      })
    );
    const baseName = `Entregas_${(crs?.shortName ?? 'Curso').replace(/\s+/g, '_')}_${act.title.replace(/\s+/g, '_').slice(0, 24)}`;
    return { rows, meta, baseName };
  };

  const handleGroupExport = async (format: 'xlsx' | 'pdf' | 'doc') => {
    if (!activeGradingActivity) return;
    setExportingGroup(format);
    try {
      const { rows, meta, baseName } = await buildGroupExportPayload(activeGradingActivity);
      if (format === 'xlsx') {
        downloadSubmissionExcel(rows, meta, baseName);
      } else if (format === 'doc') {
        downloadSubmissionWordDoc(rows, meta, baseName);
      } else {
        await downloadSubmissionPdf(rows, meta, baseName);
      }
    } finally {
      setExportingGroup(null);
    }
  };

  const handleCourseChange = (newCourseId: string) => {
    setCourseId(newCourseId);
    const firstSub = visibleSubjects.find((s) => s.courseId === newCourseId);
    setSubjectId(firstSub?.id ?? '');
    setGradingActivityId(null);
  };

  const filteredActivities = state.activities.filter(
    (a) =>
      a.courseId === effectiveCourseId &&
      a.periodId === state.activePeriodId &&
      visibleSubjectIds.has(a.subjectId) &&
      (courseSubjects.length <= 1 || !activeSubject || a.subjectId === activeSubject.id) &&
      (typeFilter === 'all' || a.type === typeFilter)
  );

  const otherPeriodWithActivities =
    filteredActivities.length === 0 && effectiveCourseId
      ? state.periods
          .filter((p) => p.id !== state.activePeriodId)
          .map((p) => {
            const courseCount = state.activities.filter(
              (a) =>
                a.courseId === effectiveCourseId &&
                a.periodId === p.id &&
                visibleSubjectIds.has(a.subjectId)
            ).length;
            const totalVisibleCount = state.activities.filter(
              (a) => a.periodId === p.id && visibleSubjectIds.has(a.subjectId)
            ).length;
            return { period: p, courseCount, totalVisibleCount };
          })
          .find((item) =>
            isCourseLocked
              ? item.courseCount > 0
              : item.courseCount > 0 || item.totalVisibleCount > 0
          )
      : undefined;

  const activeGradingActivity = state.activities.find(
    (a) => a.id === gradingActivityId && visibleSubjectIds.has(a.subjectId)
  );
  const courseStudents = state.students.filter((s) => s.courseId === effectiveCourseId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Tareas, Lecciones, Act. Individuales, Grupales y Exámenes
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Crea insumos del 70% formativo y 30% sumativo según la ley educativa vigente y
            revisa notas con promedio al instante.
          </p>
        </div>

        <button
          type="button"
          disabled={visibleCourses.length === 0}
          onClick={() => setShowCreateForm((v) => !v)}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-2 whitespace-nowrap shrink-0 self-start lg:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Nueva Actividad Evaluativa</span>
        </button>
      </div>

      {/* Create Activity Modal */}
      <ActivityModal
        courses={visibleCourses}
        subjects={visibleSubjects}
        initialCourseId={effectiveCourseId}
        initialSubjectId={activeSubject?.id ?? ''}
        lockedCourseId={isCourseLocked ? effectiveCourseId : undefined}
        isOpen={showCreateForm}
        onClose={() => setShowCreateForm(false)}
      />

      {visibleCourses.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-900">
            Aún no tienes cursos ni asignaturas asignadas en tu Carga Horaria
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Cada docente visualiza y crea actividades únicamente para los cursos y materias de su
            carga horaria asignada. Solicita la asignación a Coordinación o Secretaría.
          </p>
        </div>
      ) : (
        <>
          {/* Course & Type Filter Toolbar */}
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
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
                      onClick={() => handleCourseChange(course.id)}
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

              {courseSubjects.length > 0 && (
                <div className="flex items-center gap-2">
                  <label className="text-xs font-medium text-slate-600 whitespace-nowrap">
                    Asignatura:
                  </label>
                  <select
                    value={activeSubject?.id ?? ''}
                    onChange={(e) => {
                      setSubjectId(e.target.value);
                      setGradingActivityId(null);
                    }}
                    className="px-3 py-2 text-sm font-medium bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {courseSubjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name} · {sub.teacherName}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setTypeFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  typeFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Todas
              </button>
              {ACTIVITY_TYPE_ORDER.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTypeFilter(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    typeFilter === key
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {ACTIVITY_TYPE_SHORT_LABELS[key]}
                </button>
              ))}
            </div>
          </div>

          {/* Main Split: Activities List + Quick Grading Panel */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div
              className={`${
                activeGradingActivity ? 'lg:col-span-7' : 'lg:col-span-12'
              } bg-white border border-slate-200 rounded-xl divide-y divide-slate-100`}
            >
              {filteredActivities.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-slate-900">
                      No hay actividades en esta categoría o trimestre
                    </p>
                    <p className="text-xs text-slate-500">
                      {otherPeriodWithActivities
                        ? `${otherPeriodWithActivities.period.name} tiene ${
                            otherPeriodWithActivities.courseCount > 0
                              ? `${otherPeriodWithActivities.courseCount} actividad(es) en este curso`
                              : `${otherPeriodWithActivities.totalVisibleCount} actividad(es) en tu carga horaria`
                          }.`
                        : 'Crea una nueva tarea, lección o examen para iniciar el registro de notas.'}
                    </p>
                  </div>
                  {otherPeriodWithActivities && (
                    <button
                      type="button"
                      onClick={() => setActivePeriod(otherPeriodWithActivities.period.id)}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5"
                    >
                      Cambiar a {otherPeriodWithActivities.period.shortName} (
                      {otherPeriodWithActivities.courseCount > 0
                        ? otherPeriodWithActivities.courseCount
                        : otherPeriodWithActivities.totalVisibleCount}{' '}
                      act.)
                    </button>
                  )}
                </div>
              ) : (
                filteredActivities.map((act) => {
                  const subj = state.subjects.find((s) => s.id === act.subjectId);
                  const gradedScores = courseStudents
                    .map((st) => {
                      const raw = state.grades.find(
                        (g) => g.activityId === act.id && g.studentId === st.id
                      )?.score;
                      if (raw === null || raw === undefined) return null;
                      const num = Number(raw);
                      return Number.isNaN(num) ? null : num;
                    })
                    .filter((s): s is number => s !== null);
                  const gradedCount = gradedScores.length;
                  const actAvg =
                    gradedCount > 0
                      ? gradedScores.reduce((acc, v) => acc + v, 0) / gradedCount
                      : null;
                  const isSelected = gradingActivityId === act.id;

                  return (
                    <div
                      key={act.id}
                      className={`p-5 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                        isSelected ? 'bg-blue-50/40' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="text-xs text-slate-500">
                          {ACTIVITY_TYPE_LABELS[act.type]} ({state.evaluationModel.weights[act.type]}
                          %) · {subj?.name} · Entrega{' '}
                          <span className="font-mono tabular-nums">{act.dueDate}</span> ·{' '}
                          {act.published ? 'Publicada' : 'Borrador oculto'}
                        </div>
                        <h3 className="text-sm font-semibold text-slate-900">{act.title}</h3>
                        <p className="text-xs text-slate-600 line-clamp-2">{act.description}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right mr-2 tabular-nums">
                          <div className="text-xs font-mono text-slate-500">
                            {gradedCount}/{courseStudents.length} calif.
                          </div>
                          <div
                            className={`text-xs font-mono font-semibold ${
                              actAvg !== null ? 'text-blue-700' : 'text-slate-400'
                            }`}
                          >
                            {actAvg !== null ? `Prom. ${actAvg.toFixed(2)}` : 'Sin notas'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setGradingActivityId(isSelected ? null : act.id)
                          }
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                            isSelected
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <CheckSquare className="w-3.5 h-3.5" />
                          <span>Calificar</span>
                        </button>
                        <button
                          type="button"
                          title={
                            act.published
                              ? 'Ocultar a padres/alumnos'
                              : 'Publicar para padres/alumnos'
                          }
                          onClick={() => toggleActivityPublished(act.id)}
                          className="p-2 text-slate-500 hover:text-slate-900 border border-slate-200 rounded-lg bg-white"
                        >
                          {act.published ? (
                            <Eye className="w-3.5 h-3.5" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          title="Eliminar actividad"
                          onClick={() => {
                            if (isSelected) setGradingActivityId(null);
                            deleteActivity(act.id);
                          }}
                          className="p-2 text-slate-400 hover:text-red-700 border border-slate-200 rounded-lg bg-white"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Inline Quick Grading Panel */}
            {activeGradingActivity && (
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="space-y-3 border-b border-slate-100 pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-slate-500">
                        Calificación Rápida · Sobre {activeGradingActivity.maxScore.toFixed(2)} pts
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                        {activeGradingActivity.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setGradingActivityId(null)}
                      className="text-xs font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap"
                    >
                      Cerrar
                    </button>
                  </div>

                  {/* Group export buttons */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] font-medium text-slate-500 mr-1">
                      Reporte grupal:
                    </span>
                    <button
                      type="button"
                      disabled={exportingGroup !== null}
                      onClick={() => void handleGroupExport('xlsx')}
                      className="px-2.5 py-1 text-[11px] font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg inline-flex items-center gap-1 disabled:opacity-60"
                    >
                      <FileSpreadsheet className="w-3 h-3" />
                      <span>{exportingGroup === 'xlsx' ? '...' : 'Excel (.xlsx)'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={exportingGroup !== null}
                      onClick={() => void handleGroupExport('pdf')}
                      className="px-2.5 py-1 text-[11px] font-medium text-red-800 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg inline-flex items-center gap-1 disabled:opacity-60"
                    >
                      <Download className="w-3 h-3" />
                      <span>{exportingGroup === 'pdf' ? '...' : 'PDF (.pdf)'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={exportingGroup !== null}
                      onClick={() => void handleGroupExport('doc')}
                      className="px-2.5 py-1 text-[11px] font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg inline-flex items-center gap-1 disabled:opacity-60"
                    >
                      <FileText className="w-3 h-3" />
                      <span>{exportingGroup === 'doc' ? '...' : 'Word (.doc)'}</span>
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {courseStudents.map((student) => {
                    const entry = state.grades.find(
                      (g) =>
                        g.studentId === student.id &&
                        g.activityId === activeGradingActivity.id
                    );
                    return (
                      <div
                        key={student.id}
                        className="py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="text-sm font-medium text-slate-900 truncate">
                            {student.fullName}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span>
                              {entry?.submittedByStudent
                                ? 'Entregada por el alumno en App'
                                : 'Pendiente de marca de entrega'}
                            </span>
                            {(entry?.submissionEvidenceTxt || entry?.submittedByStudent) && (
                              <button
                                type="button"
                                onClick={() => setInspectStudent(student)}
                                className="px-2 py-0.5 text-[11px] font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md inline-flex items-center gap-1"
                              >
                                <FileCheck2 className="w-3 h-3" />
                                <span>
                                  {entry?.submissionEvidenceTxt
                                    ? 'Ver evidencia'
                                    : 'Ver entrega'}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>

                        <input
                          type="number"
                          step="0.1"
                          min={0}
                          max={10}
                          placeholder="0.00"
                          value={entry?.score ?? ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === '') {
                              upsertGrade(student.id, activeGradingActivity.id, null);
                              return;
                            }
                            const parsed = Math.max(0, Math.min(10, Number(val)));
                            if (!Number.isNaN(parsed)) {
                              upsertGrade(student.id, activeGradingActivity.id, parsed);
                            }
                          }}
                          className="w-20 px-2.5 py-1.5 text-sm font-mono text-right border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      <TeacherSubmissionModal
        isOpen={Boolean(inspectStudent && activeGradingActivity)}
        activity={activeGradingActivity ?? null}
        student={inspectStudent}
        gradeEntry={
          inspectStudent && activeGradingActivity
            ? state.grades.find(
                (g) =>
                  g.studentId === inspectStudent.id &&
                  g.activityId === activeGradingActivity.id
              )
            : undefined
        }
        institutionName={state.institutionName}
        courseName={
          visibleCourses.find((c) => c.id === effectiveCourseId)?.name ?? 'Curso'
        }
        subjectName={activeSubject?.name ?? 'Asignatura'}
        onClose={() => setInspectStudent(null)}
      />
    </div>
  );
};
