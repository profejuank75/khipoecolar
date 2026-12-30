import React, { useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Calendar,
  ClipboardList,
  Cloud,
  CloudUpload,
  GraduationCap,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  PlayCircle,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Smartphone,
  UserCheck,
  Users,
} from 'lucide-react';
import { SchoolProvider, useSchool } from './context/SchoolContext';
import { isCedulaAuthUser } from './firebase';
import { DashboardOverview, PortalSection } from './components/DashboardOverview';
import { CoursesAndStudents } from './components/CoursesAndStudents';
import { ScheduleGenerator } from './components/ScheduleGenerator';
import { ActivitiesManager } from './components/ActivitiesManager';
import { GradebookAndLaw } from './components/GradebookAndLaw';
import { AttendanceManager } from './components/AttendanceManager';
import { EarlyAlertManager } from './components/EarlyAlertManager';
import { MobileParentStudentApp } from './components/MobileParentStudentApp';
import { LoginScreen } from './components/LoginScreen';
import { TeacherCoursesView } from './components/TeacherCoursesView';
import { CoordinatorWorkload } from './components/CoordinatorWorkload';
import { LeccionarioModule } from './components/leccionario/LeccionarioModule';
import { RatVideoTutorial } from './components/RatVideoTutorial';
import { KhipuLogo } from './components/KhipuLogo';
import { Avatar } from './components/Avatar';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { EmailAuthModal } from './components/EmailAuthModal';
import {
  EarlyAlertPrefill,
  Student,
  TeacherProfile,
  USER_ROLE_LABELS,
  UserRole,
  isManagementRole,
} from './types/education';

const AUTH_STORAGE_KEY = 'khipuescolar_auth_v2';

interface AuthSession {
  teacherId?: string;
  studentId?: string;
  activeRole: UserRole;
}

function loadAuthSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AuthSession;
      if (parsed?.teacherId || parsed?.studentId) return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

function getInitialAppMode(): { mode: 'portal' | 'mobile'; studentId?: string } {
  if (typeof window === 'undefined') return { mode: 'portal' };
  const params = new URLSearchParams(window.location.search);
  const vista = params.get('vista');
  const alumno = params.get('alumno') ?? undefined;
  if (vista === 'movil') {
    return { mode: 'mobile', studentId: alumno };
  }
  return { mode: 'portal' };
}

const PlatformWorkspace: React.FC = () => {
  const {
    state,
    firebaseUser,
    isSchoolMemberView,
    cloudConnected,
    cloudHasData,
    cloudSyncing,
    pendingSyncCount,
    localSaveWarning,
    signOutGoogle,
    syncInitialDataToFirestore,
    setActivePeriod,
    resetDemoData,
  } = useSchool();
  const initial = getInitialAppMode();

  const [authSession, setAuthSession] = useState<AuthSession | null>(loadAuthSession);
  const [workspaceMode, setWorkspaceMode] = useState<'portal' | 'mobile'>(
    initial.mode
  );
  const [section, setSection] = useState<PortalSection>(() => {
    const session = loadAuthSession();
    return session?.activeRole && isManagementRole(session.activeRole)
      ? 'coordinacion'
      : 'mis_cursos';
  });
  const [confirmResetDemo, setConfirmResetDemo] = useState(false);
  const [showCloudAuthModal, setShowCloudAuthModal] = useState(false);
  const [focusedCourseId, setFocusedCourseId] = useState<string | undefined>(
    undefined
  );
  const [focusedSubjectId, setFocusedSubjectId] = useState<string | undefined>(
    undefined
  );
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    initial.studentId ?? state.students[0]?.id ?? ''
  );
  const [alertPrefill, setAlertPrefill] = useState<EarlyAlertPrefill | null>(null);

  const currentTeacher: TeacherProfile | null =
    authSession && authSession.activeRole !== 'estudiante' && authSession.teacherId
      ? state.teachers.find((t) => t.id === authSession.teacherId) ?? null
      : null;

  const currentStudent: Student | null =
    authSession?.activeRole === 'estudiante' && authSession.studentId
      ? state.students.find((s) => s.id === authSession.studentId) ?? null
      : null;

  const saveSession = (next: AuthSession | null) => {
    setAuthSession(next);
    try {
      if (next) {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(next));
      } else {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  };

  const handleLoginSuccess = (teacher: TeacherProfile, initialRole: UserRole) => {
    const safeRole: UserRole = initialRole === 'estudiante' ? teacher.roles[0] : initialRole;
    saveSession({ teacherId: teacher.id, activeRole: safeRole });
    setFocusedCourseId(undefined);
    setFocusedSubjectId(undefined);
    setWorkspaceMode('portal');
    setSection(isManagementRole(safeRole) ? 'coordinacion' : 'mis_cursos');
  };

  const handleStudentLoginSuccess = (student: Student) => {
    saveSession({ studentId: student.id, activeRole: 'estudiante' });
    setSelectedStudentId(student.id);
    setFocusedCourseId(undefined);
    setFocusedSubjectId(undefined);
    setWorkspaceMode('mobile');
  };

  const handleSwitchRole = (role: UserRole) => {
    if (!authSession || !currentTeacher || role === 'estudiante') return;
    if (!currentTeacher.roles.includes(role)) return;
    saveSession({ teacherId: currentTeacher.id, activeRole: role });
    setFocusedCourseId(undefined);
    setFocusedSubjectId(undefined);
    setWorkspaceMode('portal');
    setSection(isManagementRole(role) ? 'coordinacion' : 'mis_cursos');
  };

  const handleLogout = async () => {
    if (isCedulaAuthUser(firebaseUser)) {
      await signOutGoogle().catch(() => {});
    }
    saveSession(null);
    setFocusedCourseId(undefined);
    setFocusedSubjectId(undefined);
    setWorkspaceMode('portal');
  };

  const openMobileForStudent = (studentId?: string) => {
    if (studentId) {
      setSelectedStudentId(studentId);
    }
    setWorkspaceMode('mobile');
  };

  const handleOpenCourseActivities = (courseId: string, subjectId: string) => {
    setFocusedCourseId(courseId);
    setFocusedSubjectId(subjectId);
    setSection('actividades');
  };

  const handleOpenCourseGrades = (courseId: string, subjectId: string) => {
    setFocusedCourseId(courseId);
    setFocusedSubjectId(subjectId);
    setSection('notas');
  };

  const handleOpenCourseAttendance = (courseId: string) => {
    setFocusedCourseId(courseId);
    setFocusedSubjectId(undefined);
    setSection('asistencia');
  };

  const handleActivateEarlyAlert = (prefill: EarlyAlertPrefill) => {
    setAlertPrefill(prefill);
    setSection('alertas');
    setWorkspaceMode('portal');
  };

  // Dedicated isolated Student workspace (PC & Celular, strictly scoped to own course)
  if (authSession?.activeRole === 'estudiante' && currentStudent) {
    const studentCourse = state.courses.find((c) => c.id === currentStudent.courseId);
    return (
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <KhipuLogo size="sm" />
              <div className="hidden sm:flex items-center gap-2 text-xs text-slate-600 border-l border-slate-200 pl-3 truncate">
                <span className="font-semibold text-slate-900 truncate">
                  {currentStudent.fullName}
                </span>
                <span>·</span>
                <span className="text-blue-700 font-medium truncate">
                  {studentCourse?.name ?? 'Curso asignado'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {cloudConnected && (
                <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <Cloud className="w-3.5 h-3.5" />
                  <span>{cloudSyncing ? 'Sincronizando...' : 'Conectado a Nube'}</span>
                </span>
              )}
              <PWAInstallButton compact />
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Salir</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
          <MobileParentStudentApp
            selectedStudentId={currentStudent.id}
            onSelectStudent={() => {}}
            onBackToTeacherPortal={() => {}}
            lockedStudent={currentStudent}
            onStudentLogout={() => void handleLogout()}
          />
        </main>
        <OfflineIndicator />
      </div>
    );
  }

  if (!currentTeacher && workspaceMode !== 'mobile') {
    return (
      <LoginScreen
        institutionName={state.institutionName}
        academicYear={state.academicYear}
        teachers={state.teachers}
        onLoginSuccess={handleLoginSuccess}
        onStudentLoginSuccess={handleStudentLoginSuccess}
        onOpenFamilyMobile={() => setWorkspaceMode('mobile')}
      />
    );
  }

  const activeRole: UserRole = authSession?.activeRole ?? 'docente';

  const navItems: [PortalSection, string][] =
    isManagementRole(activeRole)
      ? [
          ['coordinacion', 'Carga Horaria'],
          ['leccionario', 'Leccionario'],
          ['cursos', 'Cursos'],
          ['horarios', 'Horarios'],
          ['notas', 'Notas'],
          ['alertas', 'Alertas RAT'],
          ['tutoriales', 'Tutoriales'],
          ['resumen', 'Resumen'],
        ]
      : [
          ['mis_cursos', 'Mis Cursos'],
          ['leccionario', 'Leccionario'],
          ['actividades', 'Actividades'],
          ['notas', 'Notas'],
          ['alertas', 'Alertas RAT'],
          ['asistencia', 'Asistencia'],
          ['horarios', 'Horarios'],
          ['tutoriales', 'Tutoriales'],
        ];

  const sectionIcons: Record<PortalSection, React.ElementType> = {
    mis_cursos: BookOpen,
    leccionario: BookMarked,
    actividades: ClipboardList,
    notas: GraduationCap,
    asistencia: UserCheck,
    horarios: Calendar,
    coordinacion: SlidersHorizontal,
    cursos: Users,
    resumen: LayoutGrid,
    alertas: ShieldAlert,
    tutoriales: PlayCircle,
  };

  const mobileShortLabels: Record<PortalSection, string> = {
    mis_cursos: 'Cursos',
    leccionario: 'Lecc.',
    actividades: 'Tareas',
    notas: 'Notas',
    asistencia: 'Asist.',
    horarios: 'Horario',
    coordinacion: 'Carga',
    cursos: 'Cursos',
    resumen: 'Resumen',
    alertas: 'RAT',
    tutoriales: 'Video',
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 exact zones separated by gap-8 */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              if (!currentTeacher) {
                setWorkspaceMode('portal');
                return;
              }
              setFocusedCourseId(undefined);
              setFocusedSubjectId(undefined);
              setWorkspaceMode('portal');
              setSection(isManagementRole(activeRole) ? 'coordinacion' : 'mis_cursos');
            }}
            className="text-left"
          >
            <KhipuLogo size="sm" />
          </button>

          {currentTeacher ? (
            <nav
              aria-label="Módulos principales"
              className="hidden md:flex items-center gap-5 text-sm font-medium text-slate-600"
            >
              {navItems.map(([key, label]) => {
                const active = workspaceMode === 'portal' && section === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setFocusedCourseId(undefined);
                      setFocusedSubjectId(undefined);
                      setWorkspaceMode('portal');
                      setSection(key);
                    }}
                    className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                      active
                        ? 'text-slate-900 border-blue-700'
                        : 'border-transparent hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </nav>
          ) : (
            <div className="hidden md:flex items-center gap-6 text-sm text-slate-500">
              <span>Modo Invitado · Vista Familiar</span>
            </div>
          )}

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() =>
                setWorkspaceMode((m) => (m === 'portal' ? 'mobile' : 'portal'))
              }
              className="px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0"
            >
              {workspaceMode === 'portal' ? (
                <>
                  <Smartphone className="w-4 h-4" />
                  <span className="hidden sm:inline">App Padres y Alumnos</span>
                  <span className="sm:hidden">App Familiar</span>
                </>
              ) : (
                <>
                  <LayoutDashboard className="w-4 h-4" />
                  <span>{currentTeacher ? 'Portal Docente' : 'Iniciar Sesión'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Secondary Contextual Workspace Bar */}
      {workspaceMode === 'portal' && currentTeacher && (
        <div className="bg-white/80 border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">

            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
              <Avatar
                name={currentTeacher.fullName}
                src={currentTeacher.avatarUrl}
                size="sm"
              />
              <div className="min-w-0">
                <span className="font-medium text-slate-900">
                  {currentTeacher.fullName}
                </span>{' '}
                · C.I.{' '}
                <span className="font-mono tabular-nums">{currentTeacher.cedula}</span>
              </div>

              {currentTeacher.roles.length > 1 && (
                <div className="flex flex-wrap items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                  {currentTeacher.roles.map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => handleSwitchRole(role)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        activeRole === role
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {USER_ROLE_LABELS[role]}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 ml-auto">
              {/* Cloud Sync Status */}
              {cloudConnected ? (
                cloudHasData || isSchoolMemberView ? (
                  <span className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1.5 px-2 py-1">
                    <Cloud className="w-3.5 h-3.5" />
                    <span>
                      {cloudSyncing
                        ? 'Sincronizando...'
                        : pendingSyncCount > 0
                          ? `Guardando (${pendingSyncCount} pend.)`
                          : 'Guardado automático en Nube'}
                    </span>
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={cloudSyncing}
                    onClick={syncInitialDataToFirestore}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <CloudUpload className="w-3.5 h-3.5" />
                    <span>
                      {cloudSyncing
                        ? 'Guardando en Nube...'
                        : 'Guardar Malla en Nube'}
                    </span>
                  </button>
                )
              ) : isManagementRole(activeRole) ? (
                <button
                  type="button"
                  onClick={() => setShowCloudAuthModal(true)}
                  title="Conecta la cuenta Google de administrador para activar el respaldo y accesos por cédula en la nube"
                  className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span>
                    {pendingSyncCount > 0
                      ? `Conectar Nube (${pendingSyncCount} pend.)`
                      : 'Conectar Nube (Auto-guardado)'}
                  </span>
                </button>
              ) : !firebaseUser ? (
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  title="Cierra esta sesión local e ingresa con tu cédula para descargar tus cursos y horario desde la nube"
                  className="px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span>Sesión local · Actualizar con Cédula</span>
                </button>
              ) : pendingSyncCount > 0 ? (
                <span className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                  {pendingSyncCount} cambio(s) en espera
                </span>
              ) : null}
              {localSaveWarning && (
                <span className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                  {localSaveWarning}
                </span>
              )}

              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                {state.periods.map((period) => (
                  <button
                    key={period.id}
                    type="button"
                    onClick={() => setActivePeriod(period.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      period.id === state.activePeriodId
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {period.shortName}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setConfirmResetDemo((v) => !v)}
                title="Restablecer datos locales de demostración"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleLogout}
                title="Cerrar sesión"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Salir</span>
              </button>
            </div>
          </div>

          {confirmResetDemo && (
            <div className="border-t border-red-200 bg-red-50">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-medium text-red-900">
                  ¿Seguro que deseas restablecer los datos locales de demostración? Esto reemplazará
                  los docentes y materias cargados localmente.
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      resetDemoData();
                      setConfirmResetDemo(false);
                    }}
                    className="px-3 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg whitespace-nowrap"
                  >
                    Confirmar restablecimiento
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetDemo(false)}
                    className="px-3 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Content Area */}
      <main
        className={`flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 ${
          workspaceMode === 'portal' && currentTeacher ? 'pb-24 md:pb-8' : ''
        }`}
      >
        {workspaceMode === 'mobile' ? (
          <MobileParentStudentApp
            selectedStudentId={selectedStudentId}
            onSelectStudent={setSelectedStudentId}
            onBackToTeacherPortal={() => setWorkspaceMode('portal')}
          />
        ) : (
          currentTeacher && (
            <>
              {section === 'mis_cursos' && (
                <TeacherCoursesView
                  teacher={currentTeacher}
                  onOpenCourseActivities={handleOpenCourseActivities}
                  onOpenCourseGrades={handleOpenCourseGrades}
                  onOpenCourseAttendance={handleOpenCourseAttendance}
                  onSwitchToCoordinator={() =>
                    handleSwitchRole(
                      currentTeacher.roles.find(isManagementRole) ?? 'coordinador'
                    )
                  }
                  onNavigateSection={(sec) => setSection(sec as PortalSection)}
                />
              )}
              {section === 'coordinacion' && (
                <CoordinatorWorkload
                  activeRole={activeRole}
                  actorName={currentTeacher.fullName}
                  currentTeacher={currentTeacher}
                  onNavigateSection={(sec) => setSection(sec as PortalSection)}
                  onSwitchRole={handleSwitchRole}
                />
              )}
              {section === 'leccionario' && (
                <LeccionarioModule
                  currentTeacher={currentTeacher}
                  activeRole={activeRole}
                  onActivateEarlyAlert={handleActivateEarlyAlert}
                  onNavigateSection={(sec) => setSection(sec as PortalSection)}
                />
              )}
              {section === 'resumen' && (
                <DashboardOverview
                  onNavigate={setSection}
                  onOpenMobilePreview={openMobileForStudent}
                  onActivateEarlyAlert={handleActivateEarlyAlert}
                />
              )}
              {section === 'cursos' && (
                <CoursesAndStudents
                  onOpenMobileForStudent={openMobileForStudent}
                  activeRole={activeRole}
                />
              )}
              {section === 'horarios' && (
                <ScheduleGenerator
                  currentTeacher={currentTeacher}
                  activeRole={activeRole}
                />
              )}
              {section === 'actividades' && (
                <ActivitiesManager
                  key={`act-${currentTeacher.id}-${activeRole}-${focusedCourseId ?? 'default'}-${focusedSubjectId ?? 'default'}`}
                  initialCourseId={focusedCourseId}
                  initialSubjectId={focusedSubjectId}
                  lockedCourseId={focusedCourseId}
                  onBackToMyCourses={() => {
                    setFocusedCourseId(undefined);
                    setFocusedSubjectId(undefined);
                    setSection('mis_cursos');
                  }}
                  currentTeacher={currentTeacher}
                  activeRole={activeRole}
                />
              )}
              {section === 'notas' && (
                <GradebookAndLaw
                  key={`grd-${currentTeacher.id}-${activeRole}-${focusedCourseId ?? 'default'}-${focusedSubjectId ?? 'default'}`}
                  initialCourseId={focusedCourseId}
                  initialSubjectId={focusedSubjectId}
                  lockedCourseId={focusedCourseId}
                  onBackToMyCourses={() => {
                    setFocusedCourseId(undefined);
                    setFocusedSubjectId(undefined);
                    setSection('mis_cursos');
                  }}
                  currentTeacher={currentTeacher}
                  activeRole={activeRole}
                  actorName={currentTeacher.fullName}
                  onActivateEarlyAlert={handleActivateEarlyAlert}
                />
              )}
              {section === 'asistencia' && (
                <AttendanceManager
                  key={`att-${currentTeacher.id}-${activeRole}-${focusedCourseId ?? 'default'}`}
                  initialCourseId={focusedCourseId}
                  lockedCourseId={focusedCourseId}
                  onBackToMyCourses={() => {
                    setFocusedCourseId(undefined);
                    setFocusedSubjectId(undefined);
                    setSection('mis_cursos');
                  }}
                  currentTeacher={currentTeacher}
                  activeRole={activeRole}
                />
              )}
              {section === 'alertas' && (
                <EarlyAlertManager
                  key={`rat-${currentTeacher.id}-${activeRole}`}
                  initialPrefill={alertPrefill}
                  onConsumePrefill={() => setAlertPrefill(null)}
                  currentTeacher={currentTeacher}
                  activeRole={activeRole}
                  onOpenTutorial={() => setSection('tutoriales')}
                />
              )}
              {section === 'tutoriales' && (
                <RatVideoTutorial
                  onNavigateToSection={(target) => setSection(target)}
                />
              )}
            </>
          )
        )}
      </main>

      {/* Mobile Native Bottom Tab Bar for Teacher/Coordinator Portal */}
      {workspaceMode === 'portal' && currentTeacher && (
        <nav
          aria-label="Navegación móvil del portal"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 flex items-center overflow-x-auto px-1 pb-[env(safe-area-inset-bottom)] gap-0.5"
        >
          {navItems.map(([key, label]) => {
            const Icon = sectionIcons[key];
            const active = section === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setFocusedCourseId(undefined);
                  setFocusedSubjectId(undefined);
                  setSection(key);
                }}
                className={`min-h-[44px] min-w-[54px] flex-1 flex flex-col items-center justify-center gap-0.5 rounded-lg transition-colors shrink-0 ${
                  active ? 'text-blue-700' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium tracking-tight">
                  {mobileShortLabels[key] ?? label}
                </span>
              </button>
            );
          })}
        </nav>
      )}

      <OfflineIndicator />
      <EmailAuthModal
        isOpen={showCloudAuthModal}
        onClose={() => setShowCloudAuthModal(false)}
        allowGoogleAdmin={Boolean(currentTeacher && isManagementRole(activeRole))}
      />
    </div>
  );
};

export default function App() {
  return (
    <SchoolProvider>
      <PlatformWorkspace />
    </SchoolProvider>
  );
}
