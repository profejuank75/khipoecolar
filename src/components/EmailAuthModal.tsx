import React, { useState } from 'react';
import { Check, CheckCircle2, Copy, KeyRound, Mail, RefreshCw, ShieldCheck, X } from 'lucide-react';
import {
  describeAuthError,
  registerWithEmail,
  reloadCurrentUser,
  resendVerificationEmail,
  sendPasswordReset,
  signInWithEmail,
} from '../firebase';
import { useSchool } from '../context/SchoolContext';

interface EmailAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  allowGoogleAdmin?: boolean;
}

type AuthMode = 'signin' | 'signup' | 'reset';

export const EmailAuthModal: React.FC<EmailAuthModalProps> = ({
  isOpen,
  onClose,
  allowGoogleAdmin = false,
}) => {
  const {
    firebaseUser,
    cloudConnected,
    isSchoolMemberView,
    signInGoogle,
    signOutGoogle,
  } = useSchool();
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      if (mode === 'signin') {
        const user = await signInWithEmail(email, password);
        if (user.emailVerified) {
          setInfo('Sesión en la nube conectada sin ventanas emergentes.');
        } else {
          setInfo('Tu cuenta aún no está verificada. Revisa tu correo electrónico y confirma el enlace.');
        }
      } else if (mode === 'signup') {
        await registerWithEmail(email, password);
        setInfo(
          'Cuenta creada. Enviamos un enlace de verificación a tu correo; confírmalo y luego comparte tu UID con Coordinación.'
        );
      } else {
        await sendPasswordReset(email);
        setInfo('Enviamos un enlace para restablecer tu contraseña a tu correo.');
      }
    } catch (err) {
      setError(describeAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      await resendVerificationEmail();
      setInfo('Correo de verificación reenviado. Revisa tu bandeja de entrada o spam.');
    } catch (err) {
      setError(describeAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerified = async () => {
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const updated = await reloadCurrentUser();
      if (updated?.emailVerified) {
        setInfo('Correo verificado correctamente. Sincronizando con la nube...');
      } else {
        setError('Aún no aparece verificado. Abre el enlace enviado a tu correo e inténtalo de nuevo.');
      }
    } catch (err) {
      setError(describeAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCopyUid = async () => {
    if (!firebaseUser?.uid) return;
    try {
      await navigator.clipboard.writeText(firebaseUser.uid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleAdminGoogleSignIn = async () => {
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      await signInGoogle();
      setInfo('Sesión de administrador conectada en la nube.');
      onClose();
    } catch (err) {
      setError(describeAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Correo Institucional
              </h3>
              <p className="text-[11px] text-slate-500">
                Ingresa con tu correo @andescollege.edu.ec u otro correo autorizado
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {firebaseUser ? (
            <div className="space-y-4">
              <div
                className={`rounded-2xl border p-4 space-y-2 ${
                  cloudConnected
                    ? 'bg-emerald-50 border-emerald-200'
                    : 'bg-amber-50 border-amber-200'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                  <CheckCircle2
                    className={`w-4 h-4 ${
                      cloudConnected ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  />
                  <span>
                    {cloudConnected
                      ? isSchoolMemberView
                        ? 'Conectado como docente autorizado'
                        : 'Sesión verificada en la nube'
                      : firebaseUser.emailVerified
                        ? 'Correo verificado · Pendiente de autorización'
                        : 'Correo pendiente de verificación'}
                  </span>
                </div>
                <p className="text-xs text-slate-700 break-all">{firebaseUser.email}</p>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-slate-600 font-mono truncate">
                    UID: {firebaseUser.uid}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyUid}
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1 shrink-0"
                  >
                    {copiedUid ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copiar UID</span>
                      </>
                    )}
                  </button>
                </div>
                {!firebaseUser.emailVerified ? (
                  <p className="text-[11px] text-amber-800 leading-relaxed pt-1">
                    Confirma el enlace que enviamos a tu correo y luego pulsa &ldquo;Ya verifiqué mi correo&rdquo;.
                  </p>
                ) : !cloudConnected ? (
                  <p className="text-[11px] text-amber-800 leading-relaxed pt-1">
                    Copia tu UID y compártelo con Coordinación Académica para que active tu acceso en &ldquo;Personal Activo&rdquo;.
                  </p>
                ) : null}
              </div>

              {!firebaseUser.emailVerified && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleResendVerification}
                    className="px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Reenviar correo
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleCheckVerified}
                    className="px-3 py-2 text-xs font-medium rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    <span>Ya verifiqué mi correo</span>
                  </button>
                </div>
              )}

              {error && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
                  {error}
                </div>
              )}
              {info && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800">
                  {info}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => void signOutGoogle()}
                  className="text-xs font-medium text-rose-600 hover:underline"
                >
                  Cerrar sesión nube
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-900 text-white hover:bg-slate-800"
                >
                  Continuar
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl text-xs font-medium">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError(null);
                    setInfo(null);
                  }}
                  className={`py-1.5 rounded-lg transition-colors ${
                    mode === 'signin'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Ingresar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                    setInfo(null);
                  }}
                  className={`py-1.5 rounded-lg transition-colors ${
                    mode === 'signup'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Crear cuenta
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('reset');
                    setError(null);
                    setInfo(null);
                  }}
                  className={`py-1.5 rounded-lg transition-colors ${
                    mode === 'reset'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Recuperar
                </button>
              </div>

              <div>
                <label
                  htmlFor="cloud-email"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Correo institucional o personal
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="cloud-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="docente@colegio.edu.ec"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 bg-slate-50/50"
                  />
                </div>
              </div>

              {mode !== 'reset' && (
                <div>
                  <label
                    htmlFor="cloud-password"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Contraseña
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="cloud-password"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 bg-slate-50/50"
                    />
                  </div>
                </div>
              )}

              {error && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
                  {error}
                </div>
              )}
              {info && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800">
                  {info}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors disabled:opacity-60"
              >
                {loading
                  ? 'Procesando...'
                  : mode === 'signin'
                    ? 'Ingresar'
                    : mode === 'signup'
                      ? 'Crear y verificar correo'
                      : 'Enviar enlace de recuperación'}
              </button>

              <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                Toda la información guardada permanece segura en la institución aunque cierres sesión.
              </p>

              {allowGoogleAdmin && (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleAdminGoogleSignIn()}
                    className="w-full py-2 px-3 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors disabled:opacity-60"
                  >
                    Conectar con cuenta Google (Solo Administrador)
                  </button>
                  <p className="text-[10px] text-slate-400 text-center leading-snug">
                    Opción exclusiva para el administrador principal; abrirá la verificación segura de Google para kinetic-nation-tv0ns.firebaseapp.com.
                  </p>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
