import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  BookPlus,
  Calendar,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  Minus,
  Pencil,
  PlayCircle,
  Plus,
  RefreshCw,
  Save,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  ALL_USER_ROLES,
  SubjectIllustrationType,
  TeacherProfile,
  USER_ROLE_LABELS,
  UserRole,
  canViewMieeConfig,
} from '../types/education';
import {
  ParsedTeachersCsvResult,
  generateTeachersCsvTemplate,
  parseTeachersCsv,
} from '../utils/teacherCsv';
import {
  describeAuthError,
  isStandaloneWindow,
  signInWithGoogleRedirect,
} from '../firebase';
import { Avatar } from './Avatar';
import { SubjectSvgIcon } from './CourseSvgCover';
import { MieeConfigPanel } from './MieeConfigPanel';
import { MinEducNormativaModal } from './MinEducNormativaModal';
import { AuthorizedStaffModal } from './AuthorizedStaffModal';

const STANDARD_SUBJECTS = [
  'Acompañamiento Integral en el Aula',
  'Robótica Educativa',
  'Computación',
  'Matemática',
  'Lengua y Literatura',
  'Ciencias Naturales',
  'Estudios Sociales',
  'Inglés',
  'Educación Física',
  'Educación Cultural y Artística',
  'Animación a la Lectura',
  'Orientación Vocacional y Profesional',
  'Emprendimiento y Gestión',
  'Biología',
  'Física',
  'Química',
  'Historia',
  'Filosofía',
  'Educación para la Ciudadanía',
];

interface WeeklyHoursControlProps {
  value: number;
  onChange: (nextHours: number) => void;
}

const WeeklyHoursControl: React.FC<WeeklyHoursControlProps> = ({ value, onChange }) => {
  const [draft, setDraft] = useState<string>(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commitValue = (raw: string) => {
    const parsed = parseInt(raw, 10);
    if (Number.isNaN(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.max(1, Math.min(20, parsed));
    setDraft(String(clamped));
    if (clamped !== value) {
      onChange(clamped);
    }
  };

  return (
    <div className="inline-flex items-center justify-end gap-1">
      <button
        type="button"
        onClick={() => onChange(Math.max(1, value - 1))}
        disabled={value <= 1}
        aria-label="Disminuir horas"
        className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition-colors"
      >
        <Minus className="w-3.5 h-3.5" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        maxLength={2}
        value={draft}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '');
          setDraft(digits);
          if (digits !== '') {
            const parsed = parseInt(digits, 10);
            if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 20) {
              onChange(parsed);
            }
          }
        }}
        onBlur={() => commitValue(draft)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commitValue(draft);
            (e.target as HTMLInputElement).blur();
          }
        }}
        aria-label="Horas por semana"
        className="w-12 px-1.5 py-1 text-center text-xs font-mono border border-slate-200 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white"
      />
      <button
        type="button"
        onClick={() => onChange(Math.min(20, value + 1))}
        disabled={value >= 20}
        aria-label="Aumentar horas"
        className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition-colors"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

function inferIllustration(name: string): SubjectIllustrationType {
  const lower = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (lower.includes('comput') || lower.includes('informatic')) return 'computacion';
  if (lower.includes('robot') || lower.includes('mecatr')) return 'robotica';
  if (lower.includes('mat')) return 'matematica';
  if (lower.includes('leng') || lower.includes('ingl') || lower.includes('lectur')) return 'lengua';
  if (
    lower.includes('cienc') ||
    lower.includes('quim') ||
    lower.includes('biol') ||
    (lower.includes('fisic') && !lower.includes('educ'))
  ) {
    return 'ciencias';
  }
  return 'general';
}

interface CoordinatorWorkloadProps {
  activeRole?: UserRole;
  actorName?: string;
  currentTeacher?: TeacherProfile;
  onNavigateSection?: (section: string) => void;
  onSwitchRole?: (role: UserRole) => void;
  onOpenNormativaModal?: () => void;
}

export const CoordinatorWorkload: React.FC<CoordinatorWorkloadProps> = ({
  activeRole = 'coordinador',
  actorName = 'Coordinación Académica',
  currentTeacher,
  onNavigateSection,
  onSwitchRole,
  onOpenNormativaModal,
}) => {
  const {
    state,
    assignSubjectTeacher,
    saveTeacherWorkload,
    removeSubjectAssignment,
    addTeacher,
    updateTeacher,
    bulkUpsertTeachers,
    applyOfficialRoster2026,
    addSubject,
    clearSchedule,
    cloudConnected,
    cloudSyncing,
    emailPasswordDisabled,
    cedulaAccessProvisioning,
    cedulaProvisionError,
    cedulaProvisionFailedCount,
    firebaseUser,
    isSchoolMemberView,
    canManageDirectory,
    schoolMembers,
    pendingSyncCount,
    localSaveWarning,
    signInGoogle,
    provisionTeacherAccess,
    refreshTeachersFromCloud,
    importBackupState,
  } = useSchool();

  const cedulaProvisionedCount = useMemo(
    () =>
      schoolMembers.filter(
        (m) => m.active && m.email.toLowerCase().startsWith('ci.')
      ).length,
    [schoolMembers]
  );

  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [teacherFilter, setTeacherFilter] = useState<string>('all');
  const [teacherSearch, setTeacherSearch] = useState<string>('');
  const [reloadingCloud, setReloadingCloud] = useState<boolean>(false);
  const [connectingCloud, setConnectingCloud] = useState<boolean>(false);

  // Panels visibility
  const [showTeacherForm, setShowTeacherForm] = useState(false);
  const [editingTeacherId, setEditingTeacherId] = useState<string | null>(null);
  const [showAddAssignment, setShowAddAssignment] = useState(false);
  const [showMieePanel, setShowMieePanel] = useState(false);
  const showMieeAccess = canViewMieeConfig(activeRole);
  const [showCsvPanel, setShowCsvPanel] = useState(false);
  const [confirmClearSchedules, setConfirmClearSchedules] = useState(false);
  const [showRosterSyncPanel, setShowRosterSyncPanel] = useState(false);
  const [includeSampleRat, setIncludeSampleRat] = useState(true);
  const [syncingRoster, setSyncingRoster] = useState(false);
  const [showNormativaModal, setShowNormativaModal] = useState(false);
  const [showAuthorizedStaffModal, setShowAuthorizedStaffModal] = useState(false);

  // Feedback message
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
    canTryRedirect?: boolean;
    unauthorizedHost?: string;
  } | null>(null);
  const [cloudInlineStatus, setCloudInlineStatus] = useState<{
    type: 'success' | 'error';
    text: string;
    unauthorizedHost?: string;
  } | null>(null);
  const [copiedDomainHost, setCopiedDomainHost] = useState(false);

  // Pending workload edits per subjectId (allows editing and explicitly clicking "Guardar Carga Horaria")
  const [pendingEdits, setPendingEdits] = useState<
    Record<string, { teacherId: string; weeklyHours: number }>
  >({});

  // Create / edit teacher form state
  const [tCedula, setTCedula] = useState('');
  const [tName, setTName] = useState('');
  const [tTitle, setTTitle] = useState('Docente de Planta');
  const [tSpecialty, setTSpecialty] = useState('');
  const [tRoles, setTRoles] = useState<UserRole[]>(['docente']);
  const [tTutorCourseId, setTTutorCourseId] = useState('');

  // Quick assignment form (top or selected teacher workbench)
  const [aCourseId, setACourseId] = useState(state.courses[0]?.id ?? '');
  const [aTeacherId, setATeacherId] = useState(state.teachers[0]?.id ?? '');
  const [aSubName, setASubName] = useState(STANDARD_SUBJECTS[0]);
  const [aCustomSubName, setACustomSubName] = useState('');
  const [aHours, setAHours] = useState('2');

  // Selected-teacher quick assign state (reassign existing subject OR create new subject)
  const [quickCourseId, setQuickCourseId] = useState(state.courses[0]?.id ?? '');
  const [quickMode, setQuickMode] = useState<'existing' | 'new'>('new');
  const [quickExistingSubId, setQuickExistingSubId] = useState('');
  const [quickNewSubName, setQuickNewSubName] = useState(STANDARD_SUBJECTS[0]);
  const [quickCustomSubName, setQuickCustomSubName] = useState('');
  const [quickHours, setQuickHours] = useState('2');

  // CSV & full JSON backup import state
  const csvFileInputRef = useRef<HTMLInputElement | null>(null);
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);
  const [csvFileName, setCsvFileName] = useState('');
  const [csvParsed, setCsvParsed] = useState<ParsedTeachersCsvResult | null>(null);
  const [csvImporting, setCsvImporting] = useState(false);

  const orderedCourses = useMemo(
    () => [...state.courses].sort((a, b) => a.order - b.order),
    [state.courses]
  );

  const sortedTeachers = useMemo(
    () =>
      [...state.teachers].sort((a, b) =>
        a.fullName.localeCompare(b.fullName, 'es', { sensitivity: 'base' })
      ),
    [state.teachers]
  );

  const visibleSummaryTeachers = useMemo(() => {
    const q = teacherSearch.trim().toLowerCase();
    if (!q) return sortedTeachers;
    return sortedTeachers.filter(
      (t) =>
        t.fullName.toLowerCase().includes(q) ||
        (t.cedula ?? '').toLowerCase().includes(q) ||
        (t.specialty ?? '').toLowerCase().includes(q)
    );
  }, [sortedTeachers, teacherSearch]);

  const subjectOptions = useMemo(() => {
    const seen = new Set<string>(STANDARD_SUBJECTS.map((s) => s.trim().toLowerCase()));
    const list = [...STANDARD_SUBJECTS];
    for (const sub of state.subjects) {
      const clean = sub.name.trim();
      const key = clean.toLowerCase();
      if (clean.length >= 2 && !seen.has(key)) {
        seen.add(key);
        list.push(clean);
      }
    }
    return list;
  }, [state.subjects]);

  useEffect(() => {
    if (
      orderedCourses.length > 0 &&
      (!aCourseId || !orderedCourses.some((c) => c.id === aCourseId))
    ) {
      setACourseId(orderedCourses[0].id);
    }
    if (
      orderedCourses.length > 0 &&
      (!quickCourseId || !orderedCourses.some((c) => c.id === quickCourseId))
    ) {
      setQuickCourseId(orderedCourses[0].id);
    }
  }, [orderedCourses, aCourseId, quickCourseId]);

  useEffect(() => {
    if (teacherFilter !== 'all' && state.teachers.some((t) => t.id === teacherFilter)) {
      setATeacherId(teacherFilter);
    } else if (
      state.teachers.length > 0 &&
      (!aTeacherId || !state.teachers.some((t) => t.id === aTeacherId))
    ) {
      setATeacherId(state.teachers[0].id);
    }
  }, [teacherFilter, state.teachers, aTeacherId]);

  const selectedTeacher = useMemo(
    () => (teacherFilter === 'all' ? null : state.teachers.find((t) => t.id === teacherFilter) ?? null),
    [teacherFilter, state.teachers]
  );

  const subjectsForQuickCourse = useMemo(
    () => state.subjects.filter((s) => s.courseId === quickCourseId),
    [state.subjects, quickCourseId]
  );

  useEffect(() => {
    if (subjectsForQuickCourse.length > 0) {
      if (!subjectsForQuickCourse.some((s) => s.id === quickExistingSubId)) {
        setQuickExistingSubId(subjectsForQuickCourse[0].id);
      }
    } else {
      setQuickExistingSubId('');
    }
  }, [subjectsForQuickCourse, quickExistingSubId]);

  const showFeedback = (text: string, type: 'success' | 'error' = 'success') => {
    setStatusMessage({ type, text });
    window.setTimeout(() => {
      setStatusMessage((prev) => (prev?.text === text ? null : prev));
    }, 6000);
  };

  const getEffectiveSubjectValues = (subId: string, baseTeacherId: string, baseHours: number) => {
    const draft = pendingEdits[subId];
    return {
      teacherId: draft?.teacherId ?? baseTeacherId,
      weeklyHours: draft?.weeklyHours ?? baseHours,
      isDirty: Boolean(draft),
    };
  };

  const filteredSubjects = useMemo(() => {
    return state.subjects
      .map((sub) => ({
        sub,
        course: state.courses.find((c) => c.id === sub.courseId),
      }))
      .filter(
        (item): item is { sub: typeof item.sub; course: NonNullable<typeof item.course> } =>
          Boolean(item.course)
      )
      .sort((a, b) => a.course.order - b.course.order)
      .filter(({ course, sub }) => {
        const effTeacherId = pendingEdits[sub.id]?.teacherId ?? sub.teacherId;
        if (courseFilter !== 'all' && course.id !== courseFilter) return false;
        if (teacherFilter !== 'all' && effTeacherId !== teacherFilter) return false;
        return true;
      });
  }, [state.subjects, state.courses, courseFilter, teacherFilter, pendingEdits]);

  const pendingCount = Object.keys(pendingEdits).length;

  const updateRowDraft = (
    subId: string,
    baseTeacherId: string,
    baseHours: number,
    patch: Partial<{ teacherId: string; weeklyHours: number }>
  ) => {
    setPendingEdits((prev) => {
      const current = prev[subId] ?? { teacherId: baseTeacherId, weeklyHours: baseHours };
      const next = { ...current, ...patch };
      if (next.teacherId === baseTeacherId && next.weeklyHours === baseHours) {
        const copy = { ...prev };
        delete copy[subId];
        return copy;
      }
      return { ...prev, [subId]: next };
    });
  };

  const handleSaveWorkload = () => {
    if (pendingCount > 0) {
      let savedCount = 0;
      for (const [subId, draft] of Object.entries(pendingEdits)) {
        assignSubjectTeacher(subId, draft.teacherId, draft.weeklyHours);
        savedCount += 1;
      }
      setPendingEdits({});
      showFeedback(
        `Carga horaria guardada y sincronizada (${savedCount} asignación${savedCount === 1 ? '' : 'es'} actualizada${savedCount === 1 ? '' : 's'}).`
      );
      return;
    }

    if (selectedTeacher) {
      const teacherSubs = state.subjects
        .filter((s) => s.teacherId === selectedTeacher.id)
        .map((s) => ({ subjectId: s.id, weeklyHours: s.weeklyHours }));
      saveTeacherWorkload(selectedTeacher.id, teacherSubs);
      showFeedback(
        `Carga horaria de ${selectedTeacher.fullName} verificada y guardada (${teacherSubs.length} cursos).`
      );
      return;
    }

    showFeedback('Toda la carga horaria ya se encuentra guardada y sincronizada.');
  };

  const activeTeacher =
    currentTeacher ??
    state.teachers.find((t) => t.roles.includes(activeRole)) ??
    state.teachers[0];

  const totalWeeklyHours = state.subjects
    .filter((s) => s.teacherId === activeTeacher?.id)
    .reduce((acc, s) => acc + s.weeklyHours, 0);

  const tutorCourse = activeTeacher?.tutorCourseId
    ? state.courses.find((c) => c.id === activeTeacher.tutorCourseId)
    : undefined;

  const handleRequestClearAllSchedules = () => {
    setConfirmClearSchedules(true);
  };

  const handleConfirmClearAllSchedules = () => {
    clearSchedule();
    setConfirmClearSchedules(false);
    showFeedback(
      'Se han vaciado todos los horarios de la institución (en blanco para llenado manual).'
    );
  };

  const handleReloadTeachersFromCloud = async () => {
    setReloadingCloud(true);
    try {
      const result = await refreshTeachersFromCloud();
      const accountLabel = firebaseUser?.email ? ` (${firebaseUser.email})` : '';
      const msg =
        result.totalCount > 2
          ? `Nube sincronizada${accountLabel}: ${result.totalCount} docente(s) en total (${result.cloudCount} en Firestore${
              result.pushedCount > 0
                ? ` y ${result.pushedCount} registro(s) subidos ahora`
                : ''
            }).`
          : `Conectado${accountLabel}. En Firestore solo hay ${result.totalCount} docente(s)${
              result.pushedCount > 0 ? ` (${result.pushedCount} subidos ahora)` : ''
            }. Si ves más docentes en otra ventana o Preview, verifica que tenga este mismo correo y pulsa este botón allí para subirlos.`;
      showFeedback(msg, 'success');
      setCloudInlineStatus({ type: 'success', text: msg });
    } catch (err) {
      const text = describeAuthError(err);
      showFeedback(text, 'error');
      setCloudInlineStatus({ type: 'error', text });
    } finally {
      setReloadingCloud(false);
    }
  };

  const handleConnectCloudAutoSave = async () => {
    setConnectingCloud(true);
    try {
      await signInGoogle();
      showFeedback('Nube conectada. Guardado automático activo.');
      setCloudInlineStatus({
        type: 'success',
        text: 'Nube conectada. Sincronizando registros...',
      });
      try {
        const result = await refreshTeachersFromCloud();
        setCloudInlineStatus({
          type: 'success',
          text: `Sincronizado: ${result.cloudCount} docente(s) en Firestore${
            result.pushedCount > 0 ? `, ${result.pushedCount} registro(s) subidos ahora` : ''
          }.`,
        });
      } catch {
        // Subscription listener will synchronize automatically.
      }
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      const text = describeAuthError(err);
      const unauthorizedHost =
        code === 'auth/unauthorized-domain' && typeof window !== 'undefined'
          ? window.location.hostname
          : undefined;
      setStatusMessage({
        type: 'error',
        text,
        canTryRedirect: code === 'auth/popup-blocked' && isStandaloneWindow(),
        unauthorizedHost,
      });
      setCloudInlineStatus({ type: 'error', text, unauthorizedHost });
    } finally {
      setConnectingCloud(false);
    }
  };

  const handleCopyHost = async (host: string) => {
    try {
      await navigator.clipboard.writeText(host);
      setCopiedDomainHost(true);
      window.setTimeout(() => setCopiedDomainHost(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleRedirectCloudSignIn = async () => {
    setConnectingCloud(true);
    try {
      await signInWithGoogleRedirect();
    } catch (err) {
      showFeedback(describeAuthError(err), 'error');
      setConnectingCloud(false);
    }
  };

  const handleExportBackup = () => {
    try {
      const payload = {
        version: 1,
        exportedAt: new Date().toISOString(),
        data: state,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `respaldo_khipuescolar_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showFeedback(
        `Respaldo completo descargado (${state.teachers.length} docentes, ${state.courses.length} cursos, ${state.subjects.length} asignaciones).`
      );
    } catch {
      showFeedback('No se pudo generar el archivo de respaldo en este navegador.', 'error');
    }
  };

  const handleImportBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? ''));
        const res = importBackupState(parsed);
        showFeedback(res.message, res.ok ? 'success' : 'error');
      } catch {
        showFeedback(
          'El archivo no tiene un formato JSON válido. Selecciona un respaldo (.json) exportado desde KhipuEscolar.',
          'error'
        );
      }
    };
    reader.onerror = () => {
      showFeedback('No se pudo leer el archivo seleccionado.', 'error');
    };
    reader.readAsText(file, 'utf-8');
  };

  const openCreateTeacherForm = () => {
    setEditingTeacherId(null);
    setTCedula('');
    setTName('');
    setTTitle('Docente de Planta');
    setTSpecialty('');
    setTRoles(['docente']);
    setTTutorCourseId('');
    setShowTeacherForm(true);
    setShowCsvPanel(false);
  };

  const openEditTeacherForm = (teacher: TeacherProfile) => {
    setEditingTeacherId(teacher.id);
    setTCedula(teacher.cedula);
    setTName(teacher.fullName);
    setTTitle(teacher.title || 'Docente de Planta');
    setTSpecialty(teacher.specialty || '');
    setTRoles(teacher.roles.length > 0 ? teacher.roles : ['docente']);
    setTTutorCourseId(teacher.tutorCourseId ?? '');
    setShowTeacherForm(true);
    setShowCsvPanel(false);
  };

  const toggleRoleInForm = (role: UserRole) => {
    setTRoles((prev) => {
      if (prev.includes(role)) {
        if (prev.length === 1) return prev;
        return prev.filter((r) => r !== role);
      }
      return [...prev, role];
    });
  };

  const handleSaveTeacherForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCedula = tCedula.trim();
    const cleanName = tName.trim();
    if (!/^\d{10}$/.test(cleanCedula)) {
      showFeedback('La cédula debe contener exactamente 10 dígitos numéricos.', 'error');
      return;
    }
    if (cleanName.length < 2) {
      showFeedback('Ingresa el nombre completo del docente o autoridad.', 'error');
      return;
    }

    const finalRoles: UserRole[] = tRoles.length > 0 ? tRoles : ['docente'];
    const finalTutorCourse = finalRoles.includes('tutor') && tTutorCourseId ? tTutorCourseId : undefined;

    if (editingTeacherId) {
      const existing = state.teachers.find((t) => t.id === editingTeacherId);
      if (!existing) return;
      if (state.teachers.some((t) => t.id !== editingTeacherId && t.cedula === cleanCedula)) {
        showFeedback(`Ya existe otro docente con la cédula ${cleanCedula}.`, 'error');
        return;
      }
      updateTeacher({
        ...existing,
        cedula: cleanCedula,
        password:
          !existing.password || existing.password === existing.cedula
            ? cleanCedula
            : existing.password,
        fullName: cleanName,
        title: tTitle.trim() || 'Docente de Planta',
        specialty: tSpecialty.trim() || 'Educación General',
        roles: finalRoles,
        tutorCourseId: finalTutorCourse,
      });
      setShowTeacherForm(false);
      setEditingTeacherId(null);
      showFeedback(`Ficha y cédula de ${cleanName} actualizadas correctamente.`);
      return;
    }

    if (state.teachers.some((t) => t.cedula === cleanCedula)) {
      showFeedback(`Ya existe un registro con la cédula ${cleanCedula}. Selecciónalo para editarlo.`, 'error');
      return;
    }

    addTeacher({
      cedula: cleanCedula,
      password: cleanCedula,
      fullName: cleanName,
      title: tTitle.trim() || 'Docente de Planta',
      specialty: tSpecialty.trim() || 'Educación General',
      roles: finalRoles,
      tutorCourseId: finalTutorCourse,
    });

    setShowTeacherForm(false);
    setTCedula('');
    setTName('');
    setTTitle('Docente de Planta');
    setTSpecialty('');
    setTRoles(['docente']);
    setTTutorCourseId('');
    showFeedback(
      `${cleanName} registrado correctamente. Selecciónalo en el resumen para asignar su carga horaria.`
    );
  };

  const handleAddAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    const teacher =
      state.teachers.find((t) => t.id === aTeacherId) ?? state.teachers[0];
    const course =
      orderedCourses.find((c) => c.id === aCourseId) ?? orderedCourses[0];
    const rawSubName =
      aSubName === '__custom__' ? aCustomSubName.trim() : aSubName.trim();
    if (!teacher || !course || rawSubName.length < 2) {
      showFeedback(
        'Selecciona un curso, docente y una asignatura válida (mínimo 2 letras).',
        'error'
      );
      return;
    }

    const hours = Math.max(1, Math.min(20, parseInt(aHours, 10) || 2));
    addSubject({
      courseId: course.id,
      name: rawSubName,
      shortCode: rawSubName.slice(0, 4).toUpperCase(),
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      weeklyHours: hours,
      accentColor: '#1d4ed8',
      illustrationType: inferIllustration(rawSubName),
    });

    setASubName(STANDARD_SUBJECTS[0]);
    setACustomSubName('');
    setShowAddAssignment(false);
    setCourseFilter('all');
    setTeacherFilter(teacher.id);
    showFeedback(
      `Asignatura "${rawSubName}" (${hours} h/sem) guardada para ${teacher.fullName} en ${course.shortName}.`
    );
  };

  const handleQuickAssignToSelectedTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeacher) return;

    const parsedHours = Math.max(1, Math.min(20, parseInt(quickHours, 10) || 2));

    if (quickMode === 'existing') {
      const targetSub = state.subjects.find((s) => s.id === quickExistingSubId);
      if (!targetSub) {
        showFeedback('Selecciona una asignatura existente para reasignar.', 'error');
        return;
      }
      assignSubjectTeacher(targetSub.id, selectedTeacher.id, parsedHours);
      setCourseFilter('all');
      showFeedback(
        `Asignatura "${targetSub.name}" asignada a ${selectedTeacher.fullName} (${parsedHours} h/sem) y guardada.`
      );
      return;
    }

    const course =
      orderedCourses.find((c) => c.id === quickCourseId) ?? orderedCourses[0];
    const subTitle =
      quickNewSubName === '__custom__'
        ? quickCustomSubName.trim()
        : quickNewSubName.trim();
    if (subTitle.length < 2 || !course) {
      showFeedback(
        'Selecciona un curso y una asignatura válida (mínimo 2 letras).',
        'error'
      );
      return;
    }

    saveTeacherWorkload(selectedTeacher.id, [], {
      courseId: course.id,
      name: subTitle,
      shortCode: subTitle.slice(0, 4).toUpperCase(),
      weeklyHours: parsedHours,
      accentColor: '#1d4ed8',
      illustrationType: inferIllustration(subTitle),
    });
    setQuickNewSubName(STANDARD_SUBJECTS[0]);
    setQuickCustomSubName('');
    setCourseFilter('all');
    showFeedback(
      `Materia "${subTitle}" (${parsedHours} h/sem) agregada y guardada en ${course.shortName} para ${selectedTeacher.fullName}.`
    );
  };

  const handleDownloadCsvTemplate = () => {
    const csvContent = generateTeachersCsvTemplate(orderedCourses);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'plantilla_docentes_roles.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCsvFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFileName(file.name);
    const text = await file.text();
    e.target.value = '';
    const parsed = parseTeachersCsv(text, orderedCourses, state.teachers);
    setCsvParsed(parsed);
    if (parsed.rows.length === 0) {
      showFeedback('El archivo CSV no contiene filas de datos válidas.', 'error');
    }
  };

  const handleConfirmCsvImport = async () => {
    if (!csvParsed) return;
    const validRows = csvParsed.rows.filter((r) => r.action !== 'error');
    if (validRows.length === 0) {
      showFeedback('No hay filas válidas para importar. Corrige los errores del CSV.', 'error');
      return;
    }
    setCsvImporting(true);
    try {
      const result = await bulkUpsertTeachers(
        validRows.map((r) => ({
          cedula: r.cedula,
          password: r.password,
          fullName: r.fullName,
          title: r.title,
          specialty: r.specialty,
          roles: r.roles,
          tutorCourseId: r.tutorCourseId,
        }))
      );
      setCsvParsed(null);
      setCsvFileName('');
      setShowCsvPanel(false);
      showFeedback(
        `Importación CSV completada: ${result.createdCount} nuevo${result.createdCount === 1 ? '' : 's'} y ${result.updatedCount} actualizado${result.updatedCount === 1 ? '' : 's'}.`
      );
    } finally {
      setCsvImporting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Sidebar (matching TeacherCoursesView design, adapted to management role) */}
      <aside className="lg:col-span-3 space-y-5">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-col items-center text-center space-y-3">
            <Avatar
              name={activeTeacher?.fullName ?? actorName}
              src={activeTeacher?.avatarUrl}
              size="lg"
            />
            <div className="space-y-1">
              <h2 className="text-base font-display font-bold text-slate-900">
                {activeTeacher?.fullName ?? actorName}
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                {activeTeacher?.title ?? USER_ROLE_LABELS[activeRole]}
              </p>
              {activeTeacher?.cedula && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-blue-50 text-blue-700 text-[11px] font-medium tabular-nums mt-1">
                  <span>Cédula: {activeTeacher.cedula}</span>
                </div>
              )}
              <div className="flex flex-wrap justify-center gap-1 pt-1.5">
                {(activeTeacher?.roles ?? [activeRole]).map((r) => (
                  <span
                    key={r}
                    className={`px-2 py-0.5 text-[11px] font-medium rounded-md border ${
                      r === activeRole
                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {USER_ROLE_LABELS[r]}
                  </span>
                ))}
              </div>
              {tutorCourse && (
                <p className="text-[11px] font-medium text-indigo-700 pt-1">
                  Tutor de: {tutorCourse.name}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-slate-100 text-xs">
            <div className="space-y-1">
              <span className="text-slate-500 font-medium block">Año Lectivo</span>
              <div className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 font-medium">
                {state.academicYear || '2026 - 2027'}
              </div>
            </div>
            <div className="space-y-1">
              <span className="text-slate-500 font-medium block">Institución</span>
              <div className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 font-medium truncate">
                {state.institutionName || 'Unidad Educativa Andes College'}
              </div>
            </div>
          </div>
        </div>

        {/* Management Navigation Sidebar */}
        <nav className="bg-white border border-slate-200/90 rounded-2xl p-3 shadow-sm space-y-1">
          <button
            type="button"
            onClick={() => onNavigateSection?.('coordinacion')}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-white bg-blue-700 shadow-sm transition-colors"
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" />
            <span>Carga Horaria</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection?.('cursos')}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <Users className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Cursos y Alumnos</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection?.('horarios')}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Horarios de Clases</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection?.('notas')}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <GraduationCap className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Libro de Notas (70%/30%)</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection?.('alertas')}
            className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium text-red-700 bg-red-50/70 hover:bg-red-100/80 transition-colors whitespace-nowrap"
          >
            <span className="inline-flex items-center gap-3">
              <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
              <span>Alertas Tempranas (RAT)</span>
            </span>
            {(state.earlyAlerts?.length ?? 0) > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold tabular-nums bg-white border border-red-200 rounded-md text-red-700">
                {state.earlyAlerts.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection?.('tutoriales')}
            className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-blue-700 bg-blue-50/80 hover:bg-blue-100 transition-colors whitespace-nowrap"
          >
            <span className="inline-flex items-center gap-3">
              <PlayCircle className="w-4 h-4 text-blue-700 shrink-0" />
              <span>Tutoriales</span>
            </span>
            <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold bg-white border border-blue-200 rounded-md text-blue-700">
              VIDEO RAT
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection?.('resumen')}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <LayoutDashboard className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Resumen Institucional</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onOpenNormativaModal ? onOpenNormativaModal() : setShowNormativaModal(true)
            }
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors mt-2"
          >
            <Scale className="w-4 h-4 text-purple-600 shrink-0" />
            <span>Normativa 2026 & Guías</span>
          </button>
          {activeTeacher?.roles.includes('docente') && onSwitchRole && (
            <button
              type="button"
              onClick={() => onSwitchRole('docente')}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition-colors mt-1"
            >
              <BookOpen className="w-4 h-4 text-indigo-600 shrink-0" />
              <span className="truncate">
                Vista Docente ({totalWeeklyHours}h)
              </span>
            </button>
          )}
        </nav>
      </aside>

      {/* Main Content Column */}
      <div className="lg:col-span-9 space-y-6 min-w-0">
        {/* Clean Full-Width Header Card */}
        <section className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-500">
              {USER_ROLE_LABELS[activeRole]} · Gestión de Distributivo Institucional
            </p>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
              Asignación de Carga Horaria y Personal
            </h1>
            <p className="text-sm text-slate-600">
              Registra docentes, tutores, rector, inspectores, DECE o secretaría de forma
              individual o mediante CSV, y asigna varias materias por curso a cada docente.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => (showTeacherForm ? setShowTeacherForm(false) : openCreateTeacherForm())}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Nuevo Docente / Rol</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCsvPanel((v) => !v);
                setShowTeacherForm(false);
                setShowRosterSyncPanel(false);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Importar CSV</span>
            </button>
            {canManageDirectory && (
              <button
                type="button"
                onClick={() => {
                  setShowRosterSyncPanel((v) => !v);
                  setShowCsvPanel(false);
                  setShowTeacherForm(false);
                }}
                className="px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Actualizar Nómina 2026</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAddAssignment((v) => !v)}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <BookPlus className="w-3.5 h-3.5" />
              <span>Asignar Materia</span>
            </button>
            <button
              type="button"
              onClick={handleSaveWorkload}
              className={`px-3 py-2 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                pendingCount > 0
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {pendingCount > 0
                  ? `Guardar Carga Horaria (${pendingCount})`
                  : 'Guardar Carga Horaria'}
              </span>
            </button>
            {showMieeAccess && (
              <button
                type="button"
                onClick={() => setShowMieePanel((v) => !v)}
                className={`px-3 py-2 text-xs font-medium rounded-lg border inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  showMieePanel
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'text-slate-700 bg-white border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Scale className="w-3.5 h-3.5" />
                <span>Configuración MIEE</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleRequestClearAllSchedules}
              className="px-3 py-2 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Vaciar Horarios</span>
            </button>
          </div>

          {showRosterSyncPanel && (
            <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-3">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-900">
                  Actualizar Nómina Oficial (Docentes y Estudiantes)
                </p>
                <p className="text-xs text-slate-700">
                  Actualiza las <strong>16 cédulas docentes verificadas</strong> sin perder roles ni horarios,
                  carga los <strong>73 estudiantes oficiales</strong> de 3.º EGB a 3.º BGU, y deja pendiente la cédula
                  de <strong>Lic. Tenezaca Guamán Carolina Rosario</strong> (llegó con 9 dígitos: <span className="font-mono">060442328</span>).
                </p>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeSampleRat}
                  onChange={(e) => setIncludeSampleRat(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span>
                  Incluir ejemplos de notas y RAT en Elemental (4.º EGB), Media (6.º EGB), Superior (10.º EGB) y BGU (1.º BGU)
                </span>
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={syncingRoster}
                  onClick={async () => {
                    setSyncingRoster(true);
                    try {
                      const res = await applyOfficialRoster2026({ includeSampleRat });
                      const pendingNote =
                        res.pendingCedulas.length > 0
                          ? ` Pendiente: ${res.pendingCedulas.join(', ')}.`
                          : '';
                      showFeedback(
                        `Nómina actualizada: ${res.teachersUpdated} cédulas docentes corregidas, ${res.teachersCreated} docentes nuevos, ${res.studentsSynced} estudiantes sincronizados${
                          res.sampleRatAdded > 0
                            ? ` y ${res.sampleRatAdded} ejemplos RAT cargados`
                            : ''
                        }.${pendingNote}`
                      );
                      setShowRosterSyncPanel(false);
                    } catch (err) {
                      showFeedback(
                        err instanceof Error
                          ? err.message
                          : 'No se pudo actualizar la nómina oficial.',
                        'error'
                      );
                    } finally {
                      setSyncingRoster(false);
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg whitespace-nowrap"
                >
                  {syncingRoster ? 'Sincronizando...' : 'Aplicar Nómina Oficial'}
                </button>
                <button
                  type="button"
                  disabled={syncingRoster}
                  onClick={() => setShowRosterSyncPanel(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {confirmClearSchedules && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-medium text-red-900">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>
                  ¿Confirmas vaciar todos los horarios de la institución? Quedarán en blanco
                  para llenado manual celda por celda.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleConfirmClearAllSchedules}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg whitespace-nowrap"
                >
                  Confirmar vaciado
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearSchedules(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </section>

      {showMieeAccess && showMieePanel && (
        <MieeConfigPanel activeRole={activeRole} actorName={actorName} />
      )}

      {statusMessage && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium flex flex-wrap items-center justify-between gap-3 ${
            statusMessage.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <div className="flex items-center gap-2 flex-1 min-w-[220px]">
            {statusMessage.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {statusMessage.unauthorizedHost && (
              <button
                type="button"
                onClick={() => void handleCopyHost(statusMessage.unauthorizedHost!)}
                className="px-3 py-1.5 text-xs font-semibold text-rose-800 bg-white border border-rose-300 hover:bg-rose-100 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>
                  {copiedDomainHost ? 'Dominio copiado' : `Copiar dominio (${statusMessage.unauthorizedHost})`}
                </span>
              </button>
            )}
            {statusMessage.canTryRedirect && (
              <button
                type="button"
                disabled={connectingCloud}
                onClick={handleRedirectCloudSignIn}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 disabled:opacity-60 rounded-lg whitespace-nowrap"
              >
                Entrar sin ventana emergente
              </button>
            )}
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-slate-500 hover:text-slate-800"
              aria-label="Cerrar notificación"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* CSV Bulk Import Panel */}
      {showCsvPanel && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Carga Masiva de Personal mediante Archivo CSV
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Columnas admitidas:{' '}
                <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">
                  cedula, nombres, titulo, especialidad, roles, curso_tutor, clave
                </code>
                . Roles múltiples separados por <code className="font-mono">;</code> (ej:{' '}
                <code className="font-mono">rector;docente</code>,{' '}
                <code className="font-mono">inspector;docente</code>,{' '}
                <code className="font-mono">dece;docente</code>,{' '}
                <code className="font-mono">tutor;docente</code>,{' '}
                <code className="font-mono">secretaria</code>).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDownloadCsvTemplate}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Descargar Plantilla CSV</span>
              </button>
              <button
                type="button"
                onClick={() => csvFileInputRef.current?.click()}
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Seleccionar Archivo CSV</span>
              </button>
              <input
                ref={csvFileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => setShowCsvPanel(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700"
                aria-label="Cerrar panel CSV"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {csvParsed && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs">
                <div className="flex flex-wrap items-center gap-4 tabular-nums">
                  <span className="font-medium text-slate-700">Archivo: {csvFileName}</span>
                  <span className="text-slate-600">Total filas: {csvParsed.summary.total}</span>
                  <span className="font-medium text-emerald-700">
                    Nuevos: {csvParsed.summary.toCreate}
                  </span>
                  <span className="font-medium text-blue-700">
                    Actualizaciones: {csvParsed.summary.toUpdate}
                  </span>
                  {csvParsed.summary.errors > 0 && (
                    <span className="font-semibold text-rose-700">
                      Con errores: {csvParsed.summary.errors}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCsvParsed(null);
                      setCsvFileName('');
                    }}
                    className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                  >
                    Limpiar
                  </button>
                  <button
                    type="button"
                    disabled={csvImporting || csvParsed.summary.valid === 0}
                    onClick={handleConfirmCsvImport}
                    className="px-3.5 py-1.5 text-xs font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {csvImporting
                      ? 'Importando...'
                      : `Confirmar Importación (${csvParsed.summary.valid} válidos)`}
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto max-h-72 border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium sticky top-0">
                    <tr>
                      <th className="py-2 px-3">Fila</th>
                      <th className="py-2 px-3">Estado</th>
                      <th className="py-2 px-3">Cédula</th>
                      <th className="py-2 px-3">Nombres</th>
                      <th className="py-2 px-3">Especialidad</th>
                      <th className="py-2 px-3">Roles</th>
                      <th className="py-2 px-3">Tutoría</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {csvParsed.rows.map((row) => (
                      <tr
                        key={`${row.rowNumber}-${row.cedula}`}
                        className={row.action === 'error' ? 'bg-rose-50/50' : 'bg-white'}
                      >
                        <td className="py-2 px-3 font-mono tabular-nums text-slate-500">
                          {row.rowNumber}
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded font-medium ${
                              row.action === 'create'
                                ? 'bg-emerald-100 text-emerald-800'
                                : row.action === 'update'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {row.action === 'create'
                              ? 'Nuevo'
                              : row.action === 'update'
                                ? 'Actualizar'
                                : 'Error'}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-mono tabular-nums text-slate-700">
                          {row.cedula || '—'}
                        </td>
                        <td className="py-2 px-3 font-medium text-slate-900">
                          <div>{row.fullName || '—'}</div>
                          {row.errors.length > 0 && (
                            <div className="text-[11px] text-rose-700 mt-0.5">
                              {row.errors.join(' ')}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-3 text-slate-600">{row.specialty}</td>
                        <td className="py-2 px-3">
                          <div className="flex flex-wrap gap-1">
                            {row.roles.map((r) => (
                              <span
                                key={r}
                                className="px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded text-[11px]"
                              >
                                {USER_ROLE_LABELS[r]}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          {row.tutorCourseLabel ?? '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Create / Edit Teacher & Institutional Roles Form */}
      {showTeacherForm && (
        <form
          onSubmit={handleSaveTeacherForm}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              {editingTeacherId ? 'Editar Perfil y Roles Institucionales' : 'Registrar Nuevo Docente o Autoridad'}
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowTeacherForm(false);
                setEditingTeacherId(null);
              }}
              className="text-slate-400 hover:text-slate-700"
              aria-label="Cerrar formulario docente"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
                Nombres y Apellidos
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
                Título Profesional
              </label>
              <input
                type="text"
                value={tTitle}
                onChange={(e) => setTTitle(e.target.value)}
                placeholder="Licenciado / Ingeniero / Magíster"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Especialidad / Área
              </label>
              <input
                type="text"
                value={tSpecialty}
                onChange={(e) => setTSpecialty(e.target.value)}
                placeholder="Matemática / Inglés / Gestión"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-medium text-slate-700">
                Roles Institucionales (puedes combinar autoridad o apoyo con Docencia)
              </label>
              <span className="text-[11px] text-slate-500">
                Rector, Inspector, DECE, Tutor y Secretaría también pueden dictar clases asignadas.
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {ALL_USER_ROLES.map((role) => {
                const active = tRoles.includes(role);
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => toggleRoleInForm(role)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {USER_ROLE_LABELS[role]}
                  </button>
                );
              })}
            </div>
          </div>

          {tRoles.includes('tutor') && (
            <div className="max-w-sm">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Curso Asignado como Tutor (opcional)
              </label>
              <select
                value={tTutorCourseId}
                onChange={(e) => setTTutorCourseId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="">Sin curso específico asignado</option>
                {orderedCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.shortName})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center gap-2 pt-2">
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {editingTeacherId ? 'Guardar Cambios de Ficha' : 'Guardar Docente'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowTeacherForm(false);
                setEditingTeacherId(null);
              }}
              className="px-3 py-2 text-xs text-slate-600 hover:text-slate-900"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* Top Quick Subject Assignment Form */}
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
            <label className="block text-xs font-medium text-slate-700 mb-1">Asignatura</label>
            <div className="flex items-center gap-2">
              <SubjectSvgIcon
                size="sm"
                subjectTitle={aSubName === '__custom__' ? aCustomSubName || 'Asignatura' : aSubName}
                illustrationType={inferIllustration(
                  aSubName === '__custom__' ? aCustomSubName || 'Asignatura' : aSubName
                )}
                courseOrder={orderedCourses.find((c) => c.id === aCourseId)?.order ?? 1}
              />
              <select
                value={aSubName}
                onChange={(e) => setASubName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {subjectOptions.map((subj) => (
                  <option key={subj} value={subj}>
                    {subj}
                  </option>
                ))}
                <option value="__custom__">Otra asignatura (escribir)</option>
              </select>
            </div>
            {aSubName === '__custom__' && (
              <input
                type="text"
                value={aCustomSubName}
                onChange={(e) => setACustomSubName(e.target.value)}
                placeholder="Nombre de la asignatura"
                className="w-full mt-2 px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              />
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Docente / Autoridad
            </label>
            <select
              value={aTeacherId}
              onChange={(e) => setATeacherId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {sortedTeachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Horas / Semana</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={2}
              value={aHours}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setAHours(e.target.value.replace(/\D/g, ''))}
              onBlur={() => {
                const parsed = parseInt(aHours, 10);
                setAHours(String(Number.isNaN(parsed) ? 2 : Math.max(1, Math.min(20, parsed))));
              }}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg tabular-nums"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              Asignar y Guardar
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Resumen de Carga Horaria por Docente y Autoridad ({state.teachers.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Mostrando {visibleSummaryTeachers.length} de {state.teachers.length} perfiles
              registrados (selecciona un docente para asignar cursos y materias).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={backupFileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportBackupFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={handleExportBackup}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
              title="Descargar copia completa de docentes, cursos, materias, horarios y notas"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Exportar Respaldo (.json)</span>
            </button>
            <button
              type="button"
              onClick={() => backupFileInputRef.current?.click()}
              className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 inline-flex items-center gap-1.5 whitespace-nowrap"
              title="Cargar copia completa sin iniciar sesión con Google"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Importar Respaldo (.json)</span>
            </button>
            <button
              type="button"
              disabled={reloadingCloud || cloudSyncing || connectingCloud}
              onClick={cloudConnected ? handleReloadTeachersFromCloud : handleConnectCloudAutoSave}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap border ${
                cloudConnected
                  ? 'text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                  : 'text-blue-700 bg-blue-50 border-blue-200 hover:bg-blue-100'
              }`}
              title={
                cloudConnected
                  ? 'Auto-guardado activo en la nube. Clic para recargar.'
                  : 'Conecta la cuenta Google del administrador una vez para activar guardado automático'
              }
            >
              {cloudConnected ? (
                <RefreshCw
                  className={`w-3.5 h-3.5 ${reloadingCloud || cloudSyncing ? 'animate-spin' : ''}`}
                />
              ) : (
                <Cloud
                  className={`w-3.5 h-3.5 ${connectingCloud ? 'animate-pulse' : ''}`}
                />
              )}
              <span>
                {cloudConnected
                  ? cloudSyncing
                    ? 'Sincronizando...'
                    : 'Auto-guardado en nube activo'
                  : connectingCloud
                    ? 'Conectando...'
                    : pendingSyncCount > 0
                      ? `Conectar Nube (${pendingSyncCount} pend.)`
                      : 'Conectar Nube (Auto-guardado)'}
              </span>
            </button>
            {!isSchoolMemberView && cloudConnected && (
              <button
                type="button"
                disabled={cedulaAccessProvisioning}
                onClick={async () => {
                  const res = await provisionTeacherAccess(undefined, { force: true });
                  if (res.operationNotAllowed) {
                    setCloudInlineStatus({
                      type: 'error',
                      text: 'Falta habilitar "Correo electrónico/contraseña" una sola vez en Firebase Console → Authentication → Sign-in method.',
                    });
                  } else {
                    setCloudInlineStatus({
                      type: 'success',
                      text: `Accesos directos por cédula actualizados (${res.provisioned} nuevos, ${res.alreadyActive} activos).`,
                    });
                  }
                }}
                className="px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                title="Sincronizar acceso directo con cédula y contraseña para todos los docentes"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${cedulaAccessProvisioning ? 'animate-spin' : ''}`}
                />
                <span>
                  {cedulaAccessProvisioning
                    ? 'Activando cédulas...'
                    : `Accesos Cédula (${cedulaProvisionedCount}/${state.teachers.length})`}
                </span>
              </button>
            )}
            {!isSchoolMemberView && (
              <button
                type="button"
                onClick={() => setShowAuthorizedStaffModal(true)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                title="Gestionar personal autorizado y accesos activos"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-blue-700" />
                <span>
                  Personal Activo{schoolMembers.length > 0 ? ` (${schoolMembers.length})` : ''}
                </span>
              </button>
            )}
            {teacherFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setTeacherFilter('all')}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
              >
                Ver todos los docentes
              </button>
            )}
          </div>
        </div>

        {(cloudConnected || cloudInlineStatus) && (
          <div
            className={`px-3 py-2 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2 ${
              cloudInlineStatus?.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            <span className="flex-1 min-w-[220px]">
              {cloudInlineStatus ? (
                cloudInlineStatus.text
              ) : (
                <>
                  Cuenta conectada:{' '}
                  <strong>{firebaseUser?.email ?? 'Google verificado'}</strong> (ID:{' '}
                  {firebaseUser?.uid ? firebaseUser.uid.slice(0, 6) : '---'}) ·{' '}
                  {state.teachers.length} docente(s) y {state.schedule.length} bloque(s) cargados.
                </>
              )}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {cloudInlineStatus?.unauthorizedHost && (
                <button
                  type="button"
                  onClick={() => void handleCopyHost(cloudInlineStatus.unauthorizedHost!)}
                  className="px-2.5 py-1 text-[11px] font-semibold text-rose-800 bg-white border border-rose-300 hover:bg-rose-100 rounded-md inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Copy className="w-3 h-3" />
                  <span>{copiedDomainHost ? 'Copiado' : 'Copiar dominio'}</span>
                </button>
              )}
              {cloudInlineStatus && (
                <button
                  type="button"
                  onClick={() => setCloudInlineStatus(null)}
                  className="text-slate-400 hover:text-slate-700 shrink-0"
                  aria-label="Cerrar estado"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {cloudConnected &&
          !isSchoolMemberView &&
          !emailPasswordDisabled &&
          (cedulaProvisionError ||
            cedulaProvisionFailedCount > 0 ||
            (!cedulaAccessProvisioning && cedulaProvisionedCount < state.teachers.length)) && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-semibold">
                    {cedulaProvisionError
                      ? 'Hubo un problema al activar algunos accesos por cédula'
                      : `Faltan ${Math.max(
                          0,
                          state.teachers.length - cedulaProvisionedCount
                        )} docente(s) por activar acceso directo con cédula`}
                  </p>
                  <p className="text-amber-900">
                    {cedulaProvisionError ??
                      `Actualmente hay ${cedulaProvisionedCount} de ${state.teachers.length} perfiles activos en la nube. Pulsa "Activar cédulas faltantes" para que todos los docentes carguen su horario desde cualquier navegador o celular.`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={cedulaAccessProvisioning}
                onClick={async () => {
                  const res = await provisionTeacherAccess(undefined, { force: true });
                  if (!res.operationNotAllowed) {
                    setCloudInlineStatus({
                      type: res.failed > 0 ? 'error' : 'success',
                      text:
                        res.failed > 0
                          ? `Se activaron ${res.provisioned + res.alreadyActive} cédula(s), pero ${res.failed} fallaron. Intenta de nuevo en unos segundos.`
                          : `Accesos por cédula activos (${res.provisioned} nuevos, ${res.alreadyActive} activos).`,
                    });
                  }
                }}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${cedulaAccessProvisioning ? 'animate-spin' : ''}`}
                />
                <span>
                  {cedulaAccessProvisioning ? 'Activando...' : 'Activar cédulas faltantes'}
                </span>
              </button>
            </div>
          )}

        {cloudConnected && !isSchoolMemberView && emailPasswordDisabled && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">
                  Falta un paso único en Firebase para activar el acceso directo por cédula
                </p>
                <p className="text-amber-900">
                  En Firebase Console abre{' '}
                  <strong>
                    Authentication → Sign-in method → Agregar proveedor → Correo electrónico/contraseña
                  </strong>
                  , actívalo y guarda. Luego haz clic en{' '}
                  <strong>Reintentar activación por cédula</strong>.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={cedulaAccessProvisioning}
              onClick={async () => {
                const res = await provisionTeacherAccess(undefined, { force: true });
                if (!res.operationNotAllowed) {
                  setCloudInlineStatus({
                    type: 'success',
                    text: `¡Listo! Accesos por cédula activados (${res.provisioned} nuevos, ${res.alreadyActive} activos).`,
                  });
                }
              }}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${cedulaAccessProvisioning ? 'animate-spin' : ''}`}
              />
              <span>Reintentar activación por cédula</span>
            </button>
          </div>
        )}

        {localSaveWarning && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>{localSaveWarning}</span>
          </div>
        )}

        {!cloudConnected && (state.teachers.length <= 2 || pendingSyncCount > 0) && (
          <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-slate-800">
              <AlertCircle className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
              <span>
                {pendingSyncCount > 0 ? (
                  <>
                    Tienes <strong>{pendingSyncCount} cambio(s) guardado(s) localmente</strong>{' '}
                    pendiente(s) de subir. Conecta la cuenta Google del administrador una vez en
                    este equipo para activar el <strong>guardado automático</strong> y cargar a
                    todos los docentes y horarios desde la nube.
                  </>
                ) : (
                  <>
                    Para cargar a <strong>todos los docentes, horarios y cambios guardados</strong>{' '}
                    de forma automática en este equipo, conecta la cuenta Google del administrador
                    una sola vez. No necesitas subir archivos <strong>.json</strong> manualmente.
                  </>
                )}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={connectingCloud}
                onClick={handleConnectCloudAutoSave}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>
                  {connectingCloud ? 'Conectando...' : 'Conectar Nube (Auto-guardado)'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => backupFileInputRef.current?.click()}
                className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-blue-200 hover:bg-blue-100 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                title="Respaldo manual opcional"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Respaldo (.json)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCsvPanel(true);
                  setShowTeacherForm(false);
                }}
                className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-blue-200 hover:bg-blue-100 rounded-lg whitespace-nowrap"
              >
                Importar CSV
              </button>
            </div>
          </div>
        )}

        {state.teachers.length > 4 && (
          <div className="relative max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={teacherSearch}
              onChange={(e) => setTeacherSearch(e.target.value)}
              placeholder="Buscar docente por nombre o cédula..."
              className="w-full pl-8 pr-8 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            {teacherSearch && (
              <button
                type="button"
                onClick={() => setTeacherSearch('')}
                aria-label="Limpiar búsqueda de docente"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {visibleSummaryTeachers.map((tch) => {
            const subs = state.subjects.filter((s) => {
              const effTeacherId = pendingEdits[s.id]?.teacherId ?? s.teacherId;
              return effTeacherId === tch.id;
            });
            const totalHours = subs.reduce(
              (acc, s) => acc + (pendingEdits[s.id]?.weeklyHours ?? s.weeklyHours),
              0
            );
            const isSelected = teacherFilter === tch.id;
            const tutorCourse = tch.tutorCourseId
              ? state.courses.find((c) => c.id === tch.tutorCourseId)
              : undefined;

            return (
              <button
                key={tch.id}
                type="button"
                onClick={() => setTeacherFilter(isSelected ? 'all' : tch.id)}
                className={`text-left p-3.5 rounded-lg border transition-colors space-y-1.5 ${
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
                <div className="flex flex-wrap gap-1">
                  {tch.roles.slice(0, 3).map((r) => (
                    <span
                      key={r}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                        isSelected
                          ? 'bg-slate-800 text-slate-200'
                          : 'bg-white border border-slate-200 text-slate-700'
                      }`}
                    >
                      {USER_ROLE_LABELS[r]}
                    </span>
                  ))}
                  {tutorCourse && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                        isSelected
                          ? 'bg-blue-800 text-blue-100'
                          : 'bg-blue-50 text-blue-800 border border-blue-200'
                      }`}
                    >
                      Tutor: {tutorCourse.shortName}
                    </span>
                  )}
                </div>
                <div className="pt-1 flex items-center justify-between gap-2 text-xs tabular-nums">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {subs.length > 0 && (
                      <div className="flex items-center -space-x-1 shrink-0">
                        {Array.from(new Map(subs.map((s) => [s.name, s])).values())
                          .slice(0, 3)
                          .map((subItem) => {
                            const crs = state.courses.find((c) => c.id === subItem.courseId);
                            return (
                              <SubjectSvgIcon
                                key={subItem.id}
                                size="xs"
                                subjectTitle={subItem.name}
                                illustrationType={subItem.illustrationType}
                                courseOrder={crs?.order ?? 1}
                                className={
                                  isSelected
                                    ? 'ring-1 ring-slate-900'
                                    : 'ring-1 ring-white'
                                }
                              />
                            );
                          })}
                      </div>
                    )}
                    <span className={`truncate ${isSelected ? 'text-slate-300' : 'text-slate-600'}`}>
                      {subs.length} cursos
                    </span>
                  </div>
                  <span className="font-mono font-semibold shrink-0">{totalHours} h/sem</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Teacher Quick Workbench */}
      {selectedTeacher && (
        <section className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  {selectedTeacher.fullName}
                </h2>
                {selectedTeacher.roles.map((r) => (
                  <span
                    key={r}
                    className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px] font-medium text-slate-700"
                  >
                    {USER_ROLE_LABELS[r]}
                  </span>
                ))}
              </div>
              <p className="text-xs text-slate-600 font-mono tabular-nums">
                C.I. {selectedTeacher.cedula} · {selectedTeacher.title} ·{' '}
                {selectedTeacher.specialty}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openEditTeacherForm(selectedTeacher)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Editar Roles / Ficha</span>
              </button>
              <button
                type="button"
                onClick={handleSaveWorkload}
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Guardar Carga Horaria</span>
              </button>
            </div>
          </div>

          <form
            onSubmit={handleQuickAssignToSelectedTeacher}
            className="bg-white border border-slate-200 rounded-lg p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-800">
                Agregar o Reasignar Curso y Materia a {selectedTeacher.fullName}
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setQuickMode('new')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                    quickMode === 'new' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Nueva Asignatura en Curso
                </button>
                <button
                  type="button"
                  onClick={() => setQuickMode('existing')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                    quickMode === 'existing'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  Reasignar Materia Existente
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Curso</label>
                <select
                  value={quickCourseId}
                  onChange={(e) => setQuickCourseId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {orderedCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {quickMode === 'new' ? (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nombre de la Asignatura
                  </label>
                  <div className="flex items-center gap-2">
                    <SubjectSvgIcon
                      size="sm"
                      subjectTitle={
                        quickNewSubName === '__custom__'
                          ? quickCustomSubName || 'Asignatura'
                          : quickNewSubName
                      }
                      illustrationType={inferIllustration(
                        quickNewSubName === '__custom__'
                          ? quickCustomSubName || 'Asignatura'
                          : quickNewSubName
                      )}
                      courseOrder={orderedCourses.find((c) => c.id === quickCourseId)?.order ?? 1}
                    />
                    <select
                      value={quickNewSubName}
                      onChange={(e) => setQuickNewSubName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    >
                      {subjectOptions.map((subj) => (
                        <option key={subj} value={subj}>
                          {subj}
                        </option>
                      ))}
                      <option value="__custom__">Otra asignatura (escribir)</option>
                    </select>
                  </div>
                  {quickNewSubName === '__custom__' && (
                    <input
                      type="text"
                      value={quickCustomSubName}
                      onChange={(e) => setQuickCustomSubName(e.target.value)}
                      placeholder="Escribe la nueva asignatura"
                      className="w-full mt-2 px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    />
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Materia del Curso
                  </label>
                  <div className="flex items-center gap-2">
                    {(() => {
                      const activeQuickSub = subjectsForQuickCourse.find(
                        (s) => s.id === quickExistingSubId
                      );
                      return (
                        <SubjectSvgIcon
                          size="sm"
                          subjectTitle={activeQuickSub?.name ?? 'Asignatura'}
                          illustrationType={activeQuickSub?.illustrationType ?? 'general'}
                          courseOrder={orderedCourses.find((c) => c.id === quickCourseId)?.order ?? 1}
                        />
                      );
                    })()}
                    <select
                      value={quickExistingSubId}
                      onChange={(e) => setQuickExistingSubId(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    >
                      {subjectsForQuickCourse.length === 0 ? (
                        <option value="">Sin materias en este curso aún</option>
                      ) : (
                        subjectsForQuickCourse.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} (Actual: {s.teacherName})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Horas / Semana
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={2}
                  value={quickHours}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setQuickHours(e.target.value.replace(/\D/g, ''))}
                  onBlur={() => {
                    const parsed = parseInt(quickHours, 10);
                    setQuickHours(
                      String(Number.isNaN(parsed) ? 2 : Math.max(1, Math.min(20, parsed)))
                    );
                  }}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg tabular-nums"
                />
              </div>

              <div>
                <button
                  type="submit"
                  disabled={quickMode === 'existing' && subjectsForQuickCourse.length === 0}
                  className="w-full px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
                >
                  {quickMode === 'new' ? 'Agregar y Guardar' : 'Reasignar y Guardar'}
                </button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* Distributivo Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/60">
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-sm font-semibold text-slate-900">
              Distributivo Completo ({filteredSubjects.length} asignaciones)
            </div>
            {pendingCount > 0 && (
              <div className="inline-flex items-center gap-2 text-xs bg-amber-50 text-amber-900 border border-amber-200 px-2.5 py-1 rounded-md">
                <span>{pendingCount} cambio(s) sin guardar</span>
                <button
                  type="button"
                  onClick={() => setPendingEdits({})}
                  className="text-amber-800 underline hover:text-amber-950"
                >
                  Descartar
                </button>
                <button
                  type="button"
                  onClick={handleSaveWorkload}
                  className="px-2 py-0.5 bg-emerald-600 text-white rounded font-medium hover:bg-emerald-700"
                >
                  Guardar ahora
                </button>
              </div>
            )}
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
              <option value="all">Todos los docentes ({state.teachers.length})</option>
              {sortedTeachers.map((t) => (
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
                <th className="py-2.5 px-4">Docente / Autoridad Asignada</th>
                <th className="py-2.5 px-4 text-right">Horas / Semana</th>
                <th className="py-2.5 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredSubjects.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 px-6 text-center">
                    <p className="text-sm font-medium text-slate-800">
                      No hay asignaciones mostradas para el filtro actual.
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {selectedTeacher
                        ? `${selectedTeacher.fullName} aún no tiene materias asignadas${courseFilter !== 'all' ? ' en el curso filtrado' : ''}. Usa el formulario superior para asignarle una asignatura o limpia el filtro de curso.`
                        : 'Cambia el filtro de curso/docente o agrega una nueva asignatura.'}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                      {courseFilter !== 'all' && (
                        <button
                          type="button"
                          onClick={() => setCourseFilter('all')}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                        >
                          Mostrar todos los cursos
                        </button>
                      )}
                      {teacherFilter !== 'all' && (
                        <button
                          type="button"
                          onClick={() => setTeacherFilter('all')}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                        >
                          Ver todos los docentes
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredSubjects.map(({ sub, course }) => {
                  const eff = getEffectiveSubjectValues(sub.id, sub.teacherId, sub.weeklyHours);
                  return (
                    <tr
                      key={sub.id}
                      className={eff.isDirty ? 'bg-amber-50/40' : 'hover:bg-slate-50/60'}
                    >
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">{course.name}</div>
                        <div className="text-xs text-slate-500">{course.level}</div>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <SubjectSvgIcon
                            size="md"
                            illustrationType={sub.illustrationType}
                            subjectTitle={sub.name}
                            courseOrder={course.order}
                          />
                          <div className="min-w-0">
                            <div className="font-medium text-slate-900 truncate">{sub.name}</div>
                            <div className="text-xs font-mono text-slate-400">{sub.shortCode}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <select
                          value={eff.teacherId}
                          onChange={(e) =>
                            updateRowDraft(sub.id, sub.teacherId, sub.weeklyHours, {
                              teacherId: e.target.value,
                            })
                          }
                          className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                        >
                          {sortedTeachers.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.fullName} ({t.cedula})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <WeeklyHoursControl
                          value={eff.weeklyHours}
                          onChange={(nextHours) =>
                            updateRowDraft(sub.id, sub.teacherId, sub.weeklyHours, {
                              weeklyHours: nextHours,
                            })
                          }
                        />
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {eff.isDirty && (
                            <button
                              type="button"
                              onClick={() => {
                                assignSubjectTeacher(sub.id, eff.teacherId, eff.weeklyHours);
                                setPendingEdits((prev) => {
                                  const copy = { ...prev };
                                  delete copy[sub.id];
                                  return copy;
                                });
                                showFeedback(`Asignatura "${sub.name}" actualizada y guardada.`);
                              }}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-emerald-600 rounded-md hover:bg-emerald-700 whitespace-nowrap"
                            >
                              Guardar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              removeSubjectAssignment(sub.id);
                              setPendingEdits((prev) => {
                                const copy = { ...prev };
                                delete copy[sub.id];
                                return copy;
                              });
                              showFeedback(`Asignatura "${sub.name}" eliminada del distributivo.`);
                            }}
                            title="Eliminar asignatura del distributivo"
                            aria-label={`Eliminar ${sub.name}`}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
      </section>
      </div>

      <MinEducNormativaModal
        isOpen={showNormativaModal}
        onClose={() => setShowNormativaModal(false)}
      />
      <AuthorizedStaffModal
        isOpen={showAuthorizedStaffModal}
        onClose={() => setShowAuthorizedStaffModal(false)}
      />
    </div>
  );
};
