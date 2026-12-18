import React, { useState } from 'react';
import {
  Search,
  Bell,
  MessageSquare,
  BookOpen,
  GraduationCap,
  ClipboardList,
  UserCheck,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Award,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { TeacherProfile } from '../types/education';
import { CourseSvgCover } from './CourseSvgCover';
import { Avatar } from './Avatar';

interface TeacherCoursesViewProps {
  teacher: TeacherProfile;
  onOpenCourseActivities: (courseId: string, subjectId: string) => void;
  onOpenCourseGrades: (courseId: string, subjectId: string) => void;
  onOpenCourseAttendance: (courseId: string) => void;
  onSwitchToCoordinator: () => void;
  onNavigateSection?: (section: string) => void;
}

export const TeacherCoursesView: React.FC<TeacherCoursesViewProps> = ({
  teacher,
  onOpenCourseActivities,
  onOpenCourseGrades,
  onOpenCourseAttendance,
  onSwitchToCoordinator,
  onNavigateSection,
}) => {
  const { state } = useSchool();
  const [searchTerm, setSearchTerm] = useState('');
  const [stageFilter, setStageFilter] = useState<
    'all' | 'egb_inicial_media' | 'egb_superior_bgu'
  >('all');
  const [selectedYear, setSelectedYear] = useState('2026 - 2027');
  const [selectedSchool, setSelectedSchool] = useState('Unidad Educativa Andina del Saber');
  const [currentMonthDate, setCurrentMonthDate] = useState(new Date(2026, 11, 1)); // December 2026

  // Get assigned subjects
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

  // Upcoming events from activities
  const upcomingActivities = state.activities.slice(0, 5).map((act) => {
    const course = state.courses.find((c) => c.id === act.courseId);
    return {
      id: act.id,
      title: act.title,
      courseName: course?.name ?? 'Curso',
      dueDate: act.dueDate,
      type: act.type,
    };
  });

  // Schedule grid hours (40-min blocks matching reference image)
  const timeSlots = [
    { start: '08:00', end: '08:40' },
    { start: '08:40', end: '09:20' },
    { start: '09:20', end: '10:00' },
    { start: '10:00', end: '10:40', recess: 'Receso Escuela (10:00 - 10:40)' },
    { start: '10:40', end: '11:20', recess: 'Receso Colegio (10:40 - 11:20)' },
    { start: '11:20', end: '12:00' },
    { start: '12:00', end: '12:40' },
    { start: '12:40', end: '13:20' },
    { start: '13:20', end: '14:00' },
  ];

  const daysOfWeek = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];

  // Mapping matching reference schedule style
  const getScheduleCell = (day: string, start: string) => {
    if (start === '10:00') return { label: 'RECESO ESCUELA (1.º a 7.º EGB)', recess: true };
    if (start === '10:40') return { label: 'RECESO COLEGIO (8.º EGB a 3.º BGU)', recess: true };
    
    if (day === 'Lunes') {
      if (start === '08:00' || start === '08:40') return { label: '6.º EGB\nINFORMÁTICA', courseId: 'c6', subjectId: 's6' };
      if (start === '09:20' || start === '12:00' || start === '12:40') return { label: '1.º EGB\nCOMPUTACIÓN', courseId: 'c1', subjectId: 's1' };
    }
    if (day === 'Martes') {
      if (start === '08:00' || start === '08:40') return { label: '8.º EGB\nROBÓTICA', courseId: 'c8', subjectId: 's8' };
      if (start === '09:20' || start === '11:20') return { label: '9.º EGB\nROBÓTICA', courseId: 'c9', subjectId: 's9' };
    }
    if (day === 'Miércoles') {
      if (start === '08:00' || start === '08:40') return { label: '7.º EGB\nINFORMÁTICA', courseId: 'c7', subjectId: 's7' };
      if (start === '09:20' || start === '11:20') return { label: '3.º EGB\nINFORMÁTICA', courseId: 'c3', subjectId: 's3' };
    }
    if (day === 'Jueves') {
      if (start === '08:00') return { label: '10.º EGB\nACOMP. INTEGRAL', courseId: 'c10', subjectId: 's10' };
      if (start === '11:20' || start === '12:00') return { label: '2.º BGU\nROBÓTICA', courseId: 'c12', subjectId: 's12' };
    }
    if (day === 'Viernes') {
      if (start === '08:00' || start === '08:40') return { label: '1.º BGU\nROBÓTICA\nCorregir Registro', courseId: 'c11', subjectId: 's11', highlight: true };
      if (start === '11:20' || start === '12:00') return { label: '3.º BGU\nROBÓTICA\nCorregir Registro', courseId: 'c13', subjectId: 's13', highlight: true };
      if (start === '12:40' || start === '13:20' || start === '13:20') return { label: '10.º EGB\nROBÓTICA\nCorregir Registro', courseId: 'c10', subjectId: 's10', highlight: true };
    }
    return null;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Sidebar (Matching reference layout) */}
      <aside className="lg:col-span-3 space-y-5">
        {/* Teacher Profile Card */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-col items-center text-center space-y-3">
            <Avatar name={teacher.fullName} src={teacher.avatarUrl} size="lg" />
            <div className="space-y-1">
              <h2 className="text-base font-display font-bold text-slate-900">
                {teacher.fullName}
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                {teacher.title}
              </p>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px] font-medium mt-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>Cédula: {teacher.cedula}</span>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-slate-100 text-xs">
            <div className="space-y-1">
              <label className="text-slate-500 font-medium">Año Lectivo</label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="2026 - 2027">2026 - 2027</option>
                <option value="2025 - 2026">2025 - 2026</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-slate-500 font-medium">Institución</label>
              <select
                value={selectedSchool}
                onChange={(e) => setSelectedSchool(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 truncate"
              >
                <option value="Unidad Educativa Andina del Saber">Unidad Educativa Andina del Saber</option>
              </select>
            </div>
          </div>
        </div>

        {/* Navigation Sidebar Links */}
        <nav className="bg-white border border-slate-200/90 rounded-2xl p-3 shadow-sm space-y-1">
          <button
            type="button"
            onClick={() => onNavigateSection?.('mis_cursos')}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-white bg-blue-700 shadow-sm transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            <span>Mis Cursos</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection?.('actividades')}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <ClipboardList className="w-4 h-4 text-slate-400" />
            <span>Tareas y Actividades</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection?.('notas')}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <GraduationCap className="w-4 h-4 text-slate-400" />
            <span>Libro de Notas (70%/30%)</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection?.('asistencia')}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <UserCheck className="w-4 h-4 text-slate-400" />
            <span>Control de Asistencia</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection?.('horarios')}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <CalendarIcon className="w-4 h-4 text-slate-400" />
            <span>Horarios de Clases</span>
          </button>
          {teacher.roles.includes('coordinador') && (
            <button
              type="button"
              onClick={onSwitchToCoordinator}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition-colors mt-2"
            >
              <Award className="w-4 h-4 text-indigo-600" />
              <span>Panel Coordinación ({totalWeeklyHours}h)</span>
            </button>
          )}
        </nav>
      </aside>

      {/* Center Column: Search, Course Cards & Weekly Schedule */}
      <section className="lg:col-span-6 space-y-6">
        {/* Top Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white border border-slate-200/90 rounded-2xl p-4 shadow-sm">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar curso, asignatura (ej. Robótica, Computación, 1.º BGU)..."
              className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl self-start">
            <button
              type="button"
              onClick={() => setStageFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                stageFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todos ({state.subjects.filter(s => s.teacherId === teacher.id).length})
            </button>
            <button
              type="button"
              onClick={() => setStageFilter('egb_inicial_media')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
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
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                stageFilter === 'egb_superior_bgu'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Robótica (8.º–3.º)
            </button>
          </div>
        </div>

        {/* Course Cards Grid matching reference */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-bold text-slate-900">
              Cursos Asignados ({assignedItems.length})
            </h3>
            <span className="text-xs text-slate-500 tabular-nums">
              Carga total: {totalWeeklyHours} horas semanales
            </span>
          </div>

          {assignedItems.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
              <p className="text-sm font-medium text-slate-900">
                No se encontraron cursos con ese filtro
              </p>
              <p className="text-xs text-slate-500">
                Cambia la búsqueda o revisa la asignación en Coordinación.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {assignedItems.map(({ subject, course }) => {
                const studentCount = state.students.filter(
                  (st) => st.courseId === course.id
                ).length;

                return (
                  <article
                    key={subject.id}
                    className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col hover:border-slate-300 transition-all shadow-sm"
                  >
                    <CourseSvgCover
                      illustrationType={subject.illustrationType}
                      courseOrder={course.order}
                      subjectTitle={subject.name}
                      courseLabel={course.name}
                    />

                    <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                      <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                        <span>{studentCount} alumnos</span>
                        <span className="font-semibold text-blue-700">{subject.weeklyHours} h/sem</span>
                      </div>

                      <div className="space-y-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onOpenCourseActivities(course.id, subject.id)}
                          className="w-full py-2 px-3 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors whitespace-nowrap"
                        >
                          Ver clases y tareas
                        </button>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenCourseGrades(course.id, subject.id)}
                            className="py-1.5 px-2 text-[11px] font-semibold text-blue-700 bg-blue-50/60 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap text-center"
                          >
                            Libro Notas
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenCourseAttendance(course.id)}
                            className="py-1.5 px-2 text-[11px] font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap text-center"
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

        {/* Weekly Course Schedule matching exact monochrome table reference */}
        <div className="bg-white border border-slate-300 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <h3 className="text-sm font-display font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-700" />
                <span>Horario Docente (40 Minutos por Bloque)</span>
              </h3>
              <p className="text-xs text-slate-500">
                Clic en cualquier hora de clase para abrir el curso y gestionar actividades o notas.
              </p>
            </div>
            <span className="text-xs font-medium px-2.5 py-1 bg-slate-100 text-slate-700 border border-slate-200 rounded-full">
              Periodo Lectivo 2026-2027
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse border border-slate-300">
              <thead>
                <tr className="bg-slate-900 text-white">
                  <th className="p-2.5 font-semibold border border-slate-700 text-center w-28">Hora</th>
                  {daysOfWeek.map((day) => (
                    <th key={day} className="p-2.5 font-semibold border border-slate-700 text-center">
                      {day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {timeSlots.map((slot) => (
                  <tr key={slot.start}>
                    <td className="p-2.5 font-mono text-center font-medium text-slate-700 bg-slate-100 border border-slate-300">
                      {slot.start} - {slot.end}
                    </td>
                    {daysOfWeek.map((day) => {
                      const cell = getScheduleCell(day, slot.start);
                      if (cell?.recess) {
                        return (
                          <td
                            key={day}
                            className="p-2 text-center text-[10px] font-semibold bg-slate-100 text-slate-500 border border-slate-300 italic"
                          >
                            {cell.label}
                          </td>
                        );
                      }

                      return (
                        <td key={day} className="p-1.5 text-center border border-slate-300">
                          {cell ? (
                            <div
                              onClick={() => {
                                if (cell.courseId && cell.subjectId) {
                                  onOpenCourseActivities(cell.courseId, cell.subjectId);
                                }
                              }}
                              className={`p-2 rounded-lg text-[11px] font-medium cursor-pointer transition-colors shadow-2xs whitespace-pre-line text-center ${
                                cell.highlight
                                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-300 font-semibold'
                                  : 'bg-white hover:bg-slate-50 text-slate-800 border border-slate-200'
                              }`}
                              title="Hacer clic para abrir curso"
                            >
                              {cell.label}
                            </div>
                          ) : (
                            <span className="text-slate-300 font-mono">—</span>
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
      </section>

      {/* Right Column: Top Bar Icons, Mini Calendar & Upcoming Events */}
      <aside className="lg:col-span-3 space-y-6">
        {/* Top Header Icons (Bell & Messages) */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 relative transition-colors"
              title="Notificaciones"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500" />
            </button>
            <button
              type="button"
              className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 relative transition-colors"
              title="Mensajes"
            >
              <MessageSquare className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-blue-500" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <Avatar name={teacher.fullName} src={teacher.avatarUrl} size="sm" />
            <span className="text-xs font-semibold text-slate-900 truncate max-w-[100px]">
              {teacher.fullName.split(' ')[0]}
            </span>
          </div>
        </div>

        {/* Interactive Calendar Widget */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-display font-bold text-slate-900">
              Diciembre 2026
            </h4>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentMonthDate(new Date(2026, 10, 1))}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-600"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentMonthDate(new Date(2026, 11, 1))}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-600"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => (
              <span key={d} className="font-semibold text-slate-400 py-1">
                {d}
              </span>
            ))}
            {Array.from({ length: 31 }, (_, i) => {
              const dayNum = i + 1;
              const isToday = dayNum === 18;
              const hasEvent = [5, 12, 18, 20].includes(dayNum);
              return (
                <div
                  key={dayNum}
                  className={`py-1.5 rounded-lg text-xs font-medium relative ${
                    isToday
                      ? 'bg-blue-700 text-white font-bold shadow-xs'
                      : hasEvent
                      ? 'bg-blue-50 text-blue-700 font-semibold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {dayNum}
                  {hasEvent && !isToday && (
                    <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-blue-600" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Upcoming Events / Próximos Eventos */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-display font-bold text-slate-900">
              Próximos Eventos
            </h4>
            <span className="text-[11px] font-medium text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
              Trimestre II
            </span>
          </div>

          <div className="space-y-3">
            {upcomingActivities.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">
                No hay eventos programados.
              </p>
            ) : (
              upcomingActivities.map((ev, idx) => {
                const colors = [
                  'border-l-blue-500 bg-blue-50/40 text-blue-900',
                  'border-l-amber-500 bg-amber-50/40 text-amber-900',
                  'border-l-emerald-500 bg-emerald-50/40 text-emerald-900',
                  'border-l-purple-500 bg-purple-50/40 text-purple-900',
                ];
                return (
                  <div
                    key={ev.id}
                    className={`p-3 rounded-xl border-l-4 border border-slate-200/80 space-y-1 ${colors[idx % colors.length]}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold truncate">{ev.title}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 bg-white/80 rounded">
                        {ev.type}
                      </span>
                    </div>
                    <div className="text-[11px] opacity-80 flex items-center justify-between">
                      <span>{ev.courseName}</span>
                      <span className="font-mono">{ev.dueDate}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
