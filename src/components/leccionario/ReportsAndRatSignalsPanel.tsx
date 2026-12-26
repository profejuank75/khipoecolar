import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Download,
  Eye,
  Plus,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  Activity,
  Course,
  EarlyAlertPrefill,
  GradeEntry,
  ScheduleSlot,
  Student,
  Subject,
  TeacherProfile,
  UserRole,
  isManagementRole,
} from '../../types/education';
import {
  CLASSROOM_VISIT_STATUS_LABELS,
  ClassroomVisit,
  ClassroomVisitStatus,
  LeccionarioConfig,
  LessonRecord,
  TeacherDocument,
  getDayOfWeekFromISO,
} from '../../types/leccionario';
import { downloadCsvFile } from '../../hooks/useLeccionario';

interface ReportsPanelProps {
  lessons: LessonRecord[];
  documents: TeacherDocument[];
  visits: ClassroomVisit[];
  schedule: ScheduleSlot[];
  courses: Course[];
  subjects: Subject[];
  teachers: TeacherProfile[];
  currentTeacher: TeacherProfile;
  activeRole: UserRole;
  onSaveVisit: (visit: ClassroomVisit) => void;
  onDeleteVisit: (visitId: string) => void;
}

export const ReportsPanel: React.FC<ReportsPanelProps> = ({
  lessons,
  documents,
  visits,
  schedule,
  courses,
  subjects,
  teachers,
  currentTeacher,
  activeRole,
  onSaveVisit,
  onDeleteVisit,
}) => {
  const isManager = isManagementRole(activeRole);
  const [courseFilter, setCourseFilter] = useState('all');
  const [showVisitForm, setShowVisitForm] = useState(false);
  const [vDate, setVDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [vCourseId, setVCourseId] = useState(courses[0]?.id ?? '');
  const [vSubjectId, setVSubjectId] = useState('');
  const [vBlockIndex, setVBlockIndex] = useState(0);
  const [vNotes, setVNotes] = useState('');

  const scopedLessons = useMemo(() => {
    return lessons.filter((l) => {
      if (!isManager && l.titularTeacherId !== currentTeacher.id && l.recordedByTeacherId !== currentTeacher.id) {
        return false;
      }
      if (courseFilter !== 'all' && l.courseId !== courseFilter) return false;
      return true;
    });
  }, [lessons, isManager, currentTeacher.id, courseFilter]);

  const scopedSchedule = useMemo(() => {
    const teacherSubjectIds = new Set(
      subjects.filter((s) => s.teacherId === currentTeacher.id).map((s) => s.id)
    );
    return schedule.filter((sl) => {
      if (!isManager && !teacherSubjectIds.has(sl.subjectId)) return false;
      if (courseFilter !== 'all' && sl.courseId !== courseFilter) return false;
      return true;
    });
  }, [schedule, subjects, isManager, currentTeacher.id, courseFilter]);

  const scopedVisits = useMemo(() => {
    return visits.filter((v) => {
      if (!isManager && v.teacherId !== currentTeacher.id) return false;
      if (courseFilter !== 'all' && v.courseId !== courseFilter) return false;
      return true;
    });
  }, [visits, isManager, currentTeacher.id, courseFilter]);

  const registeredCount = scopedLessons.filter((l) => l.status === 'registrada').length;
  const totalScheduled = scopedSchedule.length;
  const pendingEstimate = Math.max(0, totalScheduled - registeredCount);
  const replacementCount = scopedLessons.filter((l) => l.isReplacement).length;
  const totalExceptions = scopedLessons.reduce(
    (sum, l) => sum + l.attendanceExceptions.length,
    0
  );
  const totalIncidents = scopedLessons.reduce(
    (sum, l) => sum + l.behaviorIncidents.length,
    0
  );
  const totalHomework = scopedLessons.filter((l) => Boolean(l.homeworkText?.trim())).length;
  const approvedDocsCount = documents.filter(
    (d) => !d.isConfidential && d.status === 'aprobado'
  ).length;
  const pendingDocsCount = documents.filter(
    (d) => !d.isConfidential && d.status !== 'aprobado'
  ).length;

  const handleExportCsv = () => {
    downloadCsvFile(
      `reporte_leccionario_${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Fecha',
        'Día',
        'Hora',
        'Curso',
        'Asignatura',
        'Titular',
        'Registrado por',
        'Reemplazo',
        'Estado',
        'Tema',
        'Tarea',
        'Excepciones Asistencia',
        'Incidencias',
      ],
      scopedLessons.map((l) => {
        const c = courses.find((cr) => cr.id === l.courseId);
        const s = subjects.find((sb) => sb.id === l.subjectId);
        return [
          l.date,
          l.day,
          l.timeRange,
          c?.name ?? l.courseId,
          s?.name ?? l.subjectId,
          l.titularTeacherName,
          l.recordedByTeacherName,
          l.isReplacement ? 'SI' : 'NO',
          l.status,
          l.topic,
          l.homeworkText ?? '',
          String(l.attendanceExceptions.length),
          String(l.behaviorIncidents.length),
        ];
      })
    );
  };

  const handleCreateVisit = (e: React.FormEvent) => {
    e.preventDefault();
    const courseSubjects = subjects.filter((s) => s.courseId === vCourseId);
    const chosenSub =
      courseSubjects.find((s) => s.id === vSubjectId) ?? courseSubjects[0];
    if (!chosenSub) return;
    const teacher = teachers.find((t) => t.id === chosenSub.teacherId);
    onSaveVisit({
      id: `vis-${Date.now().toString(36)}`,
      date: vDate,
      day: getDayOfWeekFromISO(vDate),
      blockIndex: vBlockIndex,
      courseId: vCourseId,
      subjectId: chosenSub.id,
      teacherId: chosenSub.teacherId,
      teacherName: teacher?.fullName ?? chosenSub.teacherName,
      observerName: currentTeacher.fullName,
      status: 'programada',
      notes: vNotes.trim() || undefined,
    });
    setVNotes('');
    setShowVisitForm(false);
  };

  const courseSubjectsForVisit = subjects.filter((s) => s.courseId === vCourseId);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
          >
            <option value="all">
              {isManager ? 'Todos los cursos' : 'Todos mis cursos'}
            </option>
            {courses
              .slice()
              .sort((a, b) => a.order - b.order)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
          <span className="text-xs text-slate-500">
            Alcance: <strong>{isManager ? 'Institucional' : 'Docente'}</strong>
          </span>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Exportar CSV (Excel)</span>
        </button>
      </div>

      {/* 3 big counters matching reference report style */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-slate-100 border border-slate-200 rounded-xl p-4">
          <div className="text-2xl font-bold text-slate-900 tabular-nums">{totalScheduled}</div>
          <div className="text-xs text-slate-600 mt-0.5">Horas programadas</div>
        </div>
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
          <div className="text-2xl font-bold text-emerald-800 tabular-nums">{registeredCount}</div>
          <div className="text-xs text-emerald-700 mt-0.5">Registradas</div>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <div className="text-2xl font-bold text-amber-800 tabular-nums">{pendingEstimate}</div>
          <div className="text-xs text-amber-700 mt-0.5">Pendientes</div>
        </div>
      </div>

      {/* 4 categories */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4 border-l-4 border-l-blue-700">
          <h4 className="text-sm font-semibold text-slate-900">Leccionario</h4>
          <p className="text-xs text-slate-600 mt-1 tabular-nums">
            {replacementCount} reemplazo(s) · {totalHomework} tarea(s) · {totalExceptions}{' '}
            excepción(es) de asistencia · {totalIncidents} incidencia(s).
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 border-l-4 border-l-emerald-600">
          <h4 className="text-sm font-semibold text-slate-900">Tutorías</h4>
          <p className="text-xs text-slate-600 mt-1">
            {currentTeacher.tutorCourseId
              ? `Tutor asignado: ${
                  courses.find((c) => c.id === currentTeacher.tutorCourseId)?.name ?? 'Curso'
                }.`
              : isManager
                ? 'Seguimiento consolidado de novedades por curso.'
                : 'Sin tutoría de curso asignada.'}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 border-l-4 border-l-violet-600">
          <h4 className="text-sm font-semibold text-slate-900">Visitas áulicas</h4>
          <p className="text-xs text-slate-600 mt-1 tabular-nums">
            {scopedVisits.length} programada(s) ·{' '}
            {scopedVisits.filter((v) => v.status === 'verificada').length} verificada(s).
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 border-l-4 border-l-slate-700">
          <h4 className="text-sm font-semibold text-slate-900">Planificación</h4>
          <p className="text-xs text-slate-600 mt-1 tabular-nums">
            {approvedDocsCount} aprobada(s) · {pendingDocsCount} en revisión o borrador.
          </p>
        </div>
      </div>

      {/* Classroom Visits Manager */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-violet-700" />
            <h4 className="text-sm font-semibold text-slate-900">Agenda de Visitas Áulicas</h4>
          </div>
          {isManager && (
            <button
              type="button"
              onClick={() => setShowVisitForm((v) => !v)}
              className="px-3 py-1.5 text-xs font-medium text-violet-700 bg-violet-50 border border-violet-200 rounded-lg hover:bg-violet-100 inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Programar visita</span>
            </button>
          )}
        </div>

        {showVisitForm && isManager && (
          <form
            onSubmit={handleCreateVisit}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200"
          >
            <input
              type="date"
              value={vDate}
              onChange={(e) => setVDate(e.target.value)}
              className="sm:col-span-3 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
            />
            <select
              value={vCourseId}
              onChange={(e) => setVCourseId(e.target.value)}
              className="sm:col-span-3 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={vSubjectId}
              onChange={(e) => setVSubjectId(e.target.value)}
              className="sm:col-span-3 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
            >
              {courseSubjectsForVisit.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              value={vBlockIndex}
              onChange={(e) => setVBlockIndex(Number(e.target.value))}
              className="sm:col-span-3 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
            >
              {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((idx) => (
                <option key={idx} value={idx}>
                  Hora {idx + 1}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={vNotes}
              onChange={(e) => setVNotes(e.target.value)}
              placeholder="Propósito u observación de la visita áulica"
              className="sm:col-span-9 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
            />
            <button
              type="submit"
              className="sm:col-span-3 px-3 py-1.5 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-lg"
            >
              Guardar visita
            </button>
          </form>
        )}

        {scopedVisits.length === 0 ? (
          <p className="text-xs text-slate-500">
            No hay visitas áulicas programadas para el filtro seleccionado.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {scopedVisits.map((v) => {
              const c = courses.find((cr) => cr.id === v.courseId);
              const s = subjects.find((sb) => sb.id === v.subjectId);
              return (
                <div
                  key={v.id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-mono text-slate-500">{v.date}</span> ·{' '}
                    <strong className="text-slate-900">{c?.name ?? v.courseId}</strong> ·{' '}
                    <span>{s?.name ?? 'Materia'}</span> ·{' '}
                    <span className="text-slate-600">Docente: {v.teacherName}</span>
                    {v.notes && <div className="text-[11px] text-slate-500">{v.notes}</div>}
                  </div>
                  <div className="flex items-center gap-2">
                    {isManager ? (
                      <>
                        <select
                          value={v.status}
                          onChange={(e) =>
                            onSaveVisit({
                              ...v,
                              status: e.target.value as ClassroomVisitStatus,
                            })
                          }
                          className="px-2 py-1 text-[11px] bg-violet-50 border border-violet-200 text-violet-900 rounded"
                        >
                          {Object.entries(CLASSROOM_VISIT_STATUS_LABELS).map(([k, lbl]) => (
                            <option key={k} value={k}>
                              {lbl}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => onDeleteVisit(v.id)}
                          className="text-slate-400 hover:text-red-600"
                          title="Eliminar visita"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <span className="px-2 py-0.5 text-[11px] bg-violet-50 border border-violet-200 text-violet-800 rounded">
                        {CLASSROOM_VISIT_STATUS_LABELS[v.status]}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

interface RatSignalsPanelProps {
  lessons: LessonRecord[];
  students: Student[];
  courses: Course[];
  subjects: Subject[];
  activities: Activity[];
  grades: GradeEntry[];
  activePeriodId: string;
  passingScore: number;
  config: LeccionarioConfig;
  onActivateEarlyAlert?: (prefill: EarlyAlertPrefill) => void;
}

export const RatSignalsPanel: React.FC<RatSignalsPanelProps> = ({
  lessons,
  students,
  courses,
  subjects,
  activities,
  grades,
  activePeriodId,
  passingScore,
  config,
  onActivateEarlyAlert,
}) => {
  const signals = useMemo(() => {
    const map = new Map<
      string,
      {
        student: Student;
        courseName: string;
        absences: number;
        incidents: number;
        lowScores: { subjectId: string; subjectName: string; score: number; activityId?: string; activityTitle?: string }[];
      }
    >();

    const ensure = (st: Student) => {
      let item = map.get(st.id);
      if (!item) {
        item = {
          student: st,
          courseName: courses.find((c) => c.id === st.courseId)?.name ?? 'Curso',
          absences: 0,
          incidents: 0,
          lowScores: [],
        };
        map.set(st.id, item);
      }
      return item;
    };

    for (const l of lessons) {
      for (const exc of l.attendanceExceptions) {
        const st = students.find((s) => s.id === exc.studentId);
        if (st) ensure(st).absences += 1;
      }
      for (const inc of l.behaviorIncidents) {
        const st = students.find((s) => s.id === inc.studentId);
        if (st) ensure(st).incidents += 1;
      }
    }

    for (const g of grades) {
      if (g.score === null || g.score >= passingScore) continue;
      const st = students.find((s) => s.id === g.studentId);
      const act = activities.find((a) => a.id === g.activityId);
      if (!st || !act || act.periodId !== activePeriodId) continue;
      const sub = subjects.find((s) => s.id === act.subjectId);
      ensure(st).lowScores.push({
        subjectId: act.subjectId,
        subjectName: sub?.name ?? 'Materia',
        score: g.score,
        activityId: act.id,
        activityTitle: act.title,
      });
    }

    return [...map.values()].filter(
      (x) =>
        x.absences >= config.ratAlertAbsenceThreshold ||
        x.incidents >= config.ratAlertIncidentThreshold ||
        x.lowScores.length > 0
    );
  }, [
    lessons,
    students,
    courses,
    subjects,
    activities,
    grades,
    activePeriodId,
    passingScore,
    config,
  ]);

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xl bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold text-blue-300 uppercase tracking-wider">
            RAT · Motor de Señales
          </div>
          <h3 className="text-sm font-semibold mt-0.5">
            Revisión humana → expediente → intervención → evidencias
          </h3>
          <p className="text-xs text-slate-300 mt-1">
            Cruza asistencia, convivencia y calificaciones bajo {passingScore.toFixed(2)} según el
            MIEE. No genera sanciones automáticas.
          </p>
        </div>
        <div className="text-right shrink-0">
          <div className="text-2xl font-bold tabular-nums">{signals.length}</div>
          <div className="text-[11px] text-slate-300">señal(es) para revisión</div>
        </div>
      </div>

      {signals.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
          No se detectan señales combinadas de riesgo con los umbrales actuales (≥{' '}
          {config.ratAlertAbsenceThreshold} ausencia(s)/atraso(s), ≥{' '}
          {config.ratAlertIncidentThreshold} incidencia(s) o nota &lt; {passingScore.toFixed(2)}).
        </div>
      ) : (
        <div className="space-y-2.5">
          {signals.map((sig) => {
            const firstLow = sig.lowScores[0];
            const fallbackSubject = subjects.find((s) => s.courseId === sig.student.courseId);
            return (
              <div
                key={sig.student.id}
                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {sig.student.fullName}
                    </div>
                    <div className="text-xs text-slate-500">{sig.courseName}</div>
                    <div className="flex flex-wrap gap-2 mt-1.5 text-[11px]">
                      {sig.absences > 0 && (
                        <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                          {sig.absences} novedad(es) asistencia
                        </span>
                      )}
                      {sig.incidents > 0 && (
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                          {sig.incidents} incidencia(s) convivencia
                        </span>
                      )}
                      {sig.lowScores.length > 0 && (
                        <span className="px-2 py-0.5 rounded bg-red-50 text-red-800 border border-red-200">
                          {sig.lowScores.length} nota(s) &lt; {passingScore.toFixed(2)} (mín.{' '}
                          {Math.min(...sig.lowScores.map((s) => s.score)).toFixed(2)})
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {onActivateEarlyAlert && (firstLow || fallbackSubject) && (
                  <button
                    type="button"
                    onClick={() =>
                      onActivateEarlyAlert({
                        studentId: sig.student.id,
                        courseId: sig.student.courseId,
                        subjectId: firstLow?.subjectId ?? fallbackSubject!.id,
                        periodId: activePeriodId,
                        activityId: firstLow?.activityId,
                        activityTitle: firstLow?.activityTitle,
                        initialScore: firstLow?.score ?? passingScore - 0.5,
                        moment: 'formativa_continua',
                        evalOrigin: 'formativa',
                      })
                    }
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg inline-flex items-center gap-1.5 shrink-0"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Abrir expediente RAT</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
