import React, { useState } from 'react';
import { Pencil, Plus, Search, Smartphone, UserPlus, BookPlus } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { Avatar } from './Avatar';
import { SubjectSvgIcon } from './CourseSvgCover';
import { computeStudentOverallAverage } from '../utils/evaluation';
import { Student } from '../types/education';

interface CoursesAndStudentsProps {
  onOpenMobileForStudent: (studentId: string) => void;
}

export const CoursesAndStudents: React.FC<CoursesAndStudentsProps> = ({
  onOpenMobileForStudent,
}) => {
  const { state, addCourse, addSubject, addStudent, updateStudent, canManageDirectory } = useSchool();
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    state.courses[0]?.id ?? ''
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'alumnos' | 'materias'>('alumnos');

  // Modals / forms inline
  const [showNewCourse, setShowNewCourse] = useState(false);
  const [courseName, setCourseName] = useState('');
  const [courseLevel, setCourseLevel] = useState('Bachillerato General Unificado');
  const [courseParallel, setCourseParallel] = useState('A');
  const [courseTutor, setCourseTutor] = useState('');
  const [courseRoom, setCourseRoom] = useState('');

  const [showNewStudent, setShowNewStudent] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [stuName, setStuName] = useState('');
  const [stuCourseId, setStuCourseId] = useState('');
  const [stuGuardian, setStuGuardian] = useState('');
  const [stuRelation, setStuRelation] = useState('Madre');
  const [stuPhone, setStuPhone] = useState('');
  const [stuEmail, setStuEmail] = useState('');

  const [showNewSubject, setShowNewSubject] = useState(false);
  const [subName, setSubName] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subTeacher, setSubTeacher] = useState('');
  const [subHours, setSubHours] = useState(4);

  const selectedCourse =
    state.courses.find((c) => c.id === selectedCourseId) ?? state.courses[0];

  const courseStudents = state.students
    .filter((s) => s.courseId === selectedCourse?.id)
    .filter((s) =>
      searchTerm.trim()
        ? s.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
          s.guardianName.toLowerCase().includes(searchTerm.toLowerCase()) ||
          s.code.toLowerCase().includes(searchTerm.toLowerCase())
        : true
    );

  const courseSubjects = state.subjects.filter((s) => s.courseId === selectedCourse?.id);

  const handleCreateCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseName.trim() || !courseTutor.trim()) return;
    addCourse({
      name: courseName.trim(),
      shortName: courseName.trim(),
      level: courseLevel.trim(),
      stage: courseName.toLowerCase().includes('bgu') || courseName.includes('8') || courseName.includes('9') || courseName.includes('10')
        ? 'egb_superior_bgu'
        : 'egb_inicial_media',
      parallel: courseParallel.trim() || 'A',
      tutorName: courseTutor.trim(),
      classroom: courseRoom.trim() || 'Bloque A · Aula 101',
    });
    setCourseName('');
    setCourseTutor('');
    setCourseRoom('');
    setShowNewCourse(false);
  };

  const startEditStudent = (student: Student) => {
    setEditingStudentId(student.id);
    setStuName(student.fullName);
    setStuCourseId(student.courseId);
    setStuGuardian(student.guardianName);
    setStuRelation(student.guardianRelation);
    setStuPhone(student.guardianPhone);
    setStuEmail(student.guardianEmail);
    setShowNewStudent(true);
  };

  const resetStudentForm = () => {
    setEditingStudentId(null);
    setStuName('');
    setStuCourseId('');
    setStuGuardian('');
    setStuRelation('Madre');
    setStuPhone('');
    setStuEmail('');
    setShowNewStudent(false);
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stuName.trim() || !stuGuardian.trim() || !selectedCourse) return;
    if (editingStudentId) {
      const existing = state.students.find((s) => s.id === editingStudentId);
      if (existing) {
        updateStudent({
          ...existing,
          fullName: stuName.trim(),
          courseId: stuCourseId || existing.courseId,
          guardianName: stuGuardian.trim(),
          guardianRelation: stuRelation,
          guardianPhone: stuPhone.trim() || existing.guardianPhone || '099 000 0000',
          guardianEmail: stuEmail.trim() || existing.guardianEmail || 'familia@correo.ec',
        });
      }
      resetStudentForm();
      return;
    }
    const nextNum = String(state.students.length + 1).padStart(3, '0');
    addStudent({
      code: `EST-2026-${nextNum}`,
      fullName: stuName.trim(),
      courseId: stuCourseId || selectedCourse.id,
      guardianName: stuGuardian.trim(),
      guardianRelation: stuRelation,
      guardianPhone: stuPhone.trim() || '099 000 0000',
      guardianEmail: stuEmail.trim() || 'familia@correo.ec',
    });
    resetStudentForm();
  };

  const handleCreateSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim() || !subTeacher.trim() || !selectedCourse) return;
    const matchedTeacher = state.teachers.find((t) =>
      t.fullName.toLowerCase().includes(subTeacher.trim().toLowerCase())
    );
    const lowerSub = subName
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    const illustrationType = lowerSub.includes('comput')
      ? 'computacion'
      : lowerSub.includes('robot') || lowerSub.includes('mecatr')
        ? 'robotica'
        : lowerSub.includes('mat')
          ? 'matematica'
          : lowerSub.includes('leng') || lowerSub.includes('ingl') || lowerSub.includes('lectur')
            ? 'lengua'
            : lowerSub.includes('cienc') ||
                lowerSub.includes('quim') ||
                lowerSub.includes('biol') ||
                (lowerSub.includes('fisic') && !lowerSub.includes('educ'))
              ? 'ciencias'
              : 'general';
    addSubject({
      courseId: selectedCourse.id,
      name: subName.trim(),
      shortCode: (subCode.trim() || subName.trim().slice(0, 3)).toUpperCase(),
      teacherId: matchedTeacher?.id ?? state.teachers[0]?.id ?? 'tch-main',
      teacherName: matchedTeacher?.fullName ?? subTeacher.trim(),
      weeklyHours: Math.max(1, Math.min(10, Number(subHours) || 4)),
      accentColor: '#1d4ed8',
      illustrationType,
    });
    setSubName('');
    setSubCode('');
    setSubTeacher('');
    setSubHours(4);
    setShowNewSubject(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Cursos, Asignaturas y Nómina de Alumnos
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Administra los paralelos, la malla horaria de materias y la ficha de contacto familiar.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewCourse((v) => !v)}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Nuevo Curso</span>
        </button>
      </div>

      {showNewCourse && (
        <form
          onSubmit={handleCreateCourse}
          className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-5 gap-4 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nombre del Curso
            </label>
            <input
              type="text"
              required
              placeholder='Ej. 2.º Bachillerato "A"'
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nivel</label>
            <input
              type="text"
              value={courseLevel}
              onChange={(e) => setCourseLevel(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Docente Tutor
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Lic. Marco Viteri"
              value={courseTutor}
              onChange={(e) => setCourseTutor(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Aula</label>
            <input
              type="text"
              placeholder="Bloque B · Aula 205"
              value={courseRoom}
              onChange={(e) => setCourseRoom(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="hidden"
              value={courseParallel}
              onChange={(e) => setCourseParallel(e.target.value)}
            />
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
            >
              Guardar Curso
            </button>
            <button
              type="button"
              onClick={() => setShowNewCourse(false)}
              className="px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* Course Selector Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {state.courses.map((course) => {
          const isSelected = course.id === selectedCourse?.id;
          const stuCount = state.students.filter((s) => s.courseId === course.id).length;
          return (
            <button
              key={course.id}
              type="button"
              onClick={() => setSelectedCourseId(course.id)}
              className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-colors border whitespace-nowrap shrink-0 ${
                isSelected
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {course.name} · {stuCount} alumnos
            </button>
          );
        })}
      </div>

      {selectedCourse && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {/* Course Summary Strip */}
          <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50/60">
            <div className="space-y-0.5">
              <div className="text-base font-semibold text-slate-900">
                {selectedCourse.name}
              </div>
              <div className="text-xs text-slate-600">
                {selectedCourse.level} · Tutor: {selectedCourse.tutorName} ·{' '}
                {selectedCourse.classroom}
              </div>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setActiveTab('alumnos')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  activeTab === 'alumnos'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Alumnos y Representantes ({courseStudents.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('materias')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  activeTab === 'materias'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Asignaturas ({courseSubjects.length})
              </button>
            </div>
          </div>

          {activeTab === 'alumnos' ? (
            <div className="p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Buscar alumno, código o representante..."
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                {canManageDirectory && (
                  <button
                    type="button"
                    onClick={() => {
                      if (showNewStudent && !editingStudentId) {
                        resetStudentForm();
                      } else {
                        setEditingStudentId(null);
                        setStuName('');
                        setStuCourseId(selectedCourse.id);
                        setStuGuardian('');
                        setStuRelation('Madre');
                        setStuPhone('');
                        setStuEmail('');
                        setShowNewStudent(true);
                      }
                    }}
                    className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-2 whitespace-nowrap self-start"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Matricular Alumno</span>
                  </button>
                )}
              </div>

              {showNewStudent && (
                <form
                  onSubmit={handleSaveStudent}
                  className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3"
                >
                  <div className="text-xs font-semibold text-slate-800">
                    {editingStudentId ? 'Editar Ficha del Estudiante' : 'Nuevo Estudiante'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-end">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Apellidos y Nombres
                      </label>
                      <input
                        type="text"
                        required
                        value={stuName}
                        onChange={(e) => setStuName(e.target.value)}
                        placeholder="Ej. Renata Villacís"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Curso / Paralelo
                      </label>
                      <select
                        value={stuCourseId || selectedCourse.id}
                        onChange={(e) => setStuCourseId(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                      >
                        {state.courses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Representante Legal
                      </label>
                      <input
                        type="text"
                        required
                        value={stuGuardian}
                        onChange={(e) => setStuGuardian(e.target.value)}
                        placeholder="Nombre del padre/madre"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Parentesco
                      </label>
                      <select
                        value={stuRelation}
                        onChange={(e) => setStuRelation(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                      >
                        <option value="Madre">Madre</option>
                        <option value="Padre">Padre</option>
                        <option value="Representante">Representante</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Teléfono Móvil
                      </label>
                      <input
                        type="text"
                        value={stuPhone}
                        onChange={(e) => setStuPhone(e.target.value)}
                        placeholder="099 123 4567"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Correo Representante
                      </label>
                      <input
                        type="email"
                        value={stuEmail}
                        onChange={(e) => setStuEmail(e.target.value)}
                        placeholder="familia@correo.ec"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="submit"
                      className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
                    >
                      {editingStudentId ? 'Guardar Cambios' : 'Registrar'}
                    </button>
                    <button
                      type="button"
                      onClick={resetStudentForm}
                      className="px-3 py-2 text-xs text-slate-600 hover:text-slate-900"
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2.5 pr-4">Estudiante</th>
                      <th className="py-2.5 pr-4">Código</th>
                      <th className="py-2.5 pr-4">Representante</th>
                      <th className="py-2.5 pr-4 text-right">Promedio Actual</th>
                      <th className="py-2.5 text-right">App Móvil</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {courseStudents.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-500">
                          No hay estudiantes registrados que coincidan con la búsqueda.
                        </td>
                      </tr>
                    ) : (
                      courseStudents.map((student) => {
                        const { average, qualitative } = computeStudentOverallAverage(
                          student.id,
                          student.courseId,
                          state.activePeriodId,
                          state.subjects,
                          state.activities,
                          state.grades,
                          state.evaluationModel
                        );
                        return (
                          <tr key={student.id} className="hover:bg-slate-50/70">
                            <td className="py-3 pr-4">
                              <div className="flex items-center gap-3">
                                <Avatar
                                  name={student.fullName}
                                  src={student.avatarUrl}
                                  size="sm"
                                />
                                <span className="font-medium text-slate-900">
                                  {student.fullName}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 pr-4 font-mono text-xs text-slate-500 tabular-nums">
                              {student.code}
                            </td>
                            <td className="py-3 pr-4">
                              <div className="text-slate-800">{student.guardianName}</div>
                              <div className="text-xs text-slate-500">
                                {student.guardianRelation} · {student.guardianPhone}
                              </div>
                            </td>
                            <td className="py-3 pr-4 text-right tabular-nums">
                              {average !== null ? (
                                <span
                                  className={`font-medium ${
                                    qualitative.tone === 'emerald'
                                      ? 'text-emerald-700'
                                      : qualitative.tone === 'blue'
                                        ? 'text-blue-700'
                                        : qualitative.tone === 'amber'
                                          ? 'text-amber-700'
                                          : 'text-red-700'
                                  }`}
                                >
                                  {average.toFixed(2)} · {qualitative.code}
                                </span>
                              ) : (
                                <span className="text-slate-400">Sin notas</span>
                              )}
                            </td>
                            <td className="py-3 text-right">
                              <div className="inline-flex items-center gap-1 justify-end">
                                {canManageDirectory && (
                                  <button
                                    type="button"
                                    onClick={() => startEditStudent(student)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
                                    title="Editar datos del estudiante"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    <span>Editar</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onOpenMobileForStudent(student.id)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap"
                                >
                                  <Smartphone className="w-3.5 h-3.5" />
                                  <span>Ver como Familia</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-slate-600">
                  Carga horaria total asignada:{' '}
                  <span className="font-mono font-medium text-slate-900 tabular-nums">
                    {courseSubjects.reduce((acc, s) => acc + s.weeklyHours, 0)} horas/semana
                  </span>{' '}
                  (máximo disponible: 35 horas semanales)
                </p>
                <button
                  type="button"
                  onClick={() => setShowNewSubject((v) => !v)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <BookPlus className="w-4 h-4" />
                  <span>Añadir Asignatura</span>
                </button>
              </div>

              {showNewSubject && (
                <form
                  onSubmit={handleCreateSubject}
                  className="p-4 bg-slate-50 border border-slate-200 rounded-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
                >
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Asignatura
                    </label>
                    <input
                      type="text"
                      required
                      value={subName}
                      onChange={(e) => setSubName(e.target.value)}
                      placeholder="Ej. Biología Celular"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Siglas
                    </label>
                    <input
                      type="text"
                      maxLength={5}
                      value={subCode}
                      onChange={(e) => setSubCode(e.target.value)}
                      placeholder="BIO"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Docente Titular
                    </label>
                    <input
                      type="text"
                      required
                      value={subTeacher}
                      onChange={(e) => setSubTeacher(e.target.value)}
                      placeholder="Ej. Dra. Elena Cruz"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Horas / Semana
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={subHours}
                      onChange={(e) => setSubHours(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg tabular-nums"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
                    >
                      Agregar
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNewSubject(false)}
                      className="px-3 py-2 text-xs text-slate-600 hover:text-slate-900"
                    >
                      Cerrar
                    </button>
                  </div>
                </form>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2.5 pr-4">Código</th>
                      <th className="py-2.5 pr-4">Asignatura</th>
                      <th className="py-2.5 pr-4">Docente</th>
                      <th className="py-2.5 text-right">Carga Semanal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {courseSubjects.map((sub) => (
                      <tr key={sub.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4 font-mono text-xs font-semibold text-slate-600">
                          {sub.shortCode}
                        </td>
                        <td className="py-3 pr-4 font-medium text-slate-900">
                          <div className="flex items-center gap-2.5">
                            <SubjectSvgIcon
                              size="sm"
                              illustrationType={sub.illustrationType}
                              subjectTitle={sub.name}
                              courseOrder={selectedCourse.order}
                            />
                            <span>{sub.name}</span>
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-slate-700">{sub.teacherName}</td>
                        <td className="py-3 text-right font-mono text-slate-900 tabular-nums">
                          {sub.weeklyHours} horas
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
