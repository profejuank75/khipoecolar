import React, { useState } from 'react';
import { Download, Scale, SlidersHorizontal } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  ACTIVITY_TYPE_LABELS,
  LAW_PRESETS,
  computeStudentSubjectGrades,
} from '../utils/evaluation';
import { ActivityType, EvaluationWeights, LawPresetId } from '../types/education';

interface GradebookAndLawProps {
  initialCourseId?: string;
  initialSubjectId?: string;
}

export const GradebookAndLaw: React.FC<GradebookAndLawProps> = ({
  initialCourseId,
  initialSubjectId,
}) => {
  const { state, applyLawPreset, updateEvaluationModel, upsertGrade } = useSchool();
  const [courseId, setCourseId] = useState<string>(
    initialCourseId || state.courses[0]?.id || ''
  );
  const courseSubjects = state.subjects.filter((s) => s.courseId === courseId);
  const [subjectId, setSubjectId] = useState<string>(
    initialSubjectId || courseSubjects[0]?.id || ''
  );
  const [showLawEditor, setShowLawEditor] = useState(false);

  const activeSubject =
    courseSubjects.find((s) => s.id === subjectId) ?? courseSubjects[0];
  const courseStudents = state.students.filter((s) => s.courseId === courseId);

  const subjectActivities = state.activities.filter(
    (a) =>
      a.courseId === courseId &&
      a.subjectId === activeSubject?.id &&
      a.periodId === state.activePeriodId
  );

  const weights = state.evaluationModel.weights;
  const weightSum =
    weights.tarea +
    weights.leccion +
    weights.taller +
    weights.proyecto +
    weights.examen;
  const formativeSum =
    weights.tarea + weights.leccion + weights.taller + weights.proyecto;

  const handleCourseSelect = (nextCourseId: string) => {
    setCourseId(nextCourseId);
    const firstSub = state.subjects.find((s) => s.courseId === nextCourseId);
    setSubjectId(firstSub?.id ?? '');
  };

  const handleWeightChange = (key: keyof EvaluationWeights, val: number) => {
    const clamped = Math.max(0, Math.min(100, val));
    updateEvaluationModel({
      ...state.evaluationModel,
      presetId: 'personalizado',
      lawReferenceName: 'Modelo Institucional Personalizado',
      weights: {
        ...weights,
        [key]: clamped,
      },
    });
  };

  const handleExportGradebookCSV = () => {
    if (!activeSubject) return;
    const courseName = state.courses.find((c) => c.id === courseId)?.name ?? '';
    const headers = [
      'Código',
      'Estudiante',
      ...subjectActivities.map((a) => a.title),
      `Formativo (${formativeSum}%)`,
      `Examen (${weights.examen}%)`,
      'Nota Trimestral',
      'Escala Cualitativa',
      'Estado',
    ];
    const rows = courseStudents.map((st) => {
      const computed = computeStudentSubjectGrades(
        st.id,
        activeSubject.id,
        state.activePeriodId,
        state.activities,
        state.grades,
        state.evaluationModel
      );
      const actScores = subjectActivities.map((act) => {
        const g = state.grades.find(
          (gr) => gr.studentId === st.id && gr.activityId === act.id
        );
        return g?.score !== null && g?.score !== undefined ? g.score.toFixed(2) : '';
      });
      return [
        st.code,
        st.fullName,
        ...actScores,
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
    link.download = `acta_notas_${courseName.replace(/\s+/g, '_')}_${activeSubject.shortCode}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Libro de Notas y Modelo de Ley Educativa
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Calificación en línea sobre {state.evaluationModel.scaleMax.toFixed(2)} puntos con
            cálculo automático de equivalencia cualitativa (DAR, AAR, PAR, NAR).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowLawEditor((v) => !v)}
            className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-2 whitespace-nowrap"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Configurar Ley Educativa</span>
          </button>
          <button
            type="button"
            onClick={handleExportGradebookCSV}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Exportar Acta CSV</span>
          </button>
        </div>
      </div>

      {/* Active Evaluation Model Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Scale className="w-5 h-5 text-blue-700 shrink-0" />
            <div>
              <div className="text-sm font-semibold text-slate-900">
                {state.evaluationModel.lawReferenceName}
              </div>
              <div className="text-xs text-slate-500 tabular-nums">
                Formativo {formativeSum}% (Tareas {weights.tarea}% · Lecciones{' '}
                {weights.leccion}% · Talleres {weights.taller}% · Proyectos {weights.proyecto}
                %) + Sumativo {weights.examen}% (Examen) · Mínimo aprobatorio{' '}
                {state.evaluationModel.passingScore.toFixed(2)} pts
              </div>
            </div>
          </div>

          <div
            className={`text-xs font-mono font-semibold tabular-nums ${
              weightSum === 100 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            Suma total: {weightSum}%
          </div>
        </div>

        {showLawEditor && (
          <div className="pt-4 border-t border-slate-100 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  'loei_trimestral_70_30',
                  'clasico_quimestral_80_20',
                  'competencias_60_40',
                ] as LawPresetId[]
              ).map((presetKey) => {
                const preset = LAW_PRESETS[presetKey];
                const isSelected = state.evaluationModel.presetId === presetKey;
                return (
                  <button
                    key={presetKey}
                    type="button"
                    onClick={() => applyLawPreset(presetKey)}
                    className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {preset.lawReferenceName}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {(Object.keys(ACTIVITY_TYPE_LABELS) as ActivityType[]).map((key) => (
                <div key={key} className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {ACTIVITY_TYPE_LABELS[key]} (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={weights[key]}
                    onChange={(e) => handleWeightChange(key, Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-sm font-mono bg-white border border-slate-200 rounded-md tabular-nums"
                  />
                </div>
              ))}
            </div>
            {weightSum !== 100 && (
              <p className="text-xs font-medium text-red-700">
                La suma de ponderaciones es {weightSum}%. Ajústala a 100% para cumplir con
                la normativa exacta (el sistema normalizará proporcionalmente mientras tanto).
              </p>
            )}
          </div>
        )}
      </section>

      {/* Course + Subject Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {state.courses.map((course) => (
            <button
              key={course.id}
              type="button"
              onClick={() => handleCourseSelect(course.id)}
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

      {/* Spreadsheet Gradebook Table */}
      {activeSubject && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full min-w-[820px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 sticky left-0 bg-slate-50 z-10 min-w-[220px]">
                  Estudiante
                </th>
                {subjectActivities.map((act) => (
                  <th key={act.id} className="py-3 px-3 text-right min-w-[115px]">
                    <div className="truncate max-w-[130px] ml-auto" title={act.title}>
                      {act.title}
                    </div>
                    <div className="text-[11px] font-normal text-slate-400">
                      {ACTIVITY_TYPE_LABELS[act.type].split(' ')[0]} ·{' '}
                      {weights[act.type]}%
                    </div>
                  </th>
                ))}
                <th className="py-3 px-3 text-right bg-slate-100/70">
                  Formativo ({formativeSum}%)
                </th>
                <th className="py-3 px-3 text-right bg-slate-100/70">
                  Examen ({weights.examen}%)
                </th>
                <th className="py-3 px-4 text-right bg-blue-50/60 text-slate-900">
                  Nota Final
                </th>
                <th className="py-3 px-4 text-left bg-blue-50/60 text-slate-900">
                  Escala Legal
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {courseStudents.map((student) => {
                const computed = computeStudentSubjectGrades(
                  student.id,
                  activeSubject.id,
                  state.activePeriodId,
                  state.activities,
                  state.grades,
                  state.evaluationModel
                );

                return (
                  <tr key={student.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-2.5 px-4 sticky left-0 bg-white font-medium text-slate-900 border-r border-slate-100">
                      <div>{student.fullName}</div>
                      <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                        {student.code}
                      </div>
                    </td>

                    {subjectActivities.map((act) => {
                      const entry = state.grades.find(
                        (g) => g.studentId === student.id && g.activityId === act.id
                      );
                      return (
                        <td key={act.id} className="py-2 px-3 text-right">
                          <input
                            type="number"
                            step="0.1"
                            min={0}
                            max={10}
                            placeholder="—"
                            value={entry?.score ?? ''}
                            onChange={(e) => {
                              const raw = e.target.value;
                              if (raw === '') {
                                upsertGrade(student.id, act.id, null);
                                return;
                              }
                              const num = Math.max(0, Math.min(10, Number(raw)));
                              if (!Number.isNaN(num)) {
                                upsertGrade(student.id, act.id, num);
                              }
                            }}
                            className="w-16 px-2 py-1 text-right font-mono text-sm border border-slate-200 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white"
                          />
                        </td>
                      );
                    })}

                    <td className="py-2.5 px-3 text-right font-mono text-slate-700 tabular-nums bg-slate-50/50">
                      {computed.formativeWeighted !== null
                        ? computed.formativeWeighted.toFixed(2)
                        : '—'}
                    </td>

                    <td className="py-2.5 px-3 text-right font-mono text-slate-700 tabular-nums bg-slate-50/50">
                      {computed.summativeWeighted !== null
                        ? computed.summativeWeighted.toFixed(2)
                        : '—'}
                    </td>

                    <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums bg-blue-50/30 text-slate-900">
                      {computed.finalScore !== null
                        ? computed.finalScore.toFixed(2)
                        : '—'}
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
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
