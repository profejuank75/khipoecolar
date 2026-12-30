import React, { useState } from 'react';
import { ArrowLeft, Check, CheckCheck, Clock, FileWarning, UserX } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  AttendanceStatus,
  TeacherProfile,
  UserRole,
  canViewAllAcademicRecords,
} from '../types/education';
import { Avatar } from './Avatar';

const STATUS_META: Record<
  AttendanceStatus,
  { label: string; activeClass: string }
> = {
  presente: {
    label: 'Presente',
    activeClass: 'bg-emerald-700 text-white border-emerald-700',
  },
  atraso: {
    label: 'Atraso',
    activeClass: 'bg-amber-600 text-white border-amber-600',
  },
  justificada: {
    label: 'Falta Justificada',
    activeClass: 'bg-blue-700 text-white border-blue-700',
  },
  injustificada: {
    label: 'Falta Injustificada',
    activeClass: 'bg-red-700 text-white border-red-700',
  },
};

interface AttendanceManagerProps {
  initialCourseId?: string;
  lockedCourseId?: string;
  onBackToMyCourses?: () => void;
  currentTeacher?: TeacherProfile | null;
  activeRole?: UserRole;
}

export const AttendanceManager: React.FC<AttendanceManagerProps> = ({
  initialCourseId,
  lockedCourseId,
  onBackToMyCourses,
  currentTeacher,
  activeRole = 'docente',
}) => {
  const {
    state,
    markAttendance,
    markCourseAllPresent,
    approveJustification,
  } = useSchool();

  const viewAll = canViewAllAcademicRecords(activeRole) || !currentTeacher;
  const allVisibleCourses = viewAll
    ? state.courses
    : state.courses.filter(
        (c) =>
          state.subjects.some(
            (s) => s.teacherId === currentTeacher.id && s.courseId === c.id
          ) ||
          (activeRole === 'tutor' && currentTeacher.tutorCourseId === c.id)
      );
  const lockedCourse = lockedCourseId
    ? allVisibleCourses.find((c) => c.id === lockedCourseId)
    : undefined;
  const visibleCourses = lockedCourse ? [lockedCourse] : allVisibleCourses;
  const isCourseLocked = Boolean(lockedCourse);
  const visibleCourseIds = new Set(visibleCourses.map((c) => c.id));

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

  const [date, setDate] = useState<string>(() => new Date().toISOString().slice(0, 10));

  const courseStudents = state.students.filter(
    (s) => s.courseId === effectiveCourseId
  );

  const pendingJustifications = state.attendance.filter(
    (a) =>
      a.justificationRequest &&
      a.justificationStatus === 'pendiente' &&
      (isCourseLocked
        ? a.courseId === effectiveCourseId
        : viewAll || visibleCourseIds.has(a.courseId))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Control de Asistencia y Justificaciones
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Registra la asistencia diaria por curso. Los cambios notifican al instante a la
            aplicación móvil de padres y alumnos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg tabular-nums"
          />
          <button
            type="button"
            disabled={!effectiveCourseId}
            onClick={() => markCourseAllPresent(effectiveCourseId, date)}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-2 whitespace-nowrap"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Marcar Todos Presentes</span>
          </button>
        </div>
      </div>

      {visibleCourses.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-900">
            Aún no tienes cursos asignados para registrar asistencia
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Cada docente registra asistencia únicamente en los cursos asignados a su carga
            horaria o tutoría. Solicita la asignación a Coordinación o Secretaría.
          </p>
        </div>
      ) : (
        <>
          {/* Course Selector */}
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
                  onClick={() => setCourseId(course.id)}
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

          {/* Pending Parent Justifications */}
          {pendingJustifications.length > 0 && (
            <section className="bg-white border border-amber-200 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-amber-900">
                Solicitudes de Justificación enviadas por Representantes ({pendingJustifications.length})
              </h2>
              <div className="divide-y divide-slate-100">
                {pendingJustifications.map((rec) => {
                  const st = state.students.find((s) => s.id === rec.studentId);
                  const crs = state.courses.find((c) => c.id === rec.courseId);
                  return (
                    <div
                      key={rec.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="text-sm font-medium text-slate-900">
                          {st?.fullName} · {crs?.name} ·{' '}
                          <span className="font-mono text-xs tabular-nums">{rec.date}</span>
                        </div>
                        <p className="text-xs text-slate-600">
                          Motivo del representante: &ldquo;{rec.justificationRequest}&rdquo;
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => approveJustification(rec.id)}
                        className="px-3.5 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap self-start"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Aprobar Justificación</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Attendance List */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="divide-y divide-slate-100">
              {courseStudents.map((student) => {
                const record = state.attendance.find(
                  (r) => r.studentId === student.id && r.date === date
                );
                const currentStatus = record?.status;

                return (
                  <div
                    key={student.id}
                    className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={student.fullName} src={student.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {student.fullName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {student.code} · Rep. {student.guardianName}
                          {record?.note ? ` · ${record.note}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {(
                        [
                          ['presente', Check],
                          ['atraso', Clock],
                          ['justificada', FileWarning],
                          ['injustificada', UserX],
                        ] as [AttendanceStatus, React.ElementType][]
                      ).map(([statusKey, Icon]) => {
                        const active = currentStatus === statusKey;
                        const meta = STATUS_META[statusKey];
                        return (
                          <button
                            key={statusKey}
                            type="button"
                            onClick={() =>
                              markAttendance(effectiveCourseId, student.id, date, statusKey)
                            }
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                              active
                                ? meta.activeClass
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{meta.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
