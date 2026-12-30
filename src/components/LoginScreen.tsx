import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Calendar as CalendarIcon,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  Loader2,
  Lock,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import {
  ALL_USER_ROLES,
  Student,
  TeacherProfile,
  USER_ROLE_LABELS,
  UserRole,
} from '../types/education';
import { useSchool } from '../context/SchoolContext';
import { KhipuLogo } from './KhipuLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { OfflineIndicator } from './OfflineIndicator';
import { SecretaryNoticesModal } from './SecretaryNoticesModal';
import { EmailAuthModal } from './EmailAuthModal';
import {
  InstitutionalEvent,
  loadInstitutionalEvents,
  subscribeInstitutionalEvents,
} from '../data/institutionalSchedule';
import {
  InstitutionalNotice,
  NoticePriority,
  loadInstitutionalNotices,
  saveInstitutionalNotices,
  subscribeInstitutionalNotices,
} from '../data/institutionalNotices';
import { getLocalTodayISO } from '../types/leccionario';

interface LoginScreenProps {
  institutionName: string;
  academicYear: string;
  teachers: TeacherProfile[];
  onLoginSuccess: (teacher: TeacherProfile, initialRole: UserRole) => void;
  onStudentLoginSuccess: (student: Student) => void;
  onOpenFamilyMobile: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  institutionName,
  academicYear,
  teachers,
  onLoginSuccess,
  onStudentLoginSuccess,
  onOpenFamilyMobile,
}) => {
  const { signInWithCedulaCloud } = useSchool();
  const [cedula, setCedula] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRole>('docente');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showNoticesModal, setShowNoticesModal] = useState(false);
  const [showEmailAuthModal, setShowEmailAuthModal] = useState(false);
  const [scheduleEvents, setScheduleEvents] = useState<InstitutionalEvent[]>(() =>
    loadInstitutionalEvents()
  );
  const [notices, setNotices] = useState<InstitutionalNotice[]>(() =>
    loadInstitutionalNotices()
  );

  useEffect(() => {
    const unsubSchedule = subscribeInstitutionalEvents(setScheduleEvents);
    const unsubNotices = subscribeInstitutionalNotices(setNotices);
    return () => {
      unsubSchedule();
      unsubNotices();
    };
  }, []);

  const upcomingEvents = useMemo(() => {
    const todayIso = getLocalTodayISO();
    const sorted = [...scheduleEvents]
      .filter((ev) => ev.date >= todayIso)
      .sort((a, b) => a.date.localeCompare(b.date));

    // Avoid repeating consecutive identical titles (e.g., multi-day vacations) in the compact card
    const seenTitles = new Set<string>();
    const unique: InstitutionalEvent[] = [];
    for (const ev of sorted) {
      const key = `${ev.category}:${ev.title.trim().toLowerCase()}`;
      if (seenTitles.has(key)) continue;
      seenTitles.add(key);
      unique.push(ev);
      if (unique.length >= 6) break;
    }
    return unique;
  }, [scheduleEvents]);

  const handleAddNotice = (
    title: string,
    body: string,
    priority: NoticePriority,
    authorName: string,
    authorRole: string
  ) => {
    const nextNotice: InstitutionalNotice = {
      id: `aviso-${Date.now()}`,
      title,
      body,
      date: getLocalTodayISO(),
      priority,
      authorName,
      authorRole,
      createdAt: new Date().toISOString(),
    };
    const next = [nextNotice, ...notices];
    setNotices(next);
    saveInstitutionalNotices(next);
  };

  const handleDeleteNotice = (noticeId: string) => {
    const next = notices.filter((n) => n.id !== noticeId);
    setNotices(next);
    saveInstitutionalNotices(next);
  };

  const formatMiniDate = (isoDate: string): string => {
    const parts = isoDate.split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d
      .toLocaleDateString('es-EC', { day: '2-digit', month: 'short' })
      .replace('.', '')
      .toUpperCase();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const cleanCedula = cedula.trim();
    const cleanPass = password.trim();

    if (!/^\d{10}$/.test(cleanCedula)) {
      setError('Ingresa un número de cédula válido de 10 dígitos.');
      return;
    }

    if (!cleanPass) {
      setError('Ingresa tu contraseña institucional.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signInWithCedulaCloud(cleanCedula, cleanPass);
      if (result.student) {
        onStudentLoginSuccess(result.student);
        return;
      }
      if (!result.teacher) {
        setError(
          result.error ??
            'Número de cédula o clave incorrectos. Verifica tus credenciales.'
        );
        return;
      }

      const roleToUse: UserRole = result.teacher.roles.includes(selectedRole as never)
        ? selectedRole
        : result.teacher.roles[0];

      onLoginSuccess(result.teacher, roleToUse);
    } finally {
      setSubmitting(false);
    }
  };

  const fillTestCredentials = () => {
    setCedula('0602914533');
    setPassword('0602914533');
    setError(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left Panel: Clean EdTech Branding & Modern Illustration Showcase */}
      <div className="lg:w-1/2 bg-gradient-to-br from-blue-600 via-indigo-700 to-sky-700 p-8 sm:p-12 lg:p-16 flex flex-col justify-between text-white relative overflow-hidden">
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-white/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-sky-400/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/15 backdrop-blur-md text-xs font-medium text-white/90">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{institutionName} · Año Lectivo {academicYear}</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-display font-bold tracking-tight leading-tight max-w-lg [text-wrap:balance]">
            Ecosistema académico todo en uno para colegios en Latinoamérica
          </h1>

          <p className="text-sm sm:text-base text-blue-100 max-w-md leading-relaxed">
            Gestión inteligente de notas, horarios sin choques, control de asistencia y
            sincronización en tiempo real para padres y alumnos.
          </p>
        </div>

        {/* Floating Institutional Notices & Upcoming Schedule Card */}
        <div className="relative z-10 my-10 lg:my-0 flex items-center justify-center">
          <div className="w-full max-w-md bg-white/10 backdrop-blur-xl border border-white/20 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                <Bell className="w-3.5 h-3.5 text-amber-300" />
                <span>Avisos y Cronograma</span>
              </span>
              <button
                type="button"
                onClick={() => setShowNoticesModal(true)}
                className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-[11px] font-medium text-white transition-colors inline-flex items-center gap-1"
              >
                <Lock className="w-3 h-3" />
                <span>Secretaría</span>
              </button>
            </div>

            <div className="space-y-2">
              {notices.slice(0, 2).map((notice) => (
                <button
                  key={notice.id}
                  type="button"
                  onClick={() => setShowNoticesModal(true)}
                  className="w-full text-left rounded-2xl bg-white/15 hover:bg-white/20 border border-white/15 px-3.5 py-2.5 transition-colors space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-amber-200">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          notice.priority === 'urgente' ? 'bg-amber-300' : 'bg-sky-200'
                        }`}
                      />
                      {notice.priority === 'urgente' ? 'Aviso Urgente' : 'Secretaría'}
                    </span>
                    <span className="text-[10px] font-mono text-blue-100 tabular-nums">
                      {formatMiniDate(notice.date)}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-white line-clamp-1">
                    {notice.title}
                  </p>
                  <p className="text-[11px] text-blue-100 line-clamp-1">
                    {notice.body}
                  </p>
                </button>
              ))}

              {upcomingEvents.slice(0, notices.length > 0 ? 2 : 3).map((ev) => {
                const dotColor =
                  ev.category === 'Feriados'
                    ? 'bg-rose-300'
                    : ev.category === 'Cierres'
                    ? 'bg-amber-300'
                    : ev.category === 'Institucional'
                    ? 'bg-emerald-300'
                    : 'bg-sky-200';
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setShowNoticesModal(true)}
                    className="w-full text-left rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 px-3 py-2 transition-colors flex items-start gap-2.5"
                  >
                    <span className="px-1.5 py-0.5 rounded-md bg-white/15 text-[10px] font-mono font-semibold text-white shrink-0 tabular-nums">
                      {formatMiniDate(ev.date)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-white leading-snug line-clamp-1">
                        {ev.title}
                      </p>
                      <span className="inline-flex items-center gap-1 text-[10px] text-blue-200">
                        <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
                        {ev.category}
                      </span>
                    </div>
                  </button>
                );
              })}

              {notices.length === 0 && upcomingEvents.length === 0 && (
                <div className="rounded-xl bg-white/10 border border-white/10 px-3 py-3 text-xs text-blue-100 text-center">
                  Sin avisos o fechas próximas registradas.
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-white/15 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-2xl bg-white/20 flex items-center justify-center font-bold text-sm">
                  1.º
                </div>
                <div className="text-xs">
                  <div className="font-semibold">1.º EGB a 3.º BGU</div>
                  <div className="text-blue-200">Curriculares y Ley LOEI</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowNoticesModal(true)}
                className="text-[11px] font-semibold text-blue-100 hover:text-white inline-flex items-center gap-1 shrink-0 transition-colors"
              >
                <CalendarIcon className="w-3 h-3" />
                <span>Ver todos</span>
              </button>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 text-xs text-blue-200 pt-6 border-t border-white/15">
          <span>Gracias por ser parte de esta comunidad.</span>
          <div className="flex items-center gap-4">
            <span className="hover:text-white cursor-pointer transition-colors">Aviso de Privacidad</span>
            <span className="hover:text-white cursor-pointer transition-colors">Soporte Téc.</span>
          </div>
        </div>
      </div>

      {/* Right Panel: Clean Login Card with Cedula Only */}
      <div className="lg:w-1/2 bg-white p-6 sm:p-12 lg:p-16 flex flex-col justify-center items-center relative">
        <div className="w-full max-w-md space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <KhipuLogo size="md" />
            <div className="flex items-center gap-2">
              <PWAInstallButton compact />
              <button
                type="button"
                onClick={onOpenFamilyMobile}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Smartphone className="w-3.5 h-3.5 text-blue-700" />
                <span>App Familiar</span>
              </button>
            </div>
          </div>

          <div className="space-y-1 pt-4">
            <h2 className="text-2xl font-display font-semibold text-slate-900">
              Iniciar Sesión
            </h2>
            <p className="text-xs text-slate-500">
              Ingresa con tu número de cédula y clave de acceso institucional.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="cedula-input"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Número de Cédula
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="cedula-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  value={cedula}
                  onChange={(e) => setCedula(e.target.value.replace(/\D/g, ''))}
                  placeholder="Ej. 0602914533"
                  className="w-full pl-10 pr-3 py-3 text-sm font-mono border border-slate-200 rounded-xl tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600 bg-slate-50/50"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="password-input"
                  className="block text-xs font-medium text-slate-700"
                >
                  Contraseña / Clave
                </label>
                <span className="text-xs text-blue-700 hover:underline cursor-pointer">
                  ¿Olvidaste tu contraseña?
                </span>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="password-input"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ingresa tu clave"
                  className="w-full pl-10 pr-10 py-3 text-sm font-mono border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 bg-slate-50/50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ocultar clave' : 'Mostrar clave'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="login-role-select"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Perfil de Ingreso Inicial
              </label>
              <div className="relative">
                <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="login-role-select"
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                  className="w-full pl-10 pr-4 py-3 text-sm font-medium border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 bg-slate-50/50 text-slate-800"
                >
                  {[...ALL_USER_ROLES, 'estudiante' as UserRole].map((role) => (
                    <option key={role} value={role}>
                      {USER_ROLE_LABELS[role]}
                    </option>
                  ))}
                </select>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Los estudiantes autorizados ingresan directamente a su curso con su cédula y clave; el personal con varios roles puede alternar desde su sesión.
              </p>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-medium text-red-800">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-65 rounded-xl transition-colors shadow-lg shadow-blue-600/20 inline-flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>CONECTANDO Y CARGANDO JORNADA...</span>
                </>
              ) : (
                <>
                  <span>ACCEDER A LA PLATAFORMA</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <span className="text-slate-500">
              Acceso de prueba:{' '}
              <span className="font-mono font-medium text-slate-800 tabular-nums">
                0602914533
              </span>
            </span>
            <button
              type="button"
              onClick={fillTestCredentials}
              className="font-medium text-blue-700 hover:underline text-left sm:text-right whitespace-nowrap"
            >
              Autocompletar cédula
            </button>
          </div>

          <div className="pt-2 flex flex-col items-center gap-2 text-xs text-slate-500">
            <button
              type="button"
              onClick={() => setShowEmailAuthModal(true)}
              className="text-[11px] text-slate-500 hover:text-blue-700 hover:underline transition-colors"
            >
              ¿Coordinador con correo institucional o Google? Acceso avanzado
            </button>
            <div className="flex items-center justify-center gap-2">
              <HelpCircle className="w-4 h-4 text-blue-700" />
              <span>Centro de soporte y ayuda institucional</span>
            </div>
          </div>
        </div>
      </div>
      <OfflineIndicator />
      <SecretaryNoticesModal
        isOpen={showNoticesModal}
        notices={notices}
        upcomingEvents={upcomingEvents}
        teachers={teachers}
        onClose={() => setShowNoticesModal(false)}
        onAddNotice={handleAddNotice}
        onDeleteNotice={handleDeleteNotice}
      />
      <EmailAuthModal
        isOpen={showEmailAuthModal}
        onClose={() => setShowEmailAuthModal(false)}
      />
    </div>
  );
};
