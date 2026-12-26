import React, { useEffect, useState } from 'react';
import {
  X,
  Calendar as CalendarIcon,
  Lock,
  Unlock,
  Plus,
  Trash2,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import {
  TeacherProfile,
  USER_ROLE_LABELS,
  isManagementRole,
} from '../types/education';
import {
  CATEGORY_STYLES,
  InstitutionalEvent,
  SCHEDULE_CATEGORIES,
  ScheduleCategory,
  formatSpanishDateLong,
} from '../data/institutionalSchedule';

interface InstitutionalCalendarModalProps {
  isOpen: boolean;
  selectedDate: string | null;
  eventsForDate: InstitutionalEvent[];
  teachers: TeacherProfile[];
  onClose: () => void;
  onAddEvent: (
    date: string,
    category: ScheduleCategory,
    title: string,
    createdBy: string
  ) => void;
  onDeleteEvent: (eventId: string) => void;
}

export const InstitutionalCalendarModal: React.FC<
  InstitutionalCalendarModalProps
> = ({
  isOpen,
  selectedDate,
  eventsForDate,
  teachers,
  onClose,
  onAddEvent,
  onDeleteEvent,
}) => {
  const [showAuthForm, setShowAuthForm] = useState(false);
  const [enteredCedula, setEnteredCedula] = useState('');
  const [enteredPin, setEnteredPin] = useState('');
  const [authError, setAuthError] = useState('');
  const [authorizedUser, setAuthorizedUser] = useState<TeacherProfile | null>(
    null
  );

  const [newCategory, setNewCategory] = useState<ScheduleCategory>('Académico');
  const [newTitle, setNewTitle] = useState('');
  const [formError, setFormError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setAuthError('');
    setFormError('');
    setFeedback('');
    setPendingDeleteId(null);
  }, [isOpen, selectedDate]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !selectedDate) return null;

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

    const matchedProfile = teachers.find(
      (t) => t.cedula.replace(/\D/g, '') === cleanCedula
    );

    if (!matchedProfile) {
      setAuthError(
        'No se encontró un perfil registrado con ese número de cédula.'
      );
      return;
    }

    const hasAuthorityRole = matchedProfile.roles.some(isManagementRole);
    if (!hasAuthorityRole) {
      setAuthError(
        'Solo Coordinador, Secretaría o Rector pueden añadir o eliminar eventos.'
      );
      return;
    }

    const expectedPin = cleanCedula.slice(-4);
    if (cleanPin !== expectedPin) {
      setAuthError(
        'Clave incorrecta. La clave corresponde a los últimos 4 dígitos de su cédula.'
      );
      return;
    }

    setAuthorizedUser(matchedProfile);
    setShowAuthForm(false);
    setEnteredPin('');
    setFeedback(`Sesión verificada: ${matchedProfile.fullName}`);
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

    const trimmed = newTitle.trim();
    if (trimmed.length < 3) {
      setFormError('Escribe el nombre o descripción del evento (mín. 3 caracteres).');
      return;
    }

    onAddEvent(selectedDate, newCategory, trimmed, authorizedUser.fullName);
    setNewTitle('');
    setFeedback('Evento añadido al cronograma institucional.');
  };

  const handleConfirmDelete = (eventId: string) => {
    if (!authorizedUser) return;
    onDeleteEvent(eventId);
    setPendingDeleteId(null);
    setFeedback('Evento eliminado del cronograma institucional.');
  };

  const authorityRolesText = authorizedUser
    ? authorizedUser.roles
        .filter(isManagementRole)
        .map((r) => USER_ROLE_LABELS[r])
        .join(' · ')
    : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cronograma-modal-title"
    >
      <div
        className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3 bg-slate-50/70">
          <div className="space-y-0.5 min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-700 flex items-center gap-1.5">
              <CalendarIcon className="w-3.5 h-3.5 shrink-0" />
              <span>Cronograma Institucional 2026–2027</span>
            </p>
            <h3
              id="cronograma-modal-title"
              className="text-base font-display font-bold text-slate-900 leading-snug"
            >
              {formatSpanishDateLong(selectedDate)}
            </h3>
            <p className="text-xs text-slate-500">
              {eventsForDate.length === 0
                ? 'Sin hitos registrados en esta fecha'
                : eventsForDate.length === 1
                ? '1 hito programado'
                : `${eventsForDate.length} hitos programados`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors shrink-0"
            aria-label="Cerrar resumen"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {feedback && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{feedback}</span>
            </div>
          )}

          {/* Event Summary List */}
          {eventsForDate.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center space-y-1">
              <p className="text-xs font-semibold text-slate-700">
                No hay hitos del cronograma en esta fecha
              </p>
              <p className="text-[11px] text-slate-500">
                Selecciona una fecha resaltada para consultar el detalle o desbloquea la gestión si eres autoridad.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {eventsForDate.map((ev) => {
                const style = CATEGORY_STYLES[ev.category];
                const isConfirming = pendingDeleteId === ev.id;
                return (
                  <li
                    key={ev.id}
                    className={`rounded-xl border border-slate-200 border-l-4 ${style.leftBorder} bg-white p-3.5 space-y-2 shadow-2xs`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-semibold ${style.badgeBg} ${style.badgeText} ${style.badgeBorder}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                          {ev.category}
                        </span>
                        <p className="text-xs sm:text-sm font-medium text-slate-900 leading-snug">
                          {ev.title}
                        </p>
                        {ev.isCustom && ev.createdBy && (
                          <p className="text-[10px] text-slate-400">
                            Añadido por {ev.createdBy}
                          </p>
                        )}
                      </div>

                      {authorizedUser && !isConfirming && (
                        <button
                          type="button"
                          onClick={() => {
                            setPendingDeleteId(ev.id);
                            setFeedback('');
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
                          title="Eliminar evento"
                          aria-label={`Eliminar evento ${ev.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {authorizedUser && isConfirming && (
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <span className="text-[11px] font-medium text-rose-700">
                          ¿Eliminar este evento?
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(null)}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleConfirmDelete(ev.id)}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white bg-rose-600 hover:bg-rose-700 transition-colors"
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

          {/* Authority Management Section */}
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
                  <span>Gestionar eventos (solo autoridades)</span>
                </button>
              ) : (
                <form
                  onSubmit={handleUnlock}
                  className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-blue-700" />
                        <span>Verificación de autoridad</span>
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Solo Coordinador, Secretaría o Rector. Clave: últimos 4 dígitos de su cédula.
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
                    <div className="space-y-1">
                      <label
                        htmlFor="auth-cedula"
                        className="block text-[11px] font-medium text-slate-700"
                      >
                        Cédula
                      </label>
                      <input
                        id="auth-cedula"
                        type="text"
                        inputMode="numeric"
                        value={enteredCedula}
                        onChange={(e) => setEnteredCedula(e.target.value)}
                        placeholder="Ej. 0602914533"
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 tabular-nums"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="auth-pin"
                        className="block text-[11px] font-medium text-slate-700"
                      >
                        Clave (4 últimos dígitos)
                      </label>
                      <input
                        id="auth-pin"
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
                    className="w-full py-2 px-3 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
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
                    className="px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-[11px] font-semibold text-blue-700 hover:bg-blue-100/70 transition-colors shrink-0 inline-flex items-center gap-1"
                  >
                    <Lock className="w-3 h-3" />
                    <span>Bloquear</span>
                  </button>
                </div>

                {/* Add Event Form */}
                <form
                  onSubmit={handleAdd}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5"
                >
                  <p className="text-xs font-bold text-slate-900">
                    Añadir evento en esta fecha
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                      value={newCategory}
                      onChange={(e) =>
                        setNewCategory(e.target.value as ScheduleCategory)
                      }
                      className="px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                      aria-label="Categoría del evento"
                    >
                      {SCHEDULE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="Descripción de la actividad..."
                      className="sm:col-span-2 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                      required
                    />
                  </div>
                  {formError && (
                    <p className="text-[11px] font-medium text-rose-700">
                      {formError}
                    </p>
                  )}
                  <button
                    type="submit"
                    className="w-full py-2 px-3 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Añadir al cronograma</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/60 flex items-center justify-end">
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
