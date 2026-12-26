import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Calendar as CalendarIcon,
  CheckCircle2,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  TeacherProfile,
  USER_ROLE_LABELS,
  isManagementRole,
} from '../types/education';
import {
  InstitutionalNotice,
  NoticePriority,
} from '../data/institutionalNotices';
import {
  CATEGORY_STYLES,
  InstitutionalEvent,
} from '../data/institutionalSchedule';

interface SecretaryNoticesModalProps {
  isOpen: boolean;
  notices: InstitutionalNotice[];
  upcomingEvents: InstitutionalEvent[];
  teachers: TeacherProfile[];
  onClose: () => void;
  onAddNotice: (
    title: string,
    body: string,
    priority: NoticePriority,
    authorName: string,
    authorRole: string
  ) => void;
  onDeleteNotice: (noticeId: string) => void;
}

const formatShortDate = (isoDate: string): string => {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('es-EC', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const SecretaryNoticesModal: React.FC<SecretaryNoticesModalProps> = ({
  isOpen,
  notices,
  upcomingEvents,
  teachers,
  onClose,
  onAddNotice,
  onDeleteNotice,
}) => {
  const [showAuthForm, setShowAuthForm] = useState(false);
  const [enteredCedula, setEnteredCedula] = useState('');
  const [enteredPin, setEnteredPin] = useState('');
  const [authError, setAuthError] = useState('');
  const [authorizedUser, setAuthorizedUser] = useState<TeacherProfile | null>(null);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [priority, setPriority] = useState<NoticePriority>('normal');
  const [formError, setFormError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setAuthError('');
    setFormError('');
    setFeedback('');
    setPendingDeleteId(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setFeedback('');

    const cleanCedula = enteredCedula.replace(/\D/g, '');
    const cleanPin = enteredPin.replace(/\D/g, '');

    if (cleanCedula.length < 4) {
      setAuthError('Ingresa un número de cédula válido.');
      return;
    }

    const matched = teachers.find(
      (t) => t.cedula.replace(/\D/g, '') === cleanCedula
    );
    if (!matched) {
      setAuthError('No se encontró un perfil registrado con esa cédula.');
      return;
    }
    if (!matched.roles.some(isManagementRole)) {
      setAuthError('Solo Secretaría, Coordinación o Rector pueden publicar avisos.');
      return;
    }
    if (cleanPin !== cleanCedula.slice(-4)) {
      setAuthError(
        'Clave incorrecta. La clave corresponde a los últimos 4 dígitos de su cédula.'
      );
      return;
    }

    setAuthorizedUser(matched);
    setShowAuthForm(false);
    setEnteredPin('');
    setFeedback(`Sesión verificada: ${matched.fullName}`);
  };

  const handleLock = () => {
    setAuthorizedUser(null);
    setEnteredCedula('');
    setEnteredPin('');
    setAuthError('');
    setFormError('');
    setPendingDeleteId(null);
    setFeedback('');
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorizedUser) return;
    setFormError('');
    setFeedback('');

    const t = title.trim();
    const b = body.trim();
    if (t.length < 3) {
      setFormError('Escribe un título breve para el aviso (mín. 3 caracteres).');
      return;
    }
    if (b.length < 5) {
      setFormError('Escribe el detalle del aviso (mín. 5 caracteres).');
      return;
    }

    const roleText = authorizedUser.roles
      .filter(isManagementRole)
      .map((r) => USER_ROLE_LABELS[r])
      .join(' · ');

    onAddNotice(t, b, priority, authorizedUser.fullName, roleText);
    setTitle('');
    setBody('');
    setPriority('normal');
    setFeedback('Aviso publicado en la pantalla de inicio.');
  };

  const handleConfirmDelete = (id: string) => {
    if (!authorizedUser) return;
    onDeleteNotice(id);
    setPendingDeleteId(null);
    setFeedback('Aviso eliminado.');
  };

  const authorityRolesText = authorizedUser
    ? authorizedUser.roles
        .filter(isManagementRole)
        .map((r) => USER_ROLE_LABELS[r])
        .join(' · ')
    : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-[2px] p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="avisos-modal-title"
    >
      <div
        className="w-full max-w-xl bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[88vh] text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/80 flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-700 flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5" />
              <span>Comunicados y Cronograma</span>
            </p>
            <h3
              id="avisos-modal-title"
              className="text-base font-display font-bold text-slate-900"
            >
              Avisos Importantes de la Institución
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar avisos"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          {feedback && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{feedback}</span>
            </div>
          )}

          {/* Secretary Notices */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Avisos de Secretaría y Autoridades ({notices.length})
            </h4>

            {notices.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-4 text-center text-xs text-slate-500">
                No hay comunicados publicados por Secretaría en este momento.
              </div>
            ) : (
              <ul className="space-y-2.5">
                {notices.map((notice) => {
                  const isUrgent = notice.priority === 'urgente';
                  const isConfirming = pendingDeleteId === notice.id;
                  return (
                    <li
                      key={notice.id}
                      className={`rounded-xl border border-slate-200 border-l-4 ${
                        isUrgent ? 'border-l-amber-500' : 'border-l-blue-600'
                      } bg-white p-3.5 space-y-1.5`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                isUrgent
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-blue-50 text-blue-700 border-blue-200'
                              }`}
                            >
                              {isUrgent ? 'Urgente' : 'Comunicado'}
                            </span>
                            <span className="text-[11px] font-mono text-slate-500">
                              {formatShortDate(notice.date)}
                            </span>
                          </div>
                          <p className="text-sm font-semibold text-slate-900">
                            {notice.title}
                          </p>
                          <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                            {notice.body}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {notice.authorName} · {notice.authorRole}
                          </p>
                        </div>

                        {authorizedUser && !isConfirming && (
                          <button
                            type="button"
                            onClick={() => {
                              setPendingDeleteId(notice.id);
                              setFeedback('');
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
                            aria-label={`Eliminar aviso ${notice.title}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {authorizedUser && isConfirming && (
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                          <span className="text-[11px] font-medium text-rose-700">
                            ¿Eliminar este aviso?
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(null)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleConfirmDelete(notice.id)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white bg-rose-600 hover:bg-rose-700"
                            >
                              Confirmar
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Upcoming Cronograma */}
          {upcomingEvents.length > 0 && (
            <div className="space-y-2.5 pt-3 border-t border-slate-100">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <CalendarIcon className="w-3.5 h-3.5" />
                <span>Próximas fechas del Cronograma</span>
              </h4>
              <ul className="space-y-1.5">
                {upcomingEvents.slice(0, 6).map((ev) => {
                  const style = CATEGORY_STYLES[ev.category];
                  return (
                    <li
                      key={ev.id}
                      className="flex items-start gap-3 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs"
                    >
                      <span className="font-mono text-[11px] font-semibold text-slate-600 shrink-0 mt-0.5 tabular-nums">
                        {formatShortDate(ev.date)}
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-semibold ${style.badgeBg} ${style.badgeText} ${style.badgeBorder}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                          {ev.category}
                        </span>
                        <p className="text-slate-800 leading-snug">{ev.title}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Authority Management */}
          <div className="pt-3 border-t border-slate-100 space-y-3">
            {!authorizedUser ? (
              !showAuthForm ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowAuthForm(true);
                    setAuthError('');
                  }}
                  className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors"
                >
                  <Lock className="w-3.5 h-3.5 text-slate-500" />
                  <span>Publicar o eliminar avisos (Secretaría / Autoridades)</span>
                </button>
              ) : (
                <form
                  onSubmit={handleUnlock}
                  className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-blue-700" />
                        <span>Verificación de autoridad</span>
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Solo Secretaría, Coordinación o Rector. Clave: últimos 4 dígitos de su cédula.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAuthForm(false);
                        setAuthError('');
                      }}
                      className="text-[11px] text-slate-500 hover:text-slate-700 font-medium"
                    >
                      Ocultar
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="notice-auth-cedula"
                        className="block text-[11px] font-medium text-slate-700 mb-1"
                      >
                        Cédula
                      </label>
                      <input
                        id="notice-auth-cedula"
                        type="text"
                        inputMode="numeric"
                        value={enteredCedula}
                        onChange={(e) => setEnteredCedula(e.target.value)}
                        placeholder="Ej. 0602914533"
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 tabular-nums"
                        required
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="notice-auth-pin"
                        className="block text-[11px] font-medium text-slate-700 mb-1"
                      >
                        Clave (4 últimos dígitos)
                      </label>
                      <input
                        id="notice-auth-pin"
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={enteredPin}
                        onChange={(e) =>
                          setEnteredPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                        }
                        placeholder="••••"
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 tabular-nums tracking-widest"
                        required
                      />
                    </div>
                  </div>

                  {authError && (
                    <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-[11px] text-rose-700 font-medium">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{authError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full py-2 px-3 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Verificar e ingresar</span>
                  </button>
                </form>
              )
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-blue-50 border border-blue-200">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-blue-900 truncate flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-blue-700" />
                      <span className="truncate">{authorizedUser.fullName}</span>
                    </p>
                    <p className="text-[10px] text-blue-700 truncate">
                      {authorityRolesText}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLock}
                    className="px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-[11px] font-semibold text-blue-700 hover:bg-blue-100/70 inline-flex items-center gap-1 shrink-0"
                  >
                    <Lock className="w-3 h-3" />
                    <span>Bloquear</span>
                  </button>
                </div>

                <form
                  onSubmit={handleAdd}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5"
                >
                  <p className="text-xs font-bold text-slate-900">
                    Publicar nuevo aviso
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Título del aviso..."
                      className="sm:col-span-2 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                      required
                    />
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as NoticePriority)}
                      className="px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                      aria-label="Prioridad del aviso"
                    >
                      <option value="normal">Comunicado</option>
                      <option value="urgente">Urgente</option>
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Detalle del aviso de Secretaría..."
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                    required
                  />
                  {formError && (
                    <p className="text-[11px] font-medium text-rose-700">{formError}</p>
                  )}
                  <button
                    type="submit"
                    className="w-full py-2 px-3 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Publicar aviso</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/60 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
