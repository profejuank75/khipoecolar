import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  inMemoryPersistence,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
  User,
} from 'firebase/auth';
import { doc, getDocFromServer, initializeFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(
  app,
  {
    experimentalAutoDetectLongPolling: true,
    ignoreUndefinedProperties: true,
  },
  firebaseConfig.firestoreDatabaseId
);
export const auth = getAuth(app);
setPersistence(auth, browserLocalPersistence).catch(() => {});
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Sin conexión momentánea con Firebase; operando en modo local.');
    }
  }
}

testConnection();

export function isStandaloneWindow(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self === window.top;
  } catch {
    return false;
  }
}

export async function signInWithGooglePopup(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signInWithGoogleRedirect(): Promise<void> {
  await signInWithRedirect(auth, googleProvider);
}

export async function completeGoogleRedirectSignIn(): Promise<User | null> {
  if (!isStandaloneWindow()) return null;
  try {
    const result = await getRedirectResult(auth);
    return result?.user ?? null;
  } catch {
    return null;
  }
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const result = await signInWithEmailAndPassword(auth, email.trim(), password);
  return result.user;
}

export async function registerWithEmail(email: string, password: string): Promise<User> {
  const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
  try {
    await sendEmailVerification(result.user);
  } catch {
    // Allow UI to offer resend if verification email is throttled
  }
  return result.user;
}

export async function resendVerificationEmail(): Promise<void> {
  if (!auth.currentUser) throw new Error('No hay sesión activa.');
  await sendEmailVerification(auth.currentUser);
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function reloadCurrentUser(): Promise<User | null> {
  if (!auth.currentUser) return null;
  await reload(auth.currentUser);
  return auth.currentUser;
}

export const CEDULA_AUTH_DOMAIN = 'andescollege.khipu.ec';

export function buildCedulaAuthEmail(cedula: string): string {
  const clean = cedula.replace(/\D/g, '').slice(0, 10);
  return `ci.${clean}@${CEDULA_AUTH_DOMAIN}`;
}

export function isCedulaAuthUser(user: User | null | undefined): boolean {
  const email = user?.email?.toLowerCase() ?? '';
  return email.startsWith('ci.') && email.endsWith(`@${CEDULA_AUTH_DOMAIN}`);
}

export function isTrustedCloudUser(user: User | null | undefined): boolean {
  return Boolean(user && (user.emailVerified || isCedulaAuthUser(user)));
}

const PROVISIONER_APP_NAME = 'khipu-provisioner';
let provisionerAuthInstance: Auth | null = null;
let provisionMutex: Promise<unknown> = Promise.resolve();

async function getProvisionerAuth(): Promise<Auth> {
  if (!provisionerAuthInstance) {
    const existingApp: FirebaseApp | undefined = getApps().find(
      (a) => a.name === PROVISIONER_APP_NAME
    );
    const secApp = existingApp ?? initializeApp(firebaseConfig, PROVISIONER_APP_NAME);
    const secAuth = getAuth(secApp);
    await setPersistence(secAuth, inMemoryPersistence).catch(() => {});
    provisionerAuthInstance = secAuth;
  }
  return provisionerAuthInstance;
}

export async function provisionCedulaAuthAccount(
  cedula: string,
  password?: string
): Promise<{ uid: string; email: string; created: boolean }> {
  const cleanCedula = cedula.replace(/\D/g, '').slice(0, 10);
  if (cleanCedula.length !== 10) {
    throw new Error('La cédula debe tener exactamente 10 dígitos.');
  }
  const email = buildCedulaAuthEmail(cleanCedula);
  const cleanPass = (password ?? '').trim();
  const targetPass = cleanPass.length >= 6 ? cleanPass : cleanCedula;

  const task = async (): Promise<{ uid: string; email: string; created: boolean }> => {
    const secAuth = await getProvisionerAuth();
    try {
      const cred = await createUserWithEmailAndPassword(secAuth, email, targetPass);
      return { uid: cred.user.uid, email, created: true };
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code !== 'auth/email-already-in-use') {
        throw err;
      }
      try {
        const cred = await signInWithEmailAndPassword(secAuth, email, targetPass);
        return { uid: cred.user.uid, email, created: false };
      } catch (signInErr) {
        const signInCode = (signInErr as { code?: string })?.code ?? '';
        if (
          (signInCode === 'auth/wrong-password' || signInCode === 'auth/invalid-credential') &&
          targetPass !== cleanCedula
        ) {
          const cred = await signInWithEmailAndPassword(secAuth, email, cleanCedula);
          await updatePassword(cred.user, targetPass).catch(() => {});
          return { uid: cred.user.uid, email, created: false };
        }
        throw signInErr;
      }
    } finally {
      await signOut(secAuth).catch(() => {});
    }
  };

  const run = provisionMutex.then(task, task);
  provisionMutex = run.catch(() => {});
  return run;
}

export async function signInWithCedulaCredentials(
  cedula: string,
  password: string
): Promise<User> {
  const email = buildCedulaAuthEmail(cedula);
  const cleanPass = password.trim();
  const result = await signInWithEmailAndPassword(auth, email, cleanPass);
  return result.user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export function describeAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'El acceso por correo y contraseña aún no está activado en Firebase Console (Authentication → Sign-in method → Correo electrónico/contraseña).';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Correo o contraseña incorrectos. Verifica tus datos o crea tu cuenta institucional.';
    case 'auth/email-already-in-use':
      return 'Este correo ya está registrado. Inicia sesión con tu clave o usa "¿Olvidaste tu clave?".';
    case 'auth/weak-password':
      return 'La contraseña debe tener al menos 6 caracteres.';
    case 'auth/invalid-email':
      return 'Ingresa un correo electrónico válido.';
    case 'auth/too-many-requests':
      return 'Demasiados intentos seguidos. Espera un minuto antes de intentar nuevamente.';
    case 'auth/popup-blocked':
      return isStandaloneWindow()
        ? 'Tu navegador bloqueó la ventana emergente de Google. Permite las ventanas emergentes en el icono de la barra de direcciones (arriba a la derecha) o usa el botón "Entrar sin ventana emergente".'
        : 'Tu navegador bloqueó la ventana emergente de Google dentro de esta vista previa. Permite ventanas emergentes en el navegador o abre la app directamente en una pestaña nueva (tu enlace de Vercel) para conectar la nube.';
    case 'auth/popup-closed-by-user':
      return 'Se cerró la ventana de inicio de sesión con Google antes de completar. Intenta nuevamente para activar el guardado automático.';
    case 'auth/cancelled-popup-request':
      return 'Ya había una solicitud de inicio de sesión en curso. Espera un segundo e intenta de nuevo.';
    case 'auth/unauthorized-domain': {
      const host =
        typeof window !== 'undefined' && window.location?.hostname
          ? window.location.hostname
          : 'este dominio';
      return `El dominio "${host}" aún no está autorizado para Google Sign-In en Firebase Authentication. Agrégalo en Firebase Console → Authentication → Settings → Authorized domains, o ingresa con tu correo institucional / cédula sin ventana Google.`;
    }
    case 'auth/operation-not-supported-in-this-environment':
      return 'Este navegador no admite ventanas emergentes de Google. Usa el acceso con Correo y Clave o abre la app en Chrome/Edge actualizado.';
    case 'auth/network-request-failed':
      return 'Sin conexión a internet para validar la sesión. Los cambios quedan guardados localmente en cola y se sincronizarán al recuperar conexión.';
    default:
      return 'No se pudo conectar la sesión en la nube. Tus cambios siguen guardados localmente en cola.';
  }
}

