import React, { useEffect, useState } from 'react';
import { ShieldCheck, UserCheck, UserX, X } from 'lucide-react';
import {
  ALL_USER_ROLES,
  USER_ROLE_LABELS,
  UserRole,
  isManagementRole,
} from '../types/education';
import { useSchool } from '../context/SchoolContext';

interface AuthorizedStaffModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialFilter?: 'all' | 'staff' | 'students';
  activeRole?: UserRole;
}

export const AuthorizedStaffModal: React.FC<AuthorizedStaffModalProps> = ({
  isOpen,
  onClose,
  initialFilter = 'staff',
  activeRole,
}) => {
  const {
    state,
    schoolMembers,
    authorizeSchoolMember,
    cloudConnected,
    isSchoolMemberView,
  } = useSchool();
  const [filterTab, setFilterTab] = useState<'all' | 'staff' | 'students'>(initialFilter);
  const [memberUid, setMemberUid] = useState('');
  const [email, setEmail] = useState('');
  const [cedula, setCedula] = useState('');
  const [role, setRole] = useState<UserRole>('docente');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFilterTab(initialFilter);
      setError(null);
      setFeedback(null);
    }
  }, [isOpen, initialFilter]);

  if (!isOpen) return null;

  const isAuthorityManager = Boolean(activeRole && isManagementRole(activeRole));
  const canManageOwner = cloudConnected && !isSchoolMemberView;
  const canManageStudentsOnly = cloudConnected && isSchoolMemberView && isAuthorityManager;

  const staffMembers = schoolMembers.filter((m) => m.role !== 'estudiante');
  const studentMembers = schoolMembers.filter((m) => m.role === 'estudiante');
  const visibleMembers =
    filterTab === 'students'
      ? studentMembers
      : filterTab === 'staff'
        ? staffMembers
        : schoolMembers;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setSaving(true);
    try {
      await authorizeSchoolMember({
        memberUid,
        email,
        cedula,
        role,
        active: true,
      });
      setMemberUid('');
      setEmail('');
      setCedula('');
      setFeedback('Correo autorizado. El docente ya puede sincronizar en tiempo real.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo autorizar al docente.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (member: (typeof schoolMembers)[number]) => {
    setError(null);
    setFeedback(null);
    try {
      await authorizeSchoolMember({
        memberUid: member.uid,
        email: member.email,
        cedula: member.cedula,
        role: member.role,
        active: !member.active,
        ...(member.studentId ? { studentId: member.studentId } : {}),
        ...(member.courseId ? { courseId: member.courseId } : {}),
      });
      setFeedback(member.active ? 'Acceso revocado al instante.' : 'Acceso reactivado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el acceso.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {filterTab === 'students'
                  ? 'Alumnos Activos en la Nube'
                  : 'Correos y Accesos Autorizados'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {filterTab === 'students'
                  ? 'Supervisa, revoca o reactiva accesos directos de estudiantes por cédula'
                  : 'Autoriza y gestiona cuentas de personal docente y estudiantes en tiempo real'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setFilterTab('staff')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                filterTab === 'staff'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Personal ({staffMembers.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('students')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                filterTab === 'students'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Estudiantes ({studentMembers.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                filterTab === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todos ({schoolMembers.length})
            </button>
          </div>

          {!canManageOwner && !canManageStudentsOnly ? (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              Conecta la sesión de autoridad en la nube para gestionar accesos autorizados.
            </div>
          ) : canManageOwner && filterTab !== 'students' ? (
            <form
              onSubmit={handleAdd}
              className="space-y-3 bg-slate-50 rounded-2xl p-4 border border-slate-200"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    UID del docente (copiado desde su cuenta)
                  </label>
                  <input
                    type="text"
                    required
                    value={memberUid}
                    onChange={(e) => setMemberUid(e.target.value)}
                    placeholder="Ej. aBc123XyZ..."
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Correo verificado
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="docente@colegio.edu.ec"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Cédula (10 dígitos)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={cedula}
                    onChange={(e) => setCedula(e.target.value.replace(/\D/g, ''))}
                    placeholder="0604834788"
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Rol institucional
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {ALL_USER_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {USER_ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? 'Autorizando...' : 'Autorizar docente'}
              </button>
            </form>
          ) : null}

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {error}
            </div>
          )}
          {feedback && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              {feedback}
            </div>
          )}

          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-800">
              {filterTab === 'students'
                ? `Estudiantes autorizados (${visibleMembers.length})`
                : filterTab === 'staff'
                  ? `Personal autorizado (${visibleMembers.length})`
                  : `Total de cuentas autorizadas (${visibleMembers.length})`}
            </h4>
            {visibleMembers.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-2xl">
                {filterTab === 'students'
                  ? 'Aún no hay estudiantes activados en la nube. Edita la ficha de un alumno para asignarle cédula y clave y pulsa "Activar Accesos Alumnos".'
                  : 'Aún no hay cuentas autorizadas registradas en esta vista.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                {visibleMembers.map((m) => {
                  const matchedStudent =
                    m.role === 'estudiante' && m.studentId
                      ? state.students.find((s) => s.id === m.studentId)
                      : undefined;
                  const matchedCourse =
                    m.role === 'estudiante' && m.courseId
                      ? state.courses.find((c) => c.id === m.courseId)
                      : undefined;
                  const canToggleThis =
                    canManageOwner || (canManageStudentsOnly && m.role === 'estudiante');

                  return (
                    <div
                      key={m.uid}
                      className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-white"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {matchedStudent ? matchedStudent.fullName : m.email}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              m.active
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {m.active ? 'Activo' : 'Revocado'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 font-mono truncate">
                          C.I. {m.cedula} · {USER_ROLE_LABELS[m.role]}
                          {matchedCourse ? ` · ${matchedCourse.name}` : ''} · UID:{' '}
                          {m.uid.slice(0, 10)}...
                        </p>
                      </div>
                      {canToggleThis && (
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(m)}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-medium inline-flex items-center gap-1 border transition-colors ${
                            m.active
                              ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                              : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                          }`}
                        >
                          {m.active ? (
                            <>
                              <UserX className="w-3.5 h-3.5" />
                              <span>Revocar</span>
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Reactivar</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
