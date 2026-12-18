import React, { useState } from 'react';
import { Eye, EyeOff, Plus, Trash2, CheckSquare } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  ACTIVITY_TYPE_LABELS,
  ACTIVITY_TYPE_ORDER,
  ACTIVITY_TYPE_SHORT_LABELS,
} from '../utils/evaluation';
import { ActivityType } from '../types/education';

interface ActivitiesManagerProps {
  initialCourseId?: string;
  initialSubjectId?: string;
}

export const ActivitiesManager: React.FC<ActivitiesManagerProps> = ({
  initialCourseId,
  initialSubjectId,
}) => {
  const {
    state,
    createActivity,
    toggleActivityPublished,
    deleteActivity,
    upsertGrade,
  } = useSchool();

  const [courseId, setCourseId] = useState<string>(
    initialCourseId || state.courses[0]?.id || ''
  );
  const [typeFilter, setTypeFilter] = useState<ActivityType | 'all'>('all');
  const [gradingActivityId, setGradingActivityId] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Form fields
  const courseSubjects = state.subjects.filter((s) => s.courseId === courseId);
  const [subjectId, setSubjectId] = useState<string>(
    initialSubjectId || courseSubjects[0]?.id || ''
  );
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<ActivityType>('tarea');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [published, setPublished] = useState(true);

  const handleCourseChange = (newCourseId: string) => {
    setCourseId(newCourseId);
    const firstSub = state.subjects.find((s) => s.courseId === newCourseId);
    setSubjectId(firstSub?.id ?? '');
    setGradingActivityId(null);
  };

  const filteredActivities = state.activities.filter(
    (a) =>
      a.courseId === courseId &&
      a.periodId === state.activePeriodId &&
      (typeFilter === 'all' || a.type === typeFilter)
  );

  const activeGradingActivity = state.activities.find(
    (a) => a.id === gradingActivityId
  );
  const courseStudents = state.students.filter((s) => s.courseId === courseId);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !subjectId) return;
    createActivity({
      courseId,
      subjectId,
      periodId: state.activePeriodId,
      title: title.trim(),
      description: description.trim() || 'Actividad evaluativa registrada en plataforma.',
      type,
      dueDate,
      maxScore: state.evaluationModel.scaleMax,
      published,
    });
    setTitle('');
    setDescription('');
    setShowCreateForm(false);
  };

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
          onClick={() => setShowCreateForm((v) => !v)}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 inline-flex items-center gap-2 whitespace-nowrap shrink-0 self-start lg:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Nueva Actividad Evaluativa</span>
        </button>
      </div>

      {/* Create Activity Panel */}
      {showCreateForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Publicar Actividad en {state.courses.find((c) => c.id === courseId)?.name}
            </h2>
            <span className="text-xs text-slate-500">
              Periodo:{' '}
              {state.periods.find((p) => p.id === state.activePeriodId)?.shortName}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Asignatura
              </label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {courseSubjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Insumo según Ley Vigente
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as ActivityType)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {ACTIVITY_TYPE_ORDER.map((key) => (
                  <option key={key} value={key}>
                    {ACTIVITY_TYPE_LABELS[key]} ({state.evaluationModel.weights[key]}%)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Fecha de Entrega / Evaluación
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg tabular-nums"
              />
            </div>

            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={published}
                  onChange={(e) => setPublished(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-blue-700"
                />
                <span>Visible en App Padres/Alumnos</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Título de la Actividad
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Taller de ecuaciones exponenciales"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Indicaciones para Estudiantes
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Instrucciones, materiales o rúbrica breve..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
            >
              Publicar Actividad
            </button>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-3 py-2 text-sm text-slate-600 hover:text-slate-900"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* Course & Type Filter Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {state.courses.map((course) => (
            <button
              key={course.id}
              type="button"
              onClick={() => handleCourseChange(course.id)}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap ${
                course.id === courseId
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {course.name}
            </button>
          ))}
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
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-900">
                No hay actividades en esta categoría
              </p>
              <p className="text-xs text-slate-500">
                Crea una nueva tarea, lección o examen para iniciar el registro de notas.
              </p>
            </div>
          ) : (
            filteredActivities.map((act) => {
              const subj = state.subjects.find((s) => s.id === act.subjectId);
              const gradedScores = courseStudents
                .map(
                  (st) =>
                    state.grades.find(
                      (g) => g.activityId === act.id && g.studentId === st.id
                    )?.score
                )
                .filter((s): s is number => s !== null && s !== undefined);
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
                      {actAvg !== null && (
                        <div className="text-xs font-mono font-semibold text-blue-700">
                          Prom. {actAvg.toFixed(2)}
                        </div>
                      )}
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
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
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
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {student.fullName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {entry?.submittedByStudent
                          ? 'Entregada por el alumno en App'
                          : 'Pendiente de marca de entrega'}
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
    </div>
  );
};
