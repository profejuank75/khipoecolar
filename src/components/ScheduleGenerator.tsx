import React, { useState } from 'react';
import { Calendar, Download, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  DAYS_OF_WEEK,
  SCHOOL_TIME_BLOCKS,
  getCourseTimeBlocks,
} from '../utils/evaluation';
import { DayOfWeek, TeacherProfile, UserRole, isManagementRole } from '../types/education';

interface ScheduleGeneratorProps {
  currentTeacher?: TeacherProfile;
  activeRole?: UserRole;
}

export const ScheduleGenerator: React.FC<ScheduleGeneratorProps> = ({
  currentTeacher,
  activeRole = 'coordinador',
}) => {
  const {
    state,
    regenerateCourseSchedule,
    regenerateAllSchedules,
    regenerateTeacherSchedule,
    updateScheduleSlot,
    clearSchedule,
  } = useSchool();
  const isManager = isManagementRole(activeRole);
  const [viewMode, setViewMode] = useState<'docente' | 'curso'>('docente');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(
    currentTeacher?.id ?? state.teachers[0]?.id ?? ''
  );
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    state.courses[0]?.id ?? ''
  );
  const [editingCell, setEditingCell] = useState<{
    day: DayOfWeek;
    blockIndex: number;
  } | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'warn';
    message: string;
  } | null>(null);

  const selectedCourse =
    state.courses.find((c) => c.id === selectedCourseId) ?? state.courses[0];
  const selectedTeacher = isManager
    ? state.teachers.find((t) => t.id === selectedTeacherId) ??
      (currentTeacher ? state.teachers.find((t) => t.id === currentTeacher.id) : undefined) ??
      state.teachers[0]
    : (currentTeacher ? state.teachers.find((t) => t.id === currentTeacher.id) : undefined) ??
      state.teachers.find((t) => t.id === selectedTeacherId) ??
      state.teachers[0];

  const courseSubjects = state.subjects.filter((s) => s.courseId === selectedCourse?.id);
  const courseSlots = state.schedule.filter((s) => s.courseId === selectedCourse?.id);
  const otherCoursesSlots = state.schedule.filter(
    (s) => s.courseId !== selectedCourse?.id
  );

  // Teacher consolidated schedule across all courses
  const teacherSubjectIds = new Set(
    state.subjects
      .filter((s) => s.teacherId === selectedTeacher?.id)
      .map((s) => s.id)
  );
  const teacherSlots = state.schedule.filter((s) =>
    teacherSubjectIds.has(s.subjectId)
  );

  const handleAutoGenerate = () => {
    if (!selectedCourse) return;
    if (!isManager && selectedTeacher) {
      handleGenerateTeacherSchedule();
      return;
    }
    const { unplacedHours } = regenerateCourseSchedule(selectedCourse.id);
    if (unplacedHours.length === 0) {
      setFeedback({
        type: 'ok',
        message: `Horario generado automáticamente para ${selectedCourse.name} sin choques de docentes entre paralelos.`,
      });
    } else {
      const detail = unplacedHours
        .map((u) => `${u.subjectName} (${u.remaining}h pendientes)`)
        .join(', ');
      setFeedback({
        type: 'warn',
        message: `Generado con restricciones de cruce horario docente: ${detail}. Puedes ajustar bloques manualmente.`,
      });
    }
  };

  const handleGenerateAll = () => {
    const { totalPlaced, unplacedHours } = regenerateAllSchedules();
    if (unplacedHours.length === 0) {
      setFeedback({
        type: 'ok',
        message: `Horarios generados para todos los cursos (${totalPlaced} horas ubicadas sin choques docentes).`,
      });
    } else {
      const detail = unplacedHours
        .slice(0, 4)
        .map((u) => `${u.courseName} · ${u.subjectName} (${u.remaining}h)`)
        .join(', ');
      setFeedback({
        type: 'warn',
        message: `Se ubicaron ${totalPlaced} horas con ${unplacedHours.length} cruces pendientes: ${detail}.`,
      });
    }
  };

  const handleGenerateTeacherSchedule = () => {
    if (!selectedTeacher) return;
    const assignedCount = state.subjects.filter(
      (s) => s.teacherId === selectedTeacher.id
    ).length;
    if (assignedCount === 0) {
      setFeedback({
        type: 'warn',
        message: `${selectedTeacher.fullName} aún no tiene cursos ni materias asignadas. Solicita la carga horaria a Coordinación o Secretaría.`,
      });
      return;
    }
    const { placedCount, unplacedHours } = regenerateTeacherSchedule(selectedTeacher.id);
    if (unplacedHours.length === 0) {
      setFeedback({
        type: 'ok',
        message: `Horario generado para ${selectedTeacher.fullName}: ${placedCount} horas semanales ubicadas sin choques.`,
      });
    } else {
      const detail = unplacedHours
        .slice(0, 4)
        .map((u) => `${u.courseName} · ${u.subjectName} (${u.remaining}h)`)
        .join(', ');
      setFeedback({
        type: 'warn',
        message: `Se ubicaron ${placedCount} horas para ${selectedTeacher.fullName}. Pendientes por falta de bloques libres: ${detail}.`,
      });
    }
  };

  const handleExportCSV = () => {
    if (viewMode === 'docente' && selectedTeacher) {
      const headers = ['Hora', ...DAYS_OF_WEEK];
      const rows = SCHOOL_TIME_BLOCKS.map((block) => {
        const cells = DAYS_OF_WEEK.map((day) => {
          const slot = teacherSlots.find(
            (s) => s.day === day && s.blockIndex === block.index
          );
          if (!slot) return 'Libre';
          const subj = state.subjects.find((sub) => sub.id === slot.subjectId);
          const crs = state.courses.find((c) => c.id === slot.courseId);
          return `${crs?.shortName ?? ''} · ${subj?.name ?? ''} (${slot.room})`;
        });
        return [`${block.start}-${block.end}`, ...cells];
      });
      const csv = [headers, ...rows]
        .map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(','))
        .join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `horario_docente_${selectedTeacher.cedula}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      return;
    }

    if (!selectedCourse) return;
    const headers = ['Hora', ...DAYS_OF_WEEK];
    const courseRows = getCourseTimeBlocks(selectedCourse.stage);
    const rows = courseRows.map((block) => {
      if (block.kind === 'recreo') {
        return [`${block.start}-${block.end}`, ...DAYS_OF_WEEK.map(() => block.label)];
      }
      const cells = DAYS_OF_WEEK.map((day) => {
        const slot = courseSlots.find(
          (s) => s.day === day && s.blockIndex === block.index
        );
        if (!slot) return 'Libre';
        const subj = courseSubjects.find((sub) => sub.id === slot.subjectId);
        return `${subj?.name ?? 'Materia'} (${slot.teacherName})`;
      });
      return [`${block.start}-${block.end}`, ...cells];
    });
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `horario_${selectedCourse.name.replace(/\s+/g, '_')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Horario de Clases y Generador Sin Choques
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Clases de 40 min desde las 08:00 · Escuela (1.º–7.º EGB): recreo 10:00–10:40 y
            salida 13:20 · Colegio (8.º EGB–3.º BGU): recreo 10:40–11:20 y salida 14:00.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {isManager && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm('¿Estás seguro de vaciar todos los horarios guardados?')) {
                  clearSchedule();
                  setFeedback({ type: 'ok', message: 'Se han vaciado todos los horarios. Ya puedes crear nuevos.' });
                }
              }}
              className="px-3.5 py-2 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 inline-flex items-center gap-2 whitespace-nowrap"
            >
              <span>Vaciar Todos los Horarios</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Exportar CSV</span>
          </button>
          {viewMode === 'docente' && (
            <button
              type="button"
              onClick={handleGenerateTeacherSchedule}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 inline-flex items-center gap-2 whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{isManager ? 'Generar Horario Docente' : 'Generar Mi Horario'}</span>
            </button>
          )}
          {isManager && (
            <button
              type="button"
              onClick={handleGenerateAll}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 inline-flex items-center gap-2 whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Generar Todos los Horarios</span>
            </button>
          )}
          {viewMode === 'curso' && (
            <button
              type="button"
              onClick={handleAutoGenerate}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 inline-flex items-center gap-2 whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{isManager ? 'Generar Horario Automático' : 'Generar Mi Horario'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setViewMode('docente');
              setFeedback(null);
            }}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'docente'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Horario Docente Consolidado ({teacherSlots.length} h/sem)
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('curso');
              setFeedback(null);
            }}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'curso'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Editar por Curso
          </button>
        </div>

        {viewMode === 'docente' && isManager && state.teachers.length > 1 && (
          <select
            value={selectedTeacher?.id ?? ''}
            onChange={(e) => setSelectedTeacherId(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg"
          >
            {state.teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName}
              </option>
            ))}
          </select>
        )}
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl border text-sm flex items-start gap-3 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
              : 'bg-amber-50/70 border-amber-200 text-amber-900'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {viewMode === 'docente' && selectedTeacher ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full min-w-[760px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 w-32">Bloque</th>
                {DAYS_OF_WEEK.map((day) => (
                  <th key={day} className="py-3 px-3">
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {SCHOOL_TIME_BLOCKS.map((block) => (
                <tr key={block.index}>
                  <td className="py-3 px-4 align-top border-r border-slate-100">
                    <div className="text-xs font-semibold text-slate-900">
                      {block.label}
                    </div>
                    <div className="text-xs font-mono text-slate-500 tabular-nums mt-0.5">
                      {block.start}–{block.end}
                    </div>
                    {block.subLabel && (
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {block.subLabel}
                      </div>
                    )}
                  </td>
                    {DAYS_OF_WEEK.map((day) => {
                      const matches = teacherSlots.filter(
                        (s) => s.day === day && s.blockIndex === block.index
                      );
                      const slot = matches[0];
                      const subj = slot
                        ? state.subjects.find((s) => s.id === slot.subjectId)
                        : null;
                      const crs = slot
                        ? state.courses.find((c) => c.id === slot.courseId)
                        : null;

                      return (
                        <td
                          key={day}
                          className="p-2 align-top border-r last:border-r-0 border-slate-100 min-w-[135px]"
                        >
                          {slot && subj && crs ? (
                            <div
                              className={`p-2.5 rounded-lg border min-h-[64px] flex flex-col justify-between ${
                                matches.length > 1
                                  ? 'bg-red-50 border-red-200'
                                  : subj.illustrationType === 'computacion'
                                    ? 'bg-sky-50/60 border-sky-200/80'
                                    : 'bg-blue-50/60 border-blue-200/80'
                              }`}
                            >
                              <div className="text-xs font-semibold text-slate-900 leading-snug">
                                {crs.name}
                              </div>
                              <div className="text-[11px] text-slate-600 mt-1">
                                {subj.name} · {slot.room}
                              </div>
                            </div>
                          ) : (
                            <div className="p-2.5 rounded-lg border border-dashed border-slate-200 min-h-[64px] flex items-center text-xs text-slate-400">
                              Libre / Planificación
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          {/* Course selector */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {state.courses.map((course) => {
                const active = course.id === selectedCourse?.id;
                return (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => {
                      setSelectedCourseId(course.id);
                      setEditingCell(null);
                      setFeedback(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {course.shortName}
                  </button>
                );
              })}
            </div>

            <div className="text-xs text-slate-500 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-400" />
              <span>
                {isManager
                  ? 'Haz clic en cualquier celda para asignar o modificar la materia'
                  : 'Usa "Generar Mi Horario" para ubicar automáticamente tu carga horaria asignada'}
              </span>
            </div>
          </div>

          {/* Subject Weekly Balance Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500 mb-3">
              Balance de horas asignadas vs. carga curricular requerida (
              {selectedCourse?.name})
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
              {courseSubjects.map((sub) => {
                const assigned = courseSlots.filter(
                  (sl) => sl.subjectId === sub.id
                ).length;
                const balanced = assigned === sub.weeklyHours;
                return (
                  <div
                    key={sub.id}
                    className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/70 space-y-1"
                  >
                    <div
                      className="text-xs font-semibold text-slate-900 truncate"
                      title={sub.name}
                    >
                      {sub.shortCode} · {sub.name}
                    </div>
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="text-slate-500 truncate">
                        {sub.teacherName.split(' ').slice(-1)[0]}
                      </span>
                      <span
                        className={`font-mono font-semibold ${
                          balanced ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {assigned}/{sub.weeklyHours}h
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Timetable Grid */}
          {selectedCourse && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full min-w-[760px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4 w-32">Bloque</th>
                    {DAYS_OF_WEEK.map((day) => (
                      <th key={day} className="py-3 px-3">
                        {day}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {getCourseTimeBlocks(selectedCourse.stage).map((block) => {
                    if (block.kind === 'recreo') {
                      return (
                        <tr key={`recreo-${block.index}`} className="bg-slate-50/70">
                          <td
                            colSpan={6}
                            className="py-2 px-4 text-center text-xs font-medium text-slate-600 font-mono tabular-nums"
                          >
                            {block.start} – {block.end} · {block.label} (40 min)
                          </td>
                        </tr>
                      );
                    }
                    return (
                      <tr key={block.index}>
                        <td className="py-3 px-4 align-top border-r border-slate-100">
                          <div className="text-xs font-semibold text-slate-900">
                            {block.label}
                          </div>
                          <div className="text-xs font-mono text-slate-500 tabular-nums mt-0.5">
                            {block.start}–{block.end}
                          </div>
                        </td>
                        {DAYS_OF_WEEK.map((day) => {
                          const slot = courseSlots.find(
                            (s) => s.day === day && s.blockIndex === block.index
                          );
                          const subj = slot
                            ? courseSubjects.find((s) => s.id === slot.subjectId)
                            : null;
                          const isEditing =
                            editingCell?.day === day &&
                            editingCell?.blockIndex === block.index;

                          const hasTeacherConflict =
                            slot &&
                            otherCoursesSlots.some(
                              (o) =>
                                o.day === day &&
                                o.blockIndex === block.index &&
                                o.teacherName.trim().toLowerCase() ===
                                  slot.teacherName.trim().toLowerCase()
                            );

                          return (
                            <td
                              key={day}
                              className="p-2 align-top border-r last:border-r-0 border-slate-100 min-w-[130px]"
                            >
                              {isEditing ? (
                                <div className="space-y-1.5">
                                  <select
                                    autoFocus
                                    value={slot?.subjectId ?? ''}
                                    onChange={(e) => {
                                      updateScheduleSlot(
                                        selectedCourse.id,
                                        day,
                                        block.index,
                                        e.target.value || null
                                      );
                                      setEditingCell(null);
                                    }}
                                    onBlur={() => setEditingCell(null)}
                                    className="w-full text-xs p-1.5 border border-blue-600 rounded-md bg-white focus:outline-none"
                                  >
                                    <option value="">— Hora libre —</option>
                                    {(isManager
                                      ? courseSubjects
                                      : courseSubjects.filter(
                                          (sub) => sub.teacherId === selectedTeacher?.id
                                        )
                                    ).map((sub) => {
                                      const busyElsewhere = otherCoursesSlots.some(
                                        (o) =>
                                          o.day === day &&
                                          o.blockIndex === block.index &&
                                          o.teacherName.trim().toLowerCase() ===
                                            sub.teacherName.trim().toLowerCase()
                                      );
                                      return (
                                        <option key={sub.id} value={sub.id}>
                                          {sub.shortCode} · {sub.name}
                                          {busyElsewhere ? ' (Docente ocupado)' : ''}
                                        </option>
                                      );
                                    })}
                                  </select>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!isManager && !(subj && subj.teacherId === selectedTeacher?.id) && Boolean(subj)}
                                  onClick={() =>
                                    setEditingCell({ day, blockIndex: block.index })
                                  }
                                  className={`w-full text-left p-2.5 rounded-lg border transition-colors min-h-[64px] flex flex-col justify-between ${
                                    subj
                                      ? hasTeacherConflict
                                        ? 'bg-red-50/70 border-red-200 hover:border-red-300'
                                        : 'bg-slate-50/80 border-slate-200/80 hover:border-blue-300 hover:bg-blue-50/40'
                                      : 'bg-white border-dashed border-slate-200 hover:border-slate-300 text-slate-400'
                                  }`}
                                >
                                  {subj ? (
                                    <>
                                      <div className="text-xs font-semibold text-slate-900 leading-snug">
                                        {subj.name}
                                      </div>
                                      <div className="text-[11px] text-slate-500 mt-1 truncate">
                                        {subj.teacherName}
                                        {hasTeacherConflict ? ' · Choque horario' : ''}
                                      </div>
                                    </>
                                  ) : (
                                    <span className="text-xs text-slate-400">
                                      Asignar hora
                                    </span>
                                  )}
                                </button>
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
          )}
        </>
      )}
    </div>
  );
};
