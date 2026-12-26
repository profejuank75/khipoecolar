import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Lock,
  Repeat,
  ShieldCheck,
} from 'lucide-react';
import {
  Course,
  ScheduleSlot,
  Subject,
  TeacherProfile,
} from '../../types/education';
import {
  LeccionarioConfig,
  LessonRecord,
  checkLessonRegistrationRestriction,
  getDayOfWeekFromISO,
  getLocalTodayISO,
} from '../../types/leccionario';
import { getCourseTimeBlocks } from '../../utils/evaluation';

interface ReplacementFlowPanelProps {
  courses: Course[];
  subjects: Subject[];
  teachers: TeacherProfile[];
  schedule: ScheduleSlot[];
  lessons: LessonRecord[];
  currentTeacher: TeacherProfile;
  config: LeccionarioConfig;
  institutionalHolidayMap: Map<string, string>;
  now: Date;
  onSaveReplacement: (record: LessonRecord) => { ok: boolean; error?: string };
}

export const ReplacementFlowPanel: React.FC<ReplacementFlowPanelProps> = ({
  courses,
  subjects,
  teachers,
  schedule,
  lessons,
  currentTeacher,
  config,
  institutionalHolidayMap,
  now,
  onSaveReplacement,
}) => {
  const orderedCourses = useMemo(
    () => [...courses].sort((a, b) => a.order - b.order),
    [courses]
  );
  const [date, setDate] = useState(() => getLocalTodayISO());
  const [courseId, setCourseId] = useState(orderedCourses[0]?.id ?? '');
  const [blockIndex, setBlockIndex] = useState<number>(0);
  const [subjectId, setSubjectId] = useState<string>('');
  const [titularTeacherId, setTitularTeacherId] = useState<string>('');
  const [reason, setReason] = useState('Licencia médica / permiso autorizado');
  const [authorizedBy, setAuthorizedBy] = useState('Coordinación Académica');
  const [topic, setTopic] = useState('');
  const [studentNotice, setStudentNotice] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const day = getDayOfWeekFromISO(date);
  const selectedCourse = orderedCourses.find((c) => c.id === courseId) ?? orderedCourses[0];
  const timeBlocks = useMemo(
    () =>
      selectedCourse
        ? getCourseTimeBlocks(selectedCourse.stage).filter((b) => b.kind === 'class')
        : [],
    [selectedCourse]
  );

  const slotsForCourseDay = useMemo(
    () => schedule.filter((s) => s.courseId === courseId && s.day === day),
    [schedule, courseId, day]
  );

  const matchedSlot = slotsForCourseDay.find((s) => s.blockIndex === blockIndex);
  const courseSubjects = useMemo(
    () => subjects.filter((s) => s.courseId === courseId),
    [subjects, courseId]
  );

  const effectiveSubjectId =
    matchedSlot?.subjectId ?? (courseSubjects.some((s) => s.id === subjectId) ? subjectId : courseSubjects[0]?.id ?? '');
  const effectiveSubject = subjects.find((s) => s.id === effectiveSubjectId);
  const effectiveTitularId = effectiveSubject?.teacherId ?? titularTeacherId;
  const titularTeacher = teachers.find((t) => t.id === effectiveTitularId);

  const duplicateExists = useMemo(
    () =>
      lessons.find(
        (l) =>
          l.date === date &&
          l.courseId === courseId &&
          l.blockIndexes.includes(blockIndex)
      ),
    [lessons, date, courseId, blockIndex]
  );

  const replacementHistory = useMemo(
    () =>
      lessons
        .filter((l) => l.isReplacement)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [lessons]
  );

  const activeTimeBlock = timeBlocks.find((b) => b.index === blockIndex) ?? timeBlocks[0];
  const restriction = useMemo(
    () =>
      checkLessonRegistrationRestriction(
        date,
        config,
        institutionalHolidayMap.get(date),
        now
      ),
    [date, config, institutionalHolidayMap, now]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!restriction.allowed) {
      setFeedback({
        type: 'err',
        text:
          restriction.reason ??
          'No está permitido registrar reemplazos fuera del día activo y horario establecido.',
      });
      return;
    }
    if (!selectedCourse || !effectiveSubject) {
      setFeedback({ type: 'err', text: 'Selecciona un curso y una asignatura válida.' });
      return;
    }
    if (topic.trim().length < 3) {
      setFeedback({
        type: 'err',
        text: 'Describe brevemente la actividad desarrollada durante el reemplazo.',
      });
      return;
    }
    const record: LessonRecord = {
      id: `rep-${date}-${selectedCourse.id}-${blockIndex}-${Date.now().toString(36)}`,
      date,
      day,
      courseId: selectedCourse.id,
      subjectId: effectiveSubject.id,
      blockIndexes: [activeTimeBlock?.index ?? blockIndex],
      timeRange: activeTimeBlock
        ? `${activeTimeBlock.start} - ${activeTimeBlock.end}`
        : `Bloque ${blockIndex + 1}`,
      titularTeacherId: titularTeacher?.id ?? effectiveSubject.teacherId,
      titularTeacherName: titularTeacher?.fullName ?? effectiveSubject.teacherName,
      recordedByTeacherId: currentTeacher.id,
      recordedByTeacherName: currentTeacher.fullName,
      isReplacement: true,
      replacementReason: reason.trim() || 'Cobertura de clase',
      replacementAuthorizedBy: authorizedBy.trim() || undefined,
      status: 'registrada',
      topic: topic.trim(),
      studentNotice: studentNotice.trim() || undefined,
      attendanceExceptions: [],
      behaviorIncidents: [],
      updatedAt: new Date().toISOString(),
    };
    const res = onSaveReplacement(record);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error ?? 'No se pudo registrar el reemplazo.' });
      return;
    }
    setTopic('');
    setStudentNotice('');
    setFeedback({
      type: 'ok',
      text: `Reemplazo registrado correctamente para ${selectedCourse.name} (${record.timeRange}).`,
    });
  };

  return (
    <div className="space-y-5">
      {/* 3-step visual strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {[
          { step: '1. Seleccionar', desc: 'Curso, fecha y bloque horario del día.' },
          { step: '2. Identificar', desc: 'Docente titular, reemplazante, motivo y autorización.' },
          { step: '3. Registrar', desc: 'Actividad realizada sin duplicar el bloque.' },
        ].map((item, idx) => (
          <div
            key={item.step}
            className="bg-white border border-slate-200 rounded-xl p-4 flex items-start justify-between gap-2"
          >
            <div>
              <div className="text-xs font-semibold text-blue-700">{item.step}</div>
              <p className="text-xs text-slate-600 mt-1">{item.desc}</p>
            </div>
            {idx < 2 && <ArrowRight className="w-4 h-4 text-slate-300 hidden md:block mt-0.5" />}
          </div>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Repeat className="w-4 h-4 text-blue-700" />
          <h3 className="text-sm font-semibold text-slate-900">
            Registro de Clase de Reemplazo
          </h3>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Fecha</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Curso</label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {orderedCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Bloque horario ({day})
            </label>
            <select
              value={blockIndex}
              onChange={(e) => setBlockIndex(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {timeBlocks.map((b) => {
                const slot = slotsForCourseDay.find((s) => s.blockIndex === b.index);
                const sub = slot ? subjects.find((s) => s.id === slot.subjectId) : undefined;
                return (
                  <option key={b.index} value={b.index}>
                    {b.label} ({b.start}–{b.end}){sub ? ` · ${sub.name}` : ''}
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {!restriction.allowed && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-start gap-2">
            <Lock className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            <div>
              <p className="font-semibold">Registro de reemplazo bloqueado</p>
              <p className="mt-0.5">{restriction.reason}</p>
            </div>
          </div>
        )}

        {duplicateExists && (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>
              <strong>Regla de integridad:</strong> este bloque ya tiene un registro de{' '}
              <strong>{duplicateExists.recordedByTeacherName}</strong>. El sistema evita un segundo
              registro duplicado para la misma hora.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Asignatura</label>
            <select
              value={effectiveSubjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              disabled={Boolean(matchedSlot)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg disabled:bg-slate-50"
            >
              {courseSubjects.length === 0 ? (
                <option value="">Sin asignaturas asignadas</option>
              ) : (
                courseSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — {s.teacherName}
                  </option>
                ))
              )}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Docente titular / Reemplazante
            </label>
            <div className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700">
              Titular: <strong>{titularTeacher?.fullName ?? effectiveSubject?.teacherName ?? 'Por definir'}</strong>{' '}
              · Cubre: <strong>{currentTeacher.fullName}</strong>
            </div>
            {!effectiveSubject?.teacherId && (
              <select
                value={titularTeacherId}
                onChange={(e) => setTitularTeacherId(e.target.value)}
                className="w-full mt-2 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              >
                <option value="">Seleccionar titular</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Motivo del reemplazo
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Autorizado por
            </label>
            <input
              type="text"
              value={authorizedBy}
              onChange={(e) => setAuthorizedBy(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Actividad desarrollada y novedades *
            </label>
            <textarea
              rows={2}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Ej. Taller dirigido de ejercicios en el cuaderno y revisión de pendientes."
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg resize-none"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Aviso o indicación para el docente titular (opcional)
            </label>
            <input
              type="text"
              value={studentNotice}
              onChange={(e) => setStudentNotice(e.target.value)}
              placeholder="Ej. Quedó pendiente el ejercicio 4 para la siguiente clase."
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-200">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Mantiene historial de titular y reemplazante sin duplicar el bloque.</span>
          </div>
          <button
            type="submit"
            disabled={Boolean(duplicateExists) || !effectiveSubject || !restriction.allowed}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg"
          >
            Registrar reemplazo
          </button>
        </div>
      </form>

      {/* Replacement History */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h4 className="text-sm font-semibold text-slate-900 mb-3">
          Historial de Reemplazos ({replacementHistory.length})
        </h4>
        {replacementHistory.length === 0 ? (
          <p className="text-xs text-slate-500">
            Aún no hay reemplazos registrados. Cuando cubras una clase aparecerá aquí con su
            trazabilidad completa.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Fecha / Hora</th>
                  <th className="py-2 pr-3 font-medium">Curso / Materia</th>
                  <th className="py-2 pr-3 font-medium">Titular</th>
                  <th className="py-2 pr-3 font-medium">Reemplazante</th>
                  <th className="py-2 font-medium">Motivo / Actividad</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {replacementHistory.map((item) => {
                  const c = courses.find((cr) => cr.id === item.courseId);
                  const s = subjects.find((sb) => sb.id === item.subjectId);
                  return (
                    <tr key={item.id}>
                      <td className="py-2.5 pr-3 font-mono tabular-nums whitespace-nowrap">
                        {item.date} · {item.timeRange}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-slate-900">{c?.name ?? item.courseId}</div>
                        <div className="text-slate-500">{s?.name ?? 'Asignatura'}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700">{item.titularTeacherName}</td>
                      <td className="py-2.5 pr-3 text-blue-700 font-medium">
                        {item.recordedByTeacherName}
                      </td>
                      <td className="py-2.5 text-slate-600">
                        <div>{item.topic}</div>
                        {item.replacementReason && (
                          <div className="text-[11px] text-slate-500">
                            {item.replacementReason}
                            {item.replacementAuthorizedBy
                              ? ` · Aut.: ${item.replacementAuthorizedBy}`
                              : ''}
                          </div>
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
    </div>
  );
};
