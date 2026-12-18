import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { TeacherProfile } from '../types/education';
import { CourseSvgCover } from './CourseSvgCover';

interface TeacherCoursesViewProps {
  teacher: TeacherProfile;
  onOpenCourseActivities: (courseId: string, subjectId: string) => void;
  onOpenCourseGrades: (courseId: string, subjectId: string) => void;
  onOpenCourseAttendance: (courseId: string) => void;
  onSwitchToCoordinator: () => void;
}

export const TeacherCoursesView: React.FC<TeacherCoursesViewProps> = ({
  teacher,
  onOpenCourseActivities,
  onOpenCourseGrades,
  onOpenCourseAttendance,
  onSwitchToCoordinator,
}) => {
  const { state } = useSchool();
  const [searchTerm, setSearchTerm] = useState('');
  const [stageFilter, setStageFilter] = useState<
    'all' | 'egb_inicial_media' | 'egb_superior_bgu'
  >('all');

  // Get all subjects assigned to this teacher, ordered from 1.º EGB (order 1) to 3.º BGU (order 13)
  const assignedItems = state.subjects
    .filter((sub) => sub.teacherId === teacher.id)
    .map((sub) => {
      const course = state.courses.find((c) => c.id === sub.courseId);
      return { subject: sub, course };
    })
    .filter((item): item is { subject: typeof item.subject; course: NonNullable<typeof item.course> } =>
      Boolean(item.course)
    )
    .sort((a, b) => a.course.order - b.course.order)
    .filter(({ course }) => {
      if (stageFilter === 'all') return true;
      return course.stage === stageFilter;
    })
    .filter(({ subject, course }) => {
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        subject.name.toLowerCase().includes(q) ||
        course.name.toLowerCase().includes(q) ||
        course.level.toLowerCase().includes(q)
      );
    });

  const totalWeeklyHours = state.subjects
    .filter((s) => s.teacherId === teacher.id)
    .reduce((acc, s) => acc + s.weeklyHours, 0);

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Docente · C.I. <span className="font-mono tabular-nums">{teacher.cedula}</span> ·{' '}
            {assignedItems.length} cursos mostrados ·{' '}
            <span className="font-mono tabular-nums">{totalWeeklyHours} h/semana</span>
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 mt-1">
            Mis Cursos Asignados
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Distribución asignada desde 1.º EGB hasta 3.º BGU (Computación en 1.º–7.º EGB y
            Robótica en 8.º EGB–3.º BGU).
          </p>
        </div>

        {teacher.roles.includes('coordinador') && (
          <button
            type="button"
            onClick={onSwitchToCoordinator}
            className="px-4 py-2 text-xs sm:text-sm font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto"
          >
            Gestionar Carga Horaria (Coordinación)
          </button>
        )}
      </div>

      {/* Search Bar & Stage Segmented Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar curso, grado o asignatura (ej. Robótica, 4.º EGB, 3.º BGU)..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start shrink-0">
          <button
            type="button"
            onClick={() => setStageFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              stageFilter === 'all'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Todos (1.º–3.º BGU)
          </button>
          <button
            type="button"
            onClick={() => setStageFilter('egb_inicial_media')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              stageFilter === 'egb_inicial_media'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Computación (1.º–7.º)
          </button>
          <button
            type="button"
            onClick={() => setStageFilter('egb_superior_bgu')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              stageFilter === 'egb_superior_bgu'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Robótica (8.º–3.º BGU)
          </button>
        </div>
      </div>

      {/* 4-Column Course Cards Grid matching reference layout */}
      {assignedItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900">
            No se encontraron cursos con ese filtro
          </p>
          <p className="text-xs text-slate-500">
            Cambia la búsqueda o asigna cursos desde la vista de Coordinación Académica.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {assignedItems.map(({ subject, course }) => {
            const studentCount = state.students.filter(
              (st) => st.courseId === course.id
            ).length;
            const activityCount = state.activities.filter(
              (a) =>
                a.courseId === course.id &&
                a.subjectId === subject.id &&
                a.periodId === state.activePeriodId
            ).length;

            return (
              <article
                key={subject.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
              >
                <CourseSvgCover
                  illustrationType={subject.illustrationType}
                  courseOrder={course.order}
                  subjectTitle={subject.name}
                  courseLabel={course.name}
                />

                <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="text-xs text-slate-500 tabular-nums">
                    {studentCount} alumnos · {subject.weeklyHours} h/sem · {activityCount}{' '}
                    actividades
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => onOpenCourseActivities(course.id, subject.id)}
                      className="w-full py-2 px-3 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200/80 rounded-lg transition-colors whitespace-nowrap"
                    >
                      Ver actividades
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenCourseGrades(course.id, subject.id)}
                        className="py-1.5 px-2 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md transition-colors whitespace-nowrap"
                      >
                        Libro de Notas
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenCourseAttendance(course.id)}
                        className="py-1.5 px-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
                      >
                        Asistencia
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
