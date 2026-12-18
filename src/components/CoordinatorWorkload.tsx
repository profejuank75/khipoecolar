import React, { useState } from 'react';
import { CheckCircle2, RefreshCw, UserPlus, BookPlus } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { SubjectIllustrationType } from '../types/education';

export const CoordinatorWorkload: React.FC = () => {
  const {
    state,
    assignSubjectTeacher,
    addTeacher,
    addSubject,
    regenerateCourseSchedule,
  } = useSchool();

  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [teacherFilter, setTeacherFilter] = useState<string>('all');
  const [showAddTeacher, setShowAddTeacher] = useState(false);
  const [showAddAssignment, setShowAddAssignment] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // New teacher form
  const [tCedula, setTCedula] = useState('');
  const [tName, setTName] = useState('');
  const [tSpecialty, setTSpecialty] = useState('');

  // New assignment form
  const [aCourseId, setACourseId] = useState(state.courses[0]?.id ?? '');
  const [aTeacherId, setATeacherId] = useState(state.teachers[0]?.id ?? '');
  const [aSubName, setASubName] = useState('');
  const [aHours, setAHours] = useState(2);

  const orderedCourses = [...state.courses].sort((a, b) => a.order - b.order);

  const filteredSubjects = state.subjects
    .map((sub) => ({
      sub,
      course: state.courses.find((c) => c.id === sub.courseId),
    }))
    .filter((item): item is { sub: typeof item.sub; course: NonNullable<typeof item.course> } =>
      Boolean(item.course)
    )
    .sort((a, b) => a.course.order - b.course.order)
    .filter(({ course, sub }) => {
      if (courseFilter !== 'all' && course.id !== courseFilter) return false;
      if (teacherFilter !== 'all' && sub.teacherId !== teacherFilter) return false;
      return true;
    });

  const handleRegenerateAll = () => {
    for (const c of orderedCourses) {
      regenerateCourseSchedule(c.id);
    }
    setStatusMessage(
      'Horarios regenerados para todos los cursos (1.º EGB a 3.º BGU) conforme a la carga horaria actualizada.'
    );
    setTimeout(() => setStatusMessage(null), 5000);
  };

  const handleAddTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{10}$/.test(tCedula.trim()) || !tName.trim()) return;
    addTeacher({
      cedula: tCedula.trim(),
      password: tCedula.trim(),
      fullName: tName.trim(),
      title: 'Docente de Planta',
      specialty: tSpecialty.trim() || 'Educación General',
      roles: ['docente'],
    });
    setTCedula('');
    setTName('');
    setTSpecialty('');
    setShowAddTeacher(false);
    setStatusMessage('Nuevo docente registrado. Ya puedes asignarle cursos y carga horaria.');
  };

  const handleAddAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    const teacher = state.teachers.find((t) => t.id === aTeacherId);
    if (!teacher || !aSubName.trim() || !aCourseId) return;
    const lower = aSubName.toLowerCase();
    const illustrationType: SubjectIllustrationType = lower.includes('comput')
      ? 'computacion'
      : lower.includes('robot') || lower.includes('mecatr')
        ? 'robotica'
        : lower.includes('mat')
          ? 'matematica'
          : lower.includes('leng')
            ? 'lengua'
            : lower.includes('cienc') || lower.includes('fis') || lower.includes('quim')
              ? 'ciencias'
              : 'general';

    addSubject({
      courseId: aCourseId,
      name: aSubName.trim(),
      shortCode: aSubName.trim().slice(0, 4).toUpperCase(),
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      weeklyHours: Math.max(1, Math.min(10, Number(aHours) || 2)),
      accentColor: '#1d4ed8',
      illustrationType,
    });
    setASubName('');
    setShowAddAssignment(false);
    setStatusMessage(`Asignatura "${aSubName.trim()}" asignada a ${teacher.fullName}.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Coordinación Académica · Gestión de Distributivo Docente
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 mt-1">
            Asignación de Carga Horaria y Cursos
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Iniciando con tus asignaturas base (Computación y Robótica). Usa «Nuevo Docente»
            y «Asignar Materia» conforme vayas escalando la institución.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowAddTeacher((v) => !v)}
            className="px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-2 whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            <span>Nuevo Docente</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddAssignment((v) => !v)}
            className="px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-2 whitespace-nowrap"
          >
            <BookPlus className="w-4 h-4" />
            <span>Asignar Materia</span>
          </button>
          <button
            type="button"
            onClick={handleRegenerateAll}
            className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 inline-flex items-center gap-2 whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Sincronizar Horarios</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-medium text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {showAddTeacher && (
        <form
          onSubmit={handleAddTeacher}
          className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-4 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Cédula (10 dígitos)
            </label>
            <input
              type="text"
              maxLength={10}
              required
              value={tCedula}
              onChange={(e) => setTCedula(e.target.value.replace(/\D/g, ''))}
              placeholder="0601234567"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nombre del Docente
            </label>
            <input
              type="text"
              required
              value={tName}
              onChange={(e) => setTName(e.target.value)}
              placeholder="Lic. Patricia Cevallos"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Especialidad
            </label>
            <input
              type="text"
              value={tSpecialty}
              onChange={(e) => setTSpecialty(e.target.value)}
              placeholder="Inglés / Educación Física"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
            >
              Guardar Docente
            </button>
            <button
              type="button"
              onClick={() => setShowAddTeacher(false)}
              className="px-3 py-2 text-xs text-slate-600"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {showAddAssignment && (
        <form
          onSubmit={handleAddAssignment}
          className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-4 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Curso</label>
            <select
              value={aCourseId}
              onChange={(e) => setACourseId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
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
              Asignatura
            </label>
            <input
              type="text"
              required
              value={aSubName}
              onChange={(e) => setASubName(e.target.value)}
              placeholder="Ej. Robótica Avanzada"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Docente Asignado
            </label>
            <select
              value={aTeacherId}
              onChange={(e) => setATeacherId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {state.teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Horas / Semana
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={aHours}
              onChange={(e) => setAHours(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg tabular-nums"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
            >
              Asignar
            </button>
            <button
              type="button"
              onClick={() => setShowAddAssignment(false)}
              className="px-3 py-2 text-xs text-slate-600"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* Teacher Summary Cards */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">
          Resumen de Carga Horaria por Docente
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {state.teachers.map((tch) => {
            const subs = state.subjects.filter((s) => s.teacherId === tch.id);
            const totalHours = subs.reduce((acc, s) => acc + s.weeklyHours, 0);
            const isSelected = teacherFilter === tch.id;
            return (
              <button
                key={tch.id}
                type="button"
                onClick={() => setTeacherFilter(isSelected ? 'all' : tch.id)}
                className={`text-left p-3.5 rounded-lg border transition-colors space-y-1 ${
                  isSelected
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50/70 text-slate-900 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <div className="text-xs font-semibold truncate">{tch.fullName}</div>
                <div
                  className={`text-[11px] font-mono tabular-nums ${
                    isSelected ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  C.I. {tch.cedula}
                </div>
                <div className="pt-1 flex items-center justify-between text-xs tabular-nums">
                  <span className={isSelected ? 'text-slate-300' : 'text-slate-600'}>
                    {subs.length} cursos
                  </span>
                  <span className="font-mono font-semibold">{totalHours} h/sem</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Distributivo Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/60">
          <div className="text-sm font-semibold text-slate-900">
            Distributivo Completo ({filteredSubjects.length} asignaciones)
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg"
            >
              <option value="all">Todos los cursos (1.º EGB–3.º BGU)</option>
              {orderedCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={teacherFilter}
              onChange={(e) => setTeacherFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg"
            >
              <option value="all">Todos los docentes</option>
              {state.teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4">Curso / Nivel</th>
                <th className="py-2.5 px-4">Asignatura</th>
                <th className="py-2.5 px-4">Docente Asignado</th>
                <th className="py-2.5 px-4 text-right">Horas / Semana</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredSubjects.map(({ sub, course }) => (
                <tr key={sub.id} className="hover:bg-slate-50/60">
                  <td className="py-2.5 px-4">
                    <div className="font-medium text-slate-900">{course.name}</div>
                    <div className="text-xs text-slate-500">{course.level}</div>
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="font-medium text-slate-900">{sub.name}</div>
                    <div className="text-xs font-mono text-slate-400">{sub.shortCode}</div>
                  </td>
                  <td className="py-2.5 px-4">
                    <select
                      value={sub.teacherId}
                      onChange={(e) => assignSubjectTeacher(sub.id, e.target.value)}
                      className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      {state.teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.fullName} ({t.cedula})
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={sub.weeklyHours}
                      onChange={(e) =>
                        assignSubjectTeacher(
                          sub.id,
                          sub.teacherId,
                          Math.max(1, Math.min(10, Number(e.target.value) || 1))
                        )
                      }
                      className="w-16 px-2 py-1 text-right text-xs font-mono border border-slate-200 rounded-md tabular-nums"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
