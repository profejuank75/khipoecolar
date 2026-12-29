import React, { useState } from 'react';
import { Calendar, Download, AlertCircle, CheckCircle2, Trash2 } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  DAYS_OF_WEEK,
  SCHOOL_TIME_BLOCKS,
  getCourseTimeBlocks,
} from '../utils/evaluation';
import {
  DayOfWeek,
  TeacherProfile,
  UserRole,
  canViewAllAcademicRecords,
  isManagementRole,
} from '../types/education';
import { SubjectSvgIcon } from './CourseSvgCover';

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
    updateScheduleSlot,
    clearSchedule,
  } = useSchool();
  const isManager = isManagementRole(activeRole);
  const canViewAll = isManager || canViewAllAcademicRecords(activeRole);
  const [viewMode, setViewMode] = useState<'docente' | 'curso'>('docente');
  const effectiveViewMode = canViewAll ? viewMode : 'docente';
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
  const [confirmClear, setConfirmClear] = useState(false);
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

  // Teacher consolidated assignments & schedule across all courses
  const teacherSubjects = state.subjects
    .filter((s) => s.teacherId === selectedTeacher?.id)
    .map((sub) => ({
      sub,
      course: state.courses.find((c) => c.id === sub.courseId),
    }))
    .filter(
      (item): item is { sub: typeof item.sub; course: NonNullable<typeof item.course> } =>
        Boolean(item.course)
    )
    .sort((a, b) => a.course.order - b.course.order || a.sub.name.localeCompare(b.sub.name));

  const teacherSubjectIds = new Set(teacherSubjects.map((item) => item.sub.id));
  const teacherSlots = state.schedule.filter((s) =>
    teacherSubjectIds.has(s.subjectId)
  );
  const totalAssignedHours = teacherSubjects.reduce((acc, item) => acc + item.sub.weeklyHours, 0);

  const handleTeacherCellChange = (
    day: DayOfWeek,
    blockIndex: number,
    nextSubjectId: string
  ) => {
    const existingForTeacher = teacherSlots.filter(
      (s) => s.day === day && s.blockIndex === blockIndex
    );

    if (!nextSubjectId) {
      for (const oldSlot of existingForTeacher) {
        updateScheduleSlot(oldSlot.courseId, day, blockIndex, null);
      }
      setEditingCell(null);
      setFeedback({
        type: 'ok',
        message: `${day} (Bloque ${blockIndex + 1}) quedó libre.`,
      });
      return;
    }

    const targetItem = teacherSubjects.find((item) => item.sub.id === nextSubjectId);
    if (!targetItem) {
      setEditingCell(null);
      return;
    }

    // Clear old slot(s) for this teacher in this same block when moving to another course
    for (const oldSlot of existingForTeacher) {
      if (oldSlot.courseId !== targetItem.sub.courseId) {
        updateScheduleSlot(oldSlot.courseId, day, blockIndex, null);
      }
    }

    updateScheduleSlot(targetItem.sub.courseId, day, blockIndex, targetItem.sub.id);
    setEditingCell(null);
    setFeedback({
      type: 'ok',
      message: `Asignado ${targetItem.course.shortName} · ${targetItem.sub.name} el ${day}.`,
    });
  };

  const handleExportCSV = () => {
    if (effectiveViewMode === 'docente' && selectedTeacher) {
      const headers = ['Hora', ...DAYS_OF_WEEK];
      const rows = SCHOOL_TIME_BLOCKS.map((block) => {
        const cells = DAYS_OF_WEEK.map((day) => {
          const slot = teacherSlots.find(
            (s) => s.day === day && s.blockIndex === block.index
          );
          if (!slot) return 'Libre';
          const subj = state.subjects.find((sub) => sub.id === slot.subjectId);
          const crs = state.courses.find((c) => c.id === slot.courseId);
          return `${crs?.shortName ?? ''} · ${subj?.name ?? ''}`;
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
            Horario de Clases (Llenado Manual Celda por Celda)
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
              onClick={() => setConfirmClear(true)}
              className="px-3.5 py-2 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" />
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
        </div>
      </div>

      {confirmClear && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm font-medium text-red-900">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            <span>
              ¿Confirmas vaciar todos los horarios de la institución para empezar de cero llenando
              manualmente cada celda?
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                clearSchedule();
                setConfirmClear(false);
                setEditingCell(null);
                setFeedback({
                  type: 'ok',
                  message:
                    'Se han vaciado todos los horarios para llenado manual celda por celda.',
                });
              }}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg whitespace-nowrap"
            >
              Confirmar vaciado
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setViewMode('docente');
              setEditingCell(null);
              setFeedback(null);
            }}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              effectiveViewMode === 'docente'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Mi Horario Docente ({teacherSlots.length}/{totalAssignedHours} h/sem)
          </button>
          {canViewAll && (
            <button
              type="button"
              onClick={() => {
                setViewMode('curso');
                setEditingCell(null);
                setFeedback(null);
              }}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                effectiveViewMode === 'curso'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Editar por Curso
            </button>
          )}
        </div>

        {effectiveViewMode === 'docente' && isManager && state.teachers.length > 1 && (
          <select
            value={selectedTeacher?.id ?? ''}
            onChange={(e) => {
              setSelectedTeacherId(e.target.value);
              setEditingCell(null);
              setFeedback(null);
            }}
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

      {effectiveViewMode === 'docente' && selectedTeacher ? (
        <div className="space-y-4">
          {/* Teacher Workload Balance */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-medium text-slate-600">
                Carga horaria asignada a{' '}
                <span className="font-semibold text-slate-900">
                  {selectedTeacher.fullName}
                </span>{' '}
                ({teacherSlots.length}/{totalAssignedHours} h ubicadas)
              </div>
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  Haz clic en cualquier bloque para colocar manualmente tu curso y asignatura.
                </span>
              </div>
            </div>

            {teacherSubjects.length === 0 ? (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
                Este docente aún no tiene cursos ni materias asignadas en Carga Horaria. Solicita
                la asignación a Coordinación Académica o Secretaría para poder llenar el horario.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {teacherSubjects.map(({ sub, course }) => {
                  const placed = teacherSlots.filter((sl) => sl.subjectId === sub.id).length;
                  const balanced = placed === sub.weeklyHours;
                  return (
                    <div
                      key={sub.id}
                      className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/70 space-y-0.5"
                    >
                      <div className="text-xs font-semibold text-slate-900 truncate" title={course.name}>
                        {course.shortName}
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-600 truncate" title={sub.name}>
                          {sub.name}
                        </span>
                        <span
                          className={`font-mono font-semibold tabular-nums shrink-0 ${
                            balanced ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {placed}/{sub.weeklyHours}h
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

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
                      const isEditing =
                        editingCell?.day === day && editingCell?.blockIndex === block.index;

                      return (
                        <td
                          key={day}
                          className="p-2 align-top border-r last:border-r-0 border-slate-100 min-w-[135px]"
                        >
                          {isEditing ? (
                            <select
                              autoFocus
                              value={slot?.subjectId ?? ''}
                              onChange={(e) =>
                                handleTeacherCellChange(day, block.index, e.target.value)
                              }
                              onBlur={() => setEditingCell(null)}
                              className="w-full text-xs p-1.5 border border-blue-600 rounded-md bg-white focus:outline-none"
                            >
                              <option value="">— Hora libre (vaciar) —</option>
                              {teacherSubjects.map(({ sub, course }) => {
                                const courseTaken = state.schedule.some(
                                  (sl) =>
                                    sl.courseId === course.id &&
                                    sl.day === day &&
                                    sl.blockIndex === block.index &&
                                    sl.subjectId !== sub.id
                                );
                                const isEscuelaRecess =
                                  course.stage === 'egb_inicial_media' && block.index === 3;
                                const isColegioRecess =
                                  course.stage === 'egb_superior_bgu' && block.index === 4;
                                const isAfterEscuelaExit =
                                  course.stage === 'egb_inicial_media' && block.index === 8;
                                const note = isEscuelaRecess || isColegioRecess
                                  ? ' [Recreo]'
                                  : isAfterEscuelaExit
                                    ? ' [Salida 13:20]'
                                    : courseTaken
                                      ? ' [Curso ocupado]'
                                      : '';
                                return (
                                  <option key={sub.id} value={sub.id}>
                                    {course.shortName} · {sub.name}
                                    {note}
                                  </option>
                                );
                              })}
                            </select>
                          ) : (
                            <button
                              type="button"
                              disabled={teacherSubjects.length === 0}
                              onClick={() =>
                                setEditingCell({ day, blockIndex: block.index })
                              }
                              className={`w-full text-left p-2.5 rounded-lg border transition-colors min-h-[64px] flex flex-col justify-between disabled:opacity-60 disabled:cursor-not-allowed ${
                                slot && subj && crs
                                  ? matches.length > 1
                                    ? 'bg-red-50 border-red-200 hover:border-red-300'
                                    : subj.illustrationType === 'computacion'
                                      ? 'bg-sky-50/60 border-sky-200/80 hover:border-blue-400'
                                      : 'bg-blue-50/60 border-blue-200/80 hover:border-blue-400'
                                  : 'bg-white border-dashed border-slate-200 hover:border-blue-400 hover:bg-blue-50/30 text-slate-400'
                              }`}
                            >
                              {slot && subj && crs ? (
                                <>
                                  <div className="flex items-start gap-2">
                                    <SubjectSvgIcon
                                      size="xs"
                                      illustrationType={subj.illustrationType}
                                      subjectTitle={subj.name}
                                      courseOrder={crs.order}
                                      className="mt-0.5"
                                    />
                                    <div className="min-w-0">
                                      <div className="text-xs font-semibold text-slate-900 leading-snug truncate">
                                        {crs.name}
                                      </div>
                                      <div className="text-[11px] text-slate-600 mt-0.5 truncate">
                                        {subj.name}
                                      </div>
                                    </div>
                                  </div>
                                </>
                              ) : (
                                <span className="text-xs text-slate-400">
                                  Asignar curso / materia
                                </span>
                              )}
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
                Haz clic en cualquier celda para colocar manualmente tu materia o curso asignado (Llenado celda por celda).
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
                                    <option value="">— Hora libre (vaciar) —</option>
                                    {(isManager
                                      ? courseSubjects
                                      : courseSubjects.filter(
                                          (sub) => sub.teacherId === selectedTeacher?.id
                                        )
                                    ).map((sub) => {
                                      const assignedTeacher = state.teachers.find((t) => t.id === sub.teacherId);
                                      const teacherLabel = assignedTeacher ? ` (${assignedTeacher.fullName})` : '';
                                      const busyElsewhere = otherCoursesSlots.some(
                                        (o) =>
                                          o.day === day &&
                                          o.blockIndex === block.index &&
                                          o.teacherName.trim().toLowerCase() ===
                                            (assignedTeacher?.fullName ?? '').trim().toLowerCase()
                                      );
                                      return (
                                        <option key={sub.id} value={sub.id}>
                                          {sub.name}{teacherLabel}
                                          {busyElsewhere ? ' [Docente ocupado]' : ''}
                                        </option>
                                      );
                                    })}
                                  </select>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={
                                    !isManager &&
                                    Boolean(subj && subj.teacherId !== selectedTeacher?.id)
                                  }
                                  onClick={() =>
                                    setEditingCell({ day, blockIndex: block.index })
                                  }
                                  className={`w-full text-left p-2.5 rounded-lg border transition-colors min-h-[64px] flex flex-col justify-between disabled:opacity-75 disabled:cursor-not-allowed ${
                                    subj
                                      ? hasTeacherConflict
                                        ? 'bg-red-50/70 border-red-200 hover:border-red-300'
                                        : 'bg-slate-50/80 border-slate-200/80 hover:border-blue-300 hover:bg-blue-50/40'
                                      : 'bg-white border-dashed border-slate-200 hover:border-slate-300 text-slate-400'
                                  }`}
                                >
                                  {subj ? (
                                    <div className="flex items-start gap-2">
                                      <SubjectSvgIcon
                                        size="xs"
                                        illustrationType={subj.illustrationType}
                                        subjectTitle={subj.name}
                                        courseOrder={selectedCourse.order}
                                        className="mt-0.5"
                                      />
                                      <div className="min-w-0">
                                        <div className="text-xs font-semibold text-slate-900 leading-snug truncate">
                                          {subj.name}
                                        </div>
                                        <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                                          {subj.teacherName}
                                          {hasTeacherConflict ? ' · Choque horario' : ''}
                                        </div>
                                      </div>
                                    </div>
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
