import React, { useMemo, useState } from 'react';
import {
  BookPlus,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { buildCedulaAuthEmail } from '../firebase';
import { Avatar } from './Avatar';
import { SubjectSvgIcon } from './CourseSvgCover';
import { AuthorizedStaffModal } from './AuthorizedStaffModal';
import { computeStudentOverallAverage } from '../utils/evaluation';
import { Student, UserRole, isManagementRole } from '../types/education';

interface CoursesAndStudentsProps {
  onOpenMobileForStudent: (studentId: string) => void;
  activeRole?: UserRole;
}

export const CoursesAndStudents: React.FC<CoursesAndStudentsProps> = ({
  onOpenMobileForStudent,
  activeRole,
}) => {
  const {
    state,
    addCourse,
    addSubject,
    addStudent,
    updateStudent,
    canManageDirectory,
    cloudConnected,
    schoolMembers,
    provisionStudentAccess,
    studentAccessProvisioning,
    studentProvisionError,
  } = useSchool();

  // Panel de edición y autorización estudiantil: estrictamente solo para Autoridades (Rector, Coordinador, Secretaría)
  const isAuthority = Boolean(
    canManageDirectory && (activeRole ? isManagementRole(activeRole) : true)
  );

  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    state.courses[0]?.id ?? ''
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'alumnos' | 'materias'>('alumnos');
  const [showAuthorizedModal, setShowAuthorizedModal] = useState(false);

  // Inline feedback for student provisioning
  const [stuFormError, setStuFormError] = useState<string | null>(null);
  const [stuAccessFeedback, setStuAccessFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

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
  const [stuCedula, setStuCedula] = useState('');
  const [stuPassword, setStuPassword] = useState('');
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
          s.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (s.cedula ?? '').includes(searchTerm.trim())
        : true
    );

  const courseSubjects = state.subjects.filter((s) => s.courseId === selectedCourse?.id);

  // Student cloud activation stats (Authorities only)
  const activeStudentEmails = useMemo(
    () =>
      new Set(
        schoolMembers
          .filter((m) => m.active && m.role === 'estudiante')
          .map((m) => m.email.toLowerCase())
      ),
    [schoolMembers]
  );

  const studentsWithCedula = useMemo(
    () =>
      state.students.filter((s) => /^\d{10}$/.test((s.cedula ?? '').trim())),
    [state.students]
  );

  const activeStudentsCount = useMemo(
    () =>
      studentsWithCedula.filter((s) =>
        activeStudentEmails.has(buildCedulaAuthEmail((s.cedula ?? '').trim()).toLowerCase())
      ).length,
    [studentsWithCedula, activeStudentEmails]
  );

  const handleCreateCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseName.trim() || !courseTutor.trim()) return;
    addCourse({
      name: courseName.trim(),
      shortName: courseName.trim(),
      level: courseLevel.trim(),
      stage:
        courseName.toLowerCase().includes('bgu') ||
        courseName.includes('8') ||
        courseName.includes('9') ||
        courseName.includes('10')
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
    if (!isAuthority) return;
    setEditingStudentId(student.id);
    setStuName(student.fullName);
    setStuCedula(student.cedula ?? '');
    setStuPassword(student.password ?? '');
    setStuCourseId(student.courseId);
    setStuGuardian(student.guardianName);
    setStuRelation(student.guardianRelation);
    setStuPhone(student.guardianPhone);
    setStuEmail(student.guardianEmail);
    setStuFormError(null);
    setShowNewStudent(true);
  };

  const resetStudentForm = () => {
    setEditingStudentId(null);
    setStuName('');
    setStuCedula('');
    setStuPassword('');
    setStuCourseId('');
    setStuGuardian('');
    setStuRelation('Madre');
    setStuPhone('');
    setStuEmail('');
    setStuFormError(null);
    setShowNewStudent(false);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthority || !stuName.trim() || !stuGuardian.trim() || !selectedCourse) return;
    setStuFormError(null);

    const cleanCedula = stuCedula.replace(/\D/g, '').slice(0, 10);
    if (stuCedula.trim().length > 0 && cleanCedula.length !== 10) {
      setStuFormError('La cédula estudiantil debe tener exactamente 10 dígitos.');
      return;
    }

    if (cleanCedula.length === 10) {
      const teacherDup = state.teachers.find(
        (t) => (t.cedula ?? '').replace(/\D/g, '').slice(0, 10) === cleanCedula
      );
      if (teacherDup) {
        setStuFormError(
          `La cédula ${cleanCedula} ya pertenece al docente/autoridad ${teacherDup.fullName}.`
        );
        return;
      }
      const studentDup = state.students.find(
        (s) =>
          s.id !== editingStudentId &&
          (s.cedula ?? '').replace(/\D/g, '').slice(0, 10) === cleanCedula
      );
      if (studentDup) {
        setStuFormError(
          `La cédula ${cleanCedula} ya está asignada al estudiante ${studentDup.fullName}.`
        );
        return;
      }
    }

    const cleanPassword = stuPassword.trim();
    const effectivePassword =
      cleanCedula.length === 10 ? cleanPassword || cleanCedula : undefined;

    if (editingStudentId) {
      const existing = state.students.find((s) => s.id === editingStudentId);
      if (existing) {
        const updatedStu: Student = {
          ...existing,
          fullName: stuName.trim(),
          cedula: cleanCedula.length === 10 ? cleanCedula : undefined,
          password: effectivePassword,
          courseId: stuCourseId || existing.courseId,
          guardianName: stuGuardian.trim(),
          guardianRelation: stuRelation,
          guardianPhone: stuPhone.trim() || existing.guardianPhone || '099 000 0000',
          guardianEmail: stuEmail.trim() || existing.guardianEmail || 'familia@correo.ec',
        };
        updateStudent(updatedStu);
        if (cleanCedula.length === 10 && cloudConnected) {
          const res = await provisionStudentAccess([updatedStu], { force: true });
          if (res.operationNotAllowed) {
            setStuAccessFeedback({
              type: 'error',
              text: 'Habilita "Correo electrónico/contraseña" en Firebase Console → Sign-in method para activar accesos por cédula.',
            });
          } else if (res.failed > 0) {
            setStuAccessFeedback({
              type: 'error',
              text: `Datos actualizados, pero no se pudo activar el acceso en la nube para C.I. ${cleanCedula}.`,
            });
          } else {
            setStuAccessFeedback({
              type: 'success',
              text: `Ficha guardada y acceso directo activado para ${updatedStu.fullName} (C.I. ${cleanCedula}).`,
            });
          }
        } else {
          setStuAccessFeedback({
            type: 'success',
            text: `Datos actualizados para ${updatedStu.fullName}.`,
          });
        }
      }
      resetStudentForm();
      return;
    }

    const nextNum = String(state.students.length + 1).padStart(3, '0');
    const targetCourseId = stuCourseId || selectedCourse.id;
    addStudent({
      code: `EST-2026-${nextNum}`,
      ...(cleanCedula.length === 10 ? { cedula: cleanCedula } : {}),
      ...(effectivePassword ? { password: effectivePassword } : {}),
      fullName: stuName.trim(),
      courseId: targetCourseId,
      guardianName: stuGuardian.trim(),
      guardianRelation: stuRelation,
      guardianPhone: stuPhone.trim() || '099 000 0000',
      guardianEmail: stuEmail.trim() || 'familia@correo.ec',
    });
    setStuAccessFeedback({
      type: 'success',
      text:
        cleanCedula.length === 10
          ? `Estudiante matriculado. Pulsa "Accesos Cédula Alumnos" para sincronizar su clave en la nube.`
          : `Estudiante matriculado en el curso.`,
    });
    resetStudentForm();
  };

  const handleProvisionAllStudents = async () => {
    if (!isAuthority) return;
    setStuAccessFeedback(null);
    if (studentsWithCedula.length === 0) {
      setStuAccessFeedback({
        type: 'error',
        text: 'Primero registra la cédula de 10 dígitos en la ficha de al menos un estudiante (botón Editar).',
      });
      return;
    }
    const res = await provisionStudentAccess(studentsWithCedula, { force: true });
    if (res.operationNotAllowed) {
      setStuAccessFeedback({
        type: 'error',
        text: 'Falta habilitar "Correo electrónico/contraseña" una sola vez en Firebase Console → Authentication → Sign-in method.',
      });
    } else if (res.failed > 0) {
      setStuAccessFeedback({
        type: 'error',
        text: `Se activaron ${res.provisioned + res.alreadyActive} alumno(s), pero ${res.failed} fallaron. Verifica que la cédula no pertenezca a un docente.`,
      });
    } else {
      setStuAccessFeedback({
        type: 'success',
        text: `Accesos estudiantiles actualizados (${res.provisioned} nuevos, ${res.alreadyActive} activos).`,
      });
    }
  };

  const handleProvisionSingleStudent = async (student: Student) => {
    if (!isAuthority || !cloudConnected) return;
    setStuAccessFeedback(null);
    const res = await provisionStudentAccess([student], { force: true });
    if (res.operationNotAllowed) {
      setStuAccessFeedback({
        type: 'error',
        text: 'Falta habilitar "Correo electrónico/contraseña" en Firebase Console → Sign-in method.',
      });
    } else if (res.failed > 0) {
      setStuAccessFeedback({
        type: 'error',
        text: studentProvisionError ?? `No se pudo activar a ${student.fullName}.`,
      });
    } else {
      setStuAccessFeedback({
        type: 'success',
        text: `Acceso por cédula activado para ${student.fullName} (curso asignado).`,
      });
    }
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
            {isAuthority
              ? 'Administra paralelos, ficha estudiantil y habilita el acceso por cédula y contraseña para cada alumno.'
              : 'Consulta los paralelos, la malla horaria de materias y la ficha de contacto familiar.'}
          </p>
        </div>
        {isAuthority && (
          <button
            type="button"
            onClick={() => setShowNewCourse((v) => !v)}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Curso</span>
          </button>
        )}
      </div>

      {/* Panel de Autorización y Cédulas de Alumnos (Estrictamente Solo Autoridades) */}
      {isAuthority && (
        <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <KeyRound className="w-4 h-4 text-blue-700" />
                <span>Credenciales y Acceso Estudiantil (Solo Autoridades)</span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Edita cualquier alumno para registrar su <strong>Cédula</strong> y{' '}
                <strong>Contraseña</strong>. Cada estudiante autorizado accede exclusivamente a las tareas, notas y horario de su propio curso.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {cloudConnected ? (
                <button
                  type="button"
                  disabled={studentAccessProvisioning}
                  onClick={() => void handleProvisionAllStudents()}
                  className="px-3.5 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${studentAccessProvisioning ? 'animate-spin' : ''}`}
                  />
                  <span>
                    {studentAccessProvisioning
                      ? 'Activando alumnos...'
                      : `Accesos Cédula Alumnos (${activeStudentsCount}/${studentsWithCedula.length})`}
                  </span>
                </button>
              ) : (
                <span className="text-xs text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg">
                  Conecta la nube para activar accesos estudiantiles
                </span>
              )}

              <button
                type="button"
                onClick={() => setShowAuthorizedModal(true)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-blue-700" />
                <span>
                  Alumnos Activos ({schoolMembers.filter((m) => m.role === 'estudiante').length})
                </span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-slate-600 pt-2 border-t border-slate-100 tabular-nums">
            <span>
              Total matriculados:{' '}
              <strong className="text-slate-900">{state.students.length}</strong>
            </span>
            <span>
              Con cédula registrada:{' '}
              <strong className="text-slate-900">{studentsWithCedula.length}</strong>
            </span>
            <span>
              Activos en la nube:{' '}
              <strong className="text-emerald-700">{activeStudentsCount}</strong>
            </span>
          </div>

          {(stuAccessFeedback || studentProvisionError) && (
            <div
              className={`px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-3 ${
                stuAccessFeedback?.type === 'error' || (!stuAccessFeedback && studentProvisionError)
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              <span>{stuAccessFeedback?.text ?? studentProvisionError}</span>
              {stuAccessFeedback && (
                <button
                  type="button"
                  onClick={() => setStuAccessFeedback(null)}
                  className="text-slate-400 hover:text-slate-700 shrink-0"
                  aria-label="Cerrar aviso"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {showNewCourse && isAuthority && (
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
                    placeholder="Buscar alumno, cédula, código o representante..."
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                {isAuthority && (
                  <button
                    type="button"
                    onClick={() => {
                      if (showNewStudent && !editingStudentId) {
                        resetStudentForm();
                      } else {
                        setEditingStudentId(null);
                        setStuName('');
                        setStuCedula('');
                        setStuPassword('');
                        setStuCourseId(selectedCourse.id);
                        setStuGuardian('');
                        setStuRelation('Madre');
                        setStuPhone('');
                        setStuEmail('');
                        setStuFormError(null);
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

              {showNewStudent && isAuthority && (
                <form
                  onSubmit={(e) => void handleSaveStudent(e)}
                  className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3"
                >
                  <div className="text-xs font-semibold text-slate-800">
                    {editingStudentId
                      ? 'Editar Ficha y Credenciales del Estudiante'
                      : 'Nuevo Estudiante'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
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
                        Cédula Alumno (10 dígitos)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={10}
                        value={stuCedula}
                        onChange={(e) => setStuCedula(e.target.value.replace(/\D/g, ''))}
                        placeholder="Ej. 0605123456"
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Contraseña de Acceso
                      </label>
                      <input
                        type="text"
                        value={stuPassword}
                        onChange={(e) => setStuPassword(e.target.value)}
                        placeholder="Por defecto su cédula"
                        className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg"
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
                  {stuFormError && (
                    <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                      {stuFormError}
                    </div>
                  )}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={studentAccessProvisioning}
                      className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
                    >
                      {editingStudentId ? 'Guardar y Activar Acceso' : 'Registrar'}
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
                      {isAuthority && <th className="py-2.5 pr-4">Cédula y Acceso</th>}
                      <th className="py-2.5 pr-4">Representante</th>
                      <th className="py-2.5 pr-4 text-right">Promedio Actual</th>
                      <th className="py-2.5 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {courseStudents.length === 0 ? (
                      <tr>
                        <td
                          colSpan={isAuthority ? 6 : 5}
                          className="py-8 text-center text-slate-500"
                        >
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
                        const cleanStuCedula = (student.cedula ?? '').trim();
                        const hasValidCedula = /^\d{10}$/.test(cleanStuCedula);
                        const isCloudActive =
                          hasValidCedula &&
                          activeStudentEmails.has(
                            buildCedulaAuthEmail(cleanStuCedula).toLowerCase()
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
                            {isAuthority && (
                              <td className="py-3 pr-4">
                                {hasValidCedula ? (
                                  <div className="space-y-0.5">
                                    <div className="font-mono text-xs text-slate-800 tabular-nums">
                                      C.I. {cleanStuCedula}
                                    </div>
                                    <div
                                      className={`text-[11px] font-medium ${
                                        isCloudActive ? 'text-emerald-700' : 'text-amber-700'
                                      }`}
                                    >
                                      {isCloudActive ? 'Acceso activo' : 'Pendiente nube'}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-xs text-slate-400">Sin cédula</span>
                                )}
                              </td>
                            )}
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
                                {isAuthority && (
                                  <button
                                    type="button"
                                    onClick={() => startEditStudent(student)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
                                    title="Editar datos y clave del estudiante"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    <span>Editar</span>
                                  </button>
                                )}
                                {isAuthority &&
                                  cloudConnected &&
                                  hasValidCedula &&
                                  !isCloudActive && (
                                    <button
                                      type="button"
                                      disabled={studentAccessProvisioning}
                                      onClick={() => void handleProvisionSingleStudent(student)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors whitespace-nowrap"
                                      title="Activar acceso directo con cédula para este estudiante"
                                    >
                                      <UserCheck className="w-3.5 h-3.5" />
                                      <span>Activar</span>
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
                {isAuthority && (
                  <button
                    type="button"
                    onClick={() => setShowNewSubject((v) => !v)}
                    className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <BookPlus className="w-4 h-4" />
                    <span>Añadir Asignatura</span>
                  </button>
                )}
              </div>

              {showNewSubject && isAuthority && (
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

      {isAuthority && (
        <AuthorizedStaffModal
          isOpen={showAuthorizedModal}
          onClose={() => setShowAuthorizedModal(false)}
          initialFilter="students"
          activeRole={activeRole}
        />
      )}
    </div>
  );
};
