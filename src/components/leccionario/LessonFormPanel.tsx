import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle2,
  FileText,
  Layers,
  Lock,
  Plus,
  Save,
  Trash2,
  UserX,
  X,
} from 'lucide-react';
import {
  Course,
  DayOfWeek,
  Student,
  Subject,
  TeacherProfile,
} from '../../types/education';
import {
  AttendanceExceptionEntry,
  BehaviorIncidentEntry,
  LeccionarioConfig,
  LessonRecord,
  LessonRegistrationCheck,
  TeacherDocument,
} from '../../types/leccionario';
import { getCourseTimeBlocks } from '../../utils/evaluation';

interface LessonFormPanelProps {
  date: string;
  day: DayOfWeek;
  course: Course;
  subject: Subject;
  primaryBlockIndex: number;
  consecutiveCandidateIndexes: number[];
  existingRecord?: LessonRecord;
  currentTeacher: TeacherProfile;
  titularTeacherName: string;
  studentsInCourse: Student[];
  approvedDocs: TeacherDocument[];
  config: LeccionarioConfig;
  courseWeeklyHomeworkCount: number;
  courseWeeklyMaterialsCount: number;
  holidayLabel?: string;
  restriction?: LessonRegistrationCheck;
  onSave: (record: LessonRecord) => { ok: boolean; error?: string };
  onClose: () => void;
}

export const LessonFormPanel: React.FC<LessonFormPanelProps> = ({
  date,
  day,
  course,
  subject,
  primaryBlockIndex,
  consecutiveCandidateIndexes,
  existingRecord,
  currentTeacher,
  titularTeacherName,
  studentsInCourse,
  approvedDocs,
  config,
  courseWeeklyHomeworkCount,
  courseWeeklyMaterialsCount,
  holidayLabel,
  restriction,
  onSave,
  onClose,
}) => {
  const isLocked = Boolean(restriction && !restriction.allowed);
  const timeBlocks = useMemo(() => getCourseTimeBlocks(course.stage), [course.stage]);
  const [groupConsecutive, setGroupConsecutive] = useState<boolean>(() =>
    existingRecord
      ? existingRecord.blockIndexes.length > 1
      : config.allowConsecutiveGrouping && consecutiveCandidateIndexes.length > 1
  );
  const [topic, setTopic] = useState(existingRecord?.topic ?? '');
  const [linkedDocId, setLinkedDocId] = useState(existingRecord?.linkedDocumentId ?? '');
  const [linkedObjective, setLinkedObjective] = useState(existingRecord?.linkedObjective ?? '');
  const [homeworkText, setHomeworkText] = useState(existingRecord?.homeworkText ?? '');
  const [homeworkDueDate, setHomeworkDueDate] = useState(
    existingRecord?.homeworkDueDate ?? ''
  );
  const [materialText, setMaterialText] = useState(existingRecord?.materialText ?? '');
  const [materialDueDate, setMaterialDueDate] = useState(
    existingRecord?.materialDueDate ?? ''
  );
  const [studentNotice, setStudentNotice] = useState(existingRecord?.studentNotice ?? '');

  // Attendance exceptions only
  const [attendanceExceptions, setAttendanceExceptions] = useState<AttendanceExceptionEntry[]>(
    existingRecord?.attendanceExceptions ?? []
  );
  const [excStudentId, setExcStudentId] = useState(studentsInCourse[0]?.id ?? '');
  const [excType, setExcType] = useState<'ausencia' | 'atraso'>('atraso');
  const [excReason, setExcReason] = useState('');

  // Behavior incidents
  const [behaviorIncidents, setBehaviorIncidents] = useState<BehaviorIncidentEntry[]>(
    existingRecord?.behaviorIncidents ?? []
  );
  const [incStudentId, setIncStudentId] = useState(studentsInCourse[0]?.id ?? '');
  const [incCause, setIncCause] = useState(
    config.convivenciaCauses[0] ?? 'Actividad o tarea pendiente sin justificación'
  );
  const [incIndicator, setIncIndicator] = useState('Seguimiento en aula');
  const [incNote, setIncNote] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedBlocks = useMemo(() => {
    if (groupConsecutive && consecutiveCandidateIndexes.length > 1) {
      return [...consecutiveCandidateIndexes].sort((a, b) => a - b);
    }
    return [primaryBlockIndex];
  }, [groupConsecutive, consecutiveCandidateIndexes, primaryBlockIndex]);

  const timeRange = useMemo(() => {
    const first = timeBlocks.find((b) => b.index === selectedBlocks[0]);
    const last = timeBlocks.find((b) => b.index === selectedBlocks[selectedBlocks.length - 1]);
    if (first && last) return `${first.start} - ${last.end}`;
    return first ? `${first.start} - ${first.end}` : 'Horario asignado';
  }, [timeBlocks, selectedBlocks]);

  const willAddHomework =
    homeworkText.trim().length > 0 && !(existingRecord?.homeworkText?.trim());
  const willAddMaterial =
    materialText.trim().length > 0 && !(existingRecord?.materialText?.trim());
  const homeworkLimitReached =
    willAddHomework && courseWeeklyHomeworkCount >= config.maxHomeworkPerCoursePerWeek;
  const homeworkNearLimit =
    willAddHomework &&
    !homeworkLimitReached &&
    courseWeeklyHomeworkCount + 1 >= config.maxHomeworkPerCoursePerWeek;
  const materialLimitReached =
    willAddMaterial && courseWeeklyMaterialsCount >= config.maxMaterialsPerCoursePerWeek;

  const handleLinkDoc = (docId: string) => {
    setLinkedDocId(docId);
    const found = approvedDocs.find((d) => d.id === docId);
    if (found) {
      const combined = [found.objectivesSummary, found.skillsSummary]
        .filter(Boolean)
        .join(' · ');
      if (combined) setLinkedObjective(combined);
    }
  };

  const handleAddException = () => {
    const st = studentsInCourse.find((s) => s.id === excStudentId);
    if (!st) return;
    if (attendanceExceptions.some((e) => e.studentId === st.id)) {
      setErrorMsg('Este estudiante ya tiene una novedad de asistencia en esta clase.');
      return;
    }
    setErrorMsg(null);
    setAttendanceExceptions((prev) => [
      ...prev,
      {
        studentId: st.id,
        studentName: st.fullName,
        type: excType,
        reason: excReason.trim() || (excType === 'atraso' ? 'Llegada tardía' : 'Ausencia en hora clase'),
      },
    ]);
    setExcReason('');
  };

  const handleAddIncident = () => {
    const st = studentsInCourse.find((s) => s.id === incStudentId);
    if (!st) return;
    setErrorMsg(null);
    setBehaviorIncidents((prev) => [
      ...prev,
      {
        id: `inc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        studentId: st.id,
        studentName: st.fullName,
        indicator: incIndicator.trim() || 'Convivencia',
        cause: incCause,
        note: incNote.trim() || undefined,
      },
    ]);
    setIncNote('');
  };

  const handleSubmit = (status: 'borrador' | 'registrada') => {
    if (isLocked) {
      setErrorMsg(
        restriction?.reason ??
          'El registro de clases no está habilitado fuera del día activo y horario permitido.'
      );
      return;
    }
    if (status === 'registrada' && topic.trim().length < 3) {
      setErrorMsg('Ingresa el tema o actividad desarrollada antes de registrar la clase.');
      return;
    }
    setErrorMsg(null);
    const record: LessonRecord = {
      id:
        existingRecord?.id ??
        `les-${date}-${course.id}-${selectedBlocks[0]}-${Date.now().toString(36)}`,
      date,
      day,
      courseId: course.id,
      subjectId: subject.id,
      blockIndexes: selectedBlocks,
      timeRange,
      titularTeacherId: existingRecord?.titularTeacherId ?? subject.teacherId,
      titularTeacherName: existingRecord?.titularTeacherName ?? titularTeacherName,
      recordedByTeacherId: currentTeacher.id,
      recordedByTeacherName: currentTeacher.fullName,
      isReplacement: existingRecord?.isReplacement ?? false,
      replacementReason: existingRecord?.replacementReason,
      replacementAuthorizedBy: existingRecord?.replacementAuthorizedBy,
      status,
      topic: topic.trim(),
      linkedDocumentId: linkedDocId || undefined,
      linkedObjective: linkedObjective.trim() || undefined,
      homeworkText: homeworkText.trim() || undefined,
      homeworkDueDate: homeworkDueDate || undefined,
      materialText: materialText.trim() || undefined,
      materialDueDate: materialDueDate || undefined,
      studentNotice: studentNotice.trim() || undefined,
      attendanceExceptions,
      behaviorIncidents,
      updatedAt: new Date().toISOString(),
    };
    const res = onSave(record);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'No se pudo guardar el registro de clase.');
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      {/* Header matching institutional navy/slate identity */}
      <div className="bg-slate-900 text-white px-5 py-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
            <span className="font-semibold text-blue-300">
              {existingRecord?.isReplacement ? 'Clase de Reemplazo' : 'Registrar Clase'}
            </span>
            <span>·</span>
            <span>{subject.name}</span>
          </div>
          <h3 className="text-base font-semibold mt-1">
            {course.name} · {day} {date} · <span className="font-mono tabular-nums">{timeRange}</span>
          </h3>
          <p className="text-xs text-slate-300 mt-0.5">
            Titular: {existingRecord?.titularTeacherName ?? titularTeacherName} · Registrado por:{' '}
            {currentTeacher.fullName}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar formulario"
          className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 space-y-5">
        {isLocked && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-start gap-2">
            <Lock className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Registro bloqueado (solo lectura)</p>
              <p className="mt-0.5">{restriction?.reason}</p>
            </div>
          </div>
        )}

        {holidayLabel && (
          <div className="p-3 rounded-lg bg-violet-50 border border-violet-200 text-xs text-violet-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-violet-700 shrink-0" />
            <span>
              <strong>Aviso de calendario institucional:</strong> {holidayLabel}.
            </span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg(null)} className="text-red-700">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {consecutiveCandidateIndexes.length > 1 && (
          <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <Layers className="w-4 h-4 text-blue-700 shrink-0" />
              <span>
                Agrupar los <strong>{consecutiveCandidateIndexes.length} bloques consecutivos</strong>{' '}
                de {subject.name} en un solo registro sin duplicidad ({timeRange}).
              </span>
            </div>
            <input
              type="checkbox"
              checked={groupConsecutive}
              onChange={(e) => setGroupConsecutive(e.target.checked)}
              className="w-4 h-4 accent-blue-700"
            />
          </label>
        )}

        {/* Section 1: Desarrollo de clase */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <BookOpen className="w-3.5 h-3.5 text-blue-700" />
            <span>Desarrollo de Clase</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tema / actividad desarrollada *
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Ej. Actuadores y control de motores paso a paso"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Vincular planificación aprobada (PCA / PUD)
              </label>
              <select
                value={linkedDocId}
                onChange={(e) => handleLinkDoc(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="">Sin documento vinculado</option>
                {approvedDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} (v.{d.version})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Aviso para estudiantes (opcional)
              </label>
              <input
                type="text"
                value={studentNotice}
                onChange={(e) => setStudentNotice(e.target.value)}
                placeholder="Ej. Revisar guía antes de la próxima práctica"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Objetivo, destreza o indicador vinculado
              </label>
              <textarea
                rows={2}
                value={linkedObjective}
                onChange={(e) => setLinkedObjective(e.target.value)}
                placeholder="Se completa automáticamente al elegir un PCA/PUD aprobado o puedes escribirlo aquí."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
              />
            </div>
          </div>

          {/* Homework & Material with live workload guard */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-700">Tarea enviada</label>
                <span
                  className={`text-[11px] font-medium tabular-nums ${
                    courseWeeklyHomeworkCount >= config.maxHomeworkPerCoursePerWeek
                      ? 'text-red-700'
                      : 'text-slate-500'
                  }`}
                >
                  {courseWeeklyHomeworkCount}/{config.maxHomeworkPerCoursePerWeek} en la semana
                </span>
              </div>
              <input
                type="text"
                value={homeworkText}
                onChange={(e) => setHomeworkText(e.target.value)}
                placeholder="Opcional: cuestionario práctico, ejercicios..."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Fecha de entrega de tarea
              </label>
              <input
                type="date"
                value={homeworkDueDate}
                onChange={(e) => setHomeworkDueDate(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-700">Material solicitado</label>
                <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                  {courseWeeklyMaterialsCount}/{config.maxMaterialsPerCoursePerWeek} en la semana
                </span>
              </div>
              <input
                type="text"
                value={materialText}
                onChange={(e) => setMaterialText(e.target.value)}
                placeholder="Opcional: protoboard, cuaderno, bata..."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Fecha para llevar material
              </label>
              <input
                type="date"
                value={materialDueDate}
                onChange={(e) => setMaterialDueDate(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          {(homeworkLimitReached || homeworkNearLimit || materialLimitReached) && (
            <div
              className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                homeworkLimitReached || materialLimitReached
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-blue-50 border-blue-200 text-blue-900'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {homeworkLimitReached
                  ? `Aviso preventivo de carga académica: ${course.name} ya alcanzó el límite anual configurado de ${config.maxHomeworkPerCoursePerWeek} tareas esta semana.`
                  : homeworkNearLimit
                    ? `Aviso de carga: al registrar esta tarea, ${course.name} completará el cupo semanal (${config.maxHomeworkPerCoursePerWeek}).`
                    : ''}
                {materialLimitReached
                  ? ` ${course.name} ya alcanzó el límite de ${config.maxMaterialsPerCoursePerWeek} solicitudes de materiales esta semana.`
                  : ''}
              </span>
            </div>
          )}
        </div>

        {/* Section 2: Attendance exceptions */}
        <div className="space-y-2.5 pt-3 border-t border-slate-200">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <UserX className="w-3.5 h-3.5 text-amber-600" />
              <span>Asistencia · Solo excepciones ({attendanceExceptions.length})</span>
            </div>
            <span className="text-[11px] text-slate-500">
              Los demás estudiantes se consideran presentes.
            </span>
          </div>

          {studentsInCourse.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <select
                value={excStudentId}
                onChange={(e) => setExcStudentId(e.target.value)}
                className="sm:col-span-5 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              >
                {studentsInCourse.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName}
                  </option>
                ))}
              </select>
              <select
                value={excType}
                onChange={(e) => setExcType(e.target.value as 'ausencia' | 'atraso')}
                className="sm:col-span-2 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              >
                <option value="atraso">Atraso</option>
                <option value="ausencia">Ausencia</option>
              </select>
              <input
                type="text"
                value={excReason}
                onChange={(e) => setExcReason(e.target.value)}
                placeholder="Motivo u observación"
                className="sm:col-span-4 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
              />
              <button
                type="button"
                onClick={handleAddException}
                className="sm:col-span-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 inline-flex items-center justify-center"
                title="Agregar excepción"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <p className="text-xs text-slate-500 italic">
              No hay estudiantes matriculados en este curso todavía.
            </p>
          )}

          {attendanceExceptions.length > 0 && (
            <div className="space-y-1.5">
              {attendanceExceptions.map((exc) => (
                <div
                  key={exc.studentId}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-amber-50/60 border border-amber-200 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-slate-900">{exc.studentName}</span> ·{' '}
                    <span className="font-semibold text-amber-800 uppercase">{exc.type}</span> ·{' '}
                    <span className="text-slate-600">{exc.reason}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setAttendanceExceptions((prev) =>
                        prev.filter((e) => e.studentId !== exc.studentId)
                      )
                    }
                    className="text-slate-400 hover:text-red-600"
                    aria-label="Quitar excepción"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Section 3: Behavior incidents */}
        <div className="space-y-2.5 pt-3 border-t border-slate-200">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <FileText className="w-3.5 h-3.5 text-slate-600" />
            <span>Incidencias y Convivencia ({behaviorIncidents.length})</span>
          </div>

          {studentsInCourse.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <select
                value={incStudentId}
                onChange={(e) => setIncStudentId(e.target.value)}
                className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              >
                {studentsInCourse.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName}
                  </option>
                ))}
              </select>
              <select
                value={incCause}
                onChange={(e) => setIncCause(e.target.value)}
                className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              >
                {config.convivenciaCauses.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={incNote}
                onChange={(e) => setIncNote(e.target.value)}
                placeholder="Contexto breve"
                className="sm:col-span-3 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
              />
              <button
                type="button"
                onClick={handleAddIncident}
                className="sm:col-span-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 inline-flex items-center justify-center"
                title="Registrar incidencia"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {behaviorIncidents.length > 0 && (
            <div className="space-y-1.5">
              {behaviorIncidents.map((inc) => (
                <div
                  key={inc.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-slate-900">{inc.studentName}</span> ·{' '}
                    <span className="text-slate-700">{inc.cause}</span>
                    {inc.note && <span className="text-slate-500"> — {inc.note}</span>}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setBehaviorIncidents((prev) => prev.filter((i) => i.id !== inc.id))
                    }
                    className="text-slate-400 hover:text-red-600"
                    aria-label="Quitar incidencia"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <label className="text-[11px] text-slate-500">Indicador predeterminado:</label>
            <input
              type="text"
              value={incIndicator}
              onChange={(e) => setIncIndicator(e.target.value)}
              className="px-2 py-0.5 text-[11px] border border-slate-200 rounded bg-white w-44"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
          <button
            type="button"
            disabled={isLocked}
            onClick={() => handleSubmit('borrador')}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg inline-flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Guardar borrador</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              {isLocked ? 'Cerrar' : 'Cancelar'}
            </button>
            <button
              type="button"
              disabled={isLocked}
              onClick={() => handleSubmit('registrada')}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{existingRecord?.status === 'registrada' ? 'Actualizar registro' : 'Registrar clase'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
