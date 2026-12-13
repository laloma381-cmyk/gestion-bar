import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import {
  getRedirectResult,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  deleteUser,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  writeBatch,
  where,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword as createSecondaryUser,
  getAuth as getSecondaryAuth,
  sendEmailVerification as sendSecondaryVerification,
  signOut as signOutSecondary,
} from 'firebase/auth';
import { initializeApp, deleteApp } from 'firebase/app';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Activity, AlertTriangle, Archive, Barcode, Beer, Check, CheckCircle2, ClipboardList,
  Download, FileDown, Filter, LayoutDashboard, LogOut, Minus, Package, Plus,
  Search, Send, MessageCircle, Settings, Shield, ShoppingCart, Trash2, Upload, UserPlus, Users, Wifi, WifiOff,
  X, Eye, EyeOff,
} from 'lucide-react';
import { auth, db, firebaseConfig } from './firebase';
import CatalogPage from './CatalogPage';

const OWNER_EMAIL = 'juanangelgarciajimenez4@gmail.com';
const units = ['caja', 'botella', 'barril', 'unidad', 'paquete', 'lata'] as const;
const locations = ['Almacén', 'Cámara', 'Barra', 'Botellero', 'Terraza', 'Otro'] as const;
const eventTypes = ['Boda', 'Comunión', 'Bautizo', 'Celebración', 'Comida de empresa', 'Otro'] as const;
type Role = 'responsable' | 'camarero';
type Product = {
  id: string; name: string; barcode: string; photo?: string; category: string; unit: string;
  stock: number; minStock: number; recommended: number; location: string; notes?: string;
  brand?: string; volumeAmount?: number; volumeUnit?: 'ml' | 'cl' | 'dl' | 'L' | 'mg' | 'g' | 'kg' | 'ud';
  formatLabel?: string; normalizedMl?: number; price?: number; sku?: string;
  packageType?: 'caja' | 'paquete' | 'pack' | 'bandeja' | 'fardo' | 'saco'; unitsPerPackage?: number;
  updatedAt?: { toDate?: () => Date }; updatedBy?: string;
};
type Staff = { uid: string; email: string; name: string; role: Role; active: boolean };
type Movement = {
  id: string; productId: string; productName: string; type: 'entrada' | 'salida' | 'ajuste' | 'evento';
  quantity: number; before: number; after: number; createdAt?: { toDate?: () => Date };
  userId: string; userEmail: string; eventName?: string;
};
type BarEvent = {
  id: string; type: string; name: string; date: string; attendees: number; notes: string;
  items: { productId: string; name: string; quantity: number; before: number; after: number }[];
  reviewed: boolean; createdBy: string; createdAt?: { toDate?: () => Date };
};
type BarTask = {
  id: string; title: string; priority: 'normal' | 'alta'; assignee: string;
  completed: boolean; completedAt?: { toDate?: () => Date }; completedBy?: string; completionNotes?: string;
  reviewedAt?: { toDate?: () => Date }; reviewedBy?: string;
  createdBy: string; createdAt?: { toDate?: () => Date };
};
type ChatMessage = { id: string; threadId: string; senderId: string; senderName: string; senderEmail: string; recipientId: string; body: string; createdAt?: { toDate?: () => Date } };
type ProductDraft = Omit<Product, 'id'>;
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

function stamp(value?: { toDate?: () => Date } | string) {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value.toDate?.();
  return date ? date.toLocaleString('es-ES', { dateStyle: 'short', timeStyle: typeof value === 'string' ? undefined : 'short' }) : '—';
}
function explain(error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error
    ? String((error as { code?: unknown }).code ?? '')
    : '';
  const friendly: Record<string, string> = {
    'auth/operation-not-allowed': 'Este método de acceso no está activado en Firebase Authentication. Activa Google o Correo electrónico/contraseña.',
    'auth/unauthorized-domain': 'Este dominio no está autorizado en Firebase Authentication. Añade laloma381-cmyk.github.io en Dominios autorizados.',
    'auth/email-already-in-use': 'Ese correo ya tiene una cuenta. Inicia sesión en lugar de crear otra.',
    'auth/invalid-credential': 'El correo o la contraseña no son correctos. Si no recuerdas la contraseña, pulsa «He olvidado mi contraseña».',
    'auth/user-not-found': 'No existe una cuenta con ese correo. Comprueba la dirección o crea una cuenta.',
    'auth/wrong-password': 'La contraseña no es correcta. Pulsa «He olvidado mi contraseña» para restablecerla.',
    'auth/too-many-requests': 'Firebase ha bloqueado temporalmente los intentos. Espera unos minutos y vuelve a intentarlo.',
    'auth/network-request-failed': 'No hay conexión con Firebase. Comprueba Internet e inténtalo de nuevo.',
    'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
    'permission-denied': 'Firebase ha rechazado la operación por permisos de Firestore. Comprueba que has publicado las reglas actualizadas.',
  };
  if (friendly[code]) return friendly[code];
  return error instanceof Error ? error.message.replace('Firebase: ', '') : 'No se pudo completar la operación.';
}
function downloadFile(name: string, content: string, type = 'application/json') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = name; anchor.click();
  URL.revokeObjectURL(url);
}
function csvCell(value: unknown) { return `"${String(value ?? '').replaceAll('"', '""')}"`; }

function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [help, setHelp] = useState(false);
  const [alreadyInstalled, setAlreadyInstalled] = useState(false);
  const [platform, setPlatform] = useState<'ios' | 'android' | 'desktop'>('desktop');
  useEffect(() => {
    const ua = navigator.userAgent;
    setPlatform(/iPhone|iPad|iPod/i.test(ua) ? 'ios' : /Android/i.test(ua) ? 'android' : 'desktop');
    const standalone = window.matchMedia('(display-mode: standalone)').matches
      || ('standalone' in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    setAlreadyInstalled(standalone);
    const handler = (event: Event) => { event.preventDefault(); setPrompt(event as InstallPrompt); };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);
  const install = async () => {
    if (alreadyInstalled) { setHelp(true); return; }
    if (!prompt) { setHelp(true); return; }
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === 'accepted') setAlreadyInstalled(true);
    setPrompt(null);
  };
  return <>
    <button className={compact ? 'icon-button' : 'button button-soft'} onClick={() => void install()} aria-label="Instalar aplicación">
      <Download size={18}/>{!compact && <span>{alreadyInstalled ? 'Aplicación instalada' : 'Instalar app'}</span>}
    </button>
    {help && <Modal title={alreadyInstalled ? 'CONTROL RESTAURANTE ya está instalada' : 'Instalar CONTROL RESTAURANTE'} onClose={() => setHelp(false)}>
      {alreadyInstalled ? <p>La aplicación ya está instalada en este dispositivo. Busca el icono de CONTROL RESTAURANTE en la pantalla de inicio.</p>
        : platform === 'ios'
          ? <ol className="steps"><li>Abre esta página en <b>Safari</b>.</li><li>Toca <b>Compartir</b>.</li><li>Elige <b>Añadir a pantalla de inicio</b> y confirma.</li></ol>
          : platform === 'android'
            ? <ol className="steps"><li>Abre CONTROL RESTAURANTE en <b>Google Chrome</b>.</li><li>Toca el menú de los tres puntos <b>⋮</b>.</li><li>Selecciona <b>Instalar aplicación</b> o <b>Añadir a pantalla de inicio</b>.</li><li>Confirma la instalación.</li></ol>
            : <ol className="steps"><li>Abre esta página en Chrome o Edge.</li><li>Abre el menú del navegador.</li><li>Selecciona <b>Instalar CONTROL RESTAURANTE</b> o <b>Instalar aplicación</b>.</li></ol>}
      <button className="button button-primary full" onClick={() => setHelp(false)}>Entendido</button>
    </Modal>}
  </>;
}

function Modal({ title, children, onClose, wide = false }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
      <header className="modal-head"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Cerrar"><X/></button></header>
      {children}
    </section>
  </div>;
}

function Scanner({ onScan, onClose }: { onScan: (code: string) => void; onClose: () => void }) {
  const scanner = useRef<Html5Qrcode | null>(null);
  const [error, setError] = useState('');
  const [readingPhoto, setReadingPhoto] = useState(false);
  useEffect(() => {
    const instance = new Html5Qrcode('barcode-scanner');
    scanner.current = instance;
    instance.start({ facingMode: 'environment' }, { fps: 12, qrbox: { width: 280, height: 180 } },
      (value) => { onScan(value); void instance.stop().catch(() => undefined); },
      () => undefined,
    ).catch((reason: unknown) => setError(explain(reason)));
    return () => { if (instance.isScanning) void instance.stop().catch(() => undefined); };
  }, [onScan]);
  const readPhoto = async (file?: File) => {
    if (!file || !scanner.current) return;
    setReadingPhoto(true); setError('');
    try {
      if (scanner.current.isScanning) await scanner.current.stop();
      const code = await scanner.current.scanFile(file, true);
      onScan(code);
    } catch {
      setError('No se ha podido leer el código de esa foto. Prueba con más luz, enfoca el código y evita reflejos.');
      if (scanner.current && !scanner.current.isScanning) {
        try { await scanner.current.start({ facingMode: 'environment' }, { fps: 12, qrbox: { width: 280, height: 180 } }, (value) => { onScan(value); void scanner.current?.stop().catch(() => undefined); }, () => undefined); } catch { /* La foto sigue disponible aunque la cámara no se reactive. */ }
      }
    } finally { setReadingPhoto(false); }
  };
  return <Modal title="Escanear código de barras" onClose={onClose}>
    <div id="barcode-scanner" className="scanner-window"/>
    {error && <p className="notice notice-error">{error}</p>}
    <p className="muted small">Apunta la cámara trasera al código o selecciona una foto nítida del código de barras.</p>
    <label className="button button-outline scanner-photo-button">
      <Upload size={18}/>{readingPhoto ? 'Leyendo foto…' : 'Leer código desde una foto'}
      <input type="file" accept="image/*" capture="environment" disabled={readingPhoto} onChange={(event) => void readPhoto(event.target.files?.[0])} hidden/>
    </label>
  </Modal>;
}

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [messageSuccess, setMessageSuccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [registerMode, setRegisterMode] = useState(false);
  const [registerName, setRegisterName] = useState('');
  const resetPassword = async () => {
    if (!email.trim()) { setMessage('Escribe primero tu correo electrónico y vuelve a pulsar «He olvidado mi contraseña».'); return; }
    setBusy(true); setMessage(''); setMessageSuccess(false);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setMessage('Te hemos enviado un enlace para crear una contraseña nueva. Revisa también la carpeta de spam.'); setMessageSuccess(true);
    } catch (error) { setMessage(explain(error)); }
    finally { setBusy(false); }
  };
  const resendVerification = async () => {
    if (!email.trim() || !password) { setMessage('Escribe tu correo y contraseña para reenviar la verificación.'); return; }
    setBusy(true); setMessage(''); setMessageSuccess(false);
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (credential.user.emailVerified) { setMessage('Tu correo ya está verificado. Ya puedes entrar.'); setMessageSuccess(true); await signOut(auth); }
      else { await sendEmailVerification(credential.user); await signOut(auth); setMessage('Hemos reenviado el correo de verificación. Revisa entrada y spam antes de iniciar sesión.'); setMessageSuccess(true); }
    } catch (error) { setMessage(explain(error)); }
    finally { setBusy(false); }
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setMessage(''); setMessageSuccess(false);
    try {
      if (registerMode) {
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(credential.user, { displayName: registerName.trim() || email.split('@')[0] });
        await setDoc(doc(db, 'signup_requests', credential.user.uid), { uid: credential.user.uid, email: credential.user.email, name: registerName.trim() || email.split('@')[0], status: 'pending', createdAt: serverTimestamp() });
        await sendEmailVerification(credential.user);
        await signOut(auth); setRegisterMode(false);
        setMessage('Solicitud enviada. Verifica tu correo. El gestor total revisará y aprobará tu acceso antes de que puedas entrar.'); setMessageSuccess(true);
      } else {
        const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
        if (!credential.user.emailVerified) {
          await sendEmailVerification(credential.user); await signOut(auth);
          setMessage('Antes de entrar, verifica tu correo. Te hemos enviado otro enlace de verificación.'); setMessageSuccess(true);
        }
      }
    } catch (error) { setMessage(explain(error)); } finally { setBusy(false); }
  };
  const google = async () => {
    setBusy(true); setMessage('');
    try {
      const provider = new GoogleAuthProvider();
      const mobileOrInstalled =
        /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
        window.matchMedia('(display-mode: standalone)').matches;
      if (mobileOrInstalled) {
        await signInWithRedirect(auth, provider);
        return;
      }
      try {
        await signInWithPopup(auth, provider);
      } catch (error) {
        const code = error instanceof Error && 'code' in error ? String((error as Error & { code?: string }).code) : '';
        if (code === 'auth/popup-blocked') {
          await signInWithRedirect(auth, provider);
        } else throw error;
      }
    } catch (error) { setMessage(explain(error)); setBusy(false); }
  };
  return <main className="login-screen">
    <div className="login-card">
      <div className="brand-mark login-mark">CR</div>
      <p className="eyebrow">GESTIÓN DIARIA</p><h1>CONTROL RESTAURANTE</h1>
      <p className="muted">Almacén, equipo, mensajes, eventos y tareas en un solo lugar.</p>
      {message && <div className={`notice ${messageSuccess ? 'notice-success' : 'notice-error'}`}>{message}</div>}
      <form className="stack" onSubmit={submit}>
        {registerMode && <Field label="Nombre y apellidos"><input required value={registerName} onChange={(e) => setRegisterName(e.target.value)} autoComplete="name"/></Field>}
        <Field label="Correo electrónico"><input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email"/></Field>
        <Field label="Contraseña"><div className="password-field"><input required minLength={6} type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={registerMode ? 'new-password' : 'current-password'}/><button type="button" className="password-toggle" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}>{showPassword ? <EyeOff size={19}/> : <Eye size={19}/>}</button></div></Field>
        <button className="button button-primary full" disabled={busy}>{busy ? 'Un momento…' : registerMode ? 'Enviar solicitud de acceso' : 'Entrar'}</button>
      </form>
      <button type="button" className="text-button register-toggle" disabled={busy} onClick={() => {setRegisterMode((value) => !value);setMessage('');setMessageSuccess(false);}}>{registerMode ? 'Volver al inicio de sesión' : 'Soy nuevo empleado · Solicitar acceso'}</button>
      <div className="stack auth-help-actions">
        <button type="button" className="text-button" disabled={busy} onClick={() => void resetPassword()}>He olvidado mi contraseña</button>
        <button type="button" className="text-button" disabled={busy} onClick={() => void resendVerification()}>Reenviar correo de verificación</button>
      </div>
      <div className="divider"><span>o acceso directo</span></div>
      <button className="button button-outline full google-button" disabled={busy} onClick={google}><GoogleMark/>Continuar con Google</button>
      <PWAInstallButton/>
      <p className="tiny muted">Los nuevos empleados solicitan acceso aquí. El gestor total revisa y aprueba cada alta.</p>
    </div>
  </main>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

function GoogleMark() {
  return <svg className="google-mark" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/>
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.76 7.18l7.73 6C44.42 38.01 46.98 31.9 46.98 24.55Z"/>
    <path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19Z"/>
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.14 1.45-4.88 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"/>
  </svg>;
}

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [staff, setStaff] = useState<Staff | null>(null);
  const [booting, setBooting] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [events, setEvents] = useState<BarEvent[]>([]);
  const [tasks, setTasks] = useState<BarTask[]>([]);
  const [directory, setDirectory] = useState<Staff[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const seenSignupRequestIds = useRef<Set<string>>(new Set());
  const [tab, setTab] = useState('inventory');
  const [toast, setToast] = useState('');
  const [globalError, setGlobalError] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanCode, setScanCode] = useState('');
  const [catalogScannedBarcode, setCatalogScannedBarcode] = useState('');
  const [productDialog, setProductDialog] = useState<Product | null | false>(false);
  const [eventDialog, setEventDialog] = useState(false);
  const [editingEvent, setEditingEvent] = useState<BarEvent | null>(null);
  const [taskDialog, setTaskDialog] = useState(false);
  const [search, setSearch] = useState('');
  const [filterLow, setFilterLow] = useState(false);
  const [taskFilter, setTaskFilter] = useState('pendientes');
  const [movementFilter, setMovementFilter] = useState('');
  const [online, setOnline] = useState(() => navigator.onLine);
  const isTotalOwner = user?.email?.toLowerCase() === OWNER_EMAIL;
  const activeStaff = staff ?? (user ? { uid: user.uid, email: user.email ?? '', name: user.displayName ?? '', role: isTotalOwner ? 'responsable' : 'camarero', active: true } as Staff : null);
  const isResponsable = isTotalOwner || activeStaff?.role === 'responsable';

  const notify = (text: string) => { setToast(text); window.setTimeout(() => setToast(''), 3500); };
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  const bootstrap = async (current: User) => {
    if (!current.emailVerified || !current.email) {
      await signOut(auth);
      throw new Error('Verifica tu correo electrónico antes de acceder.');
    }
    const userRef = doc(db, 'users', current.uid);
    const existing = await getDoc(userRef);
    if (!existing.exists()) {
      if (current.email.toLowerCase() !== OWNER_EMAIL) {
        await signOut(auth);
        throw new Error('Esta cuenta todavía no está habilitada. Pide al gestor total que cree tu acceso.');
      }
      const role: Role = 'responsable';
      const profile = { uid: current.uid, email: current.email, name: current.displayName || current.email.split('@')[0], role, active: true, createdAt: serverTimestamp() };
      const batch = writeBatch(db);
      batch.set(userRef, profile);
      batch.set(doc(db, 'staff_directory', current.uid), {
        uid: current.uid, email: current.email, name: profile.name, role, active: true, createdAt: serverTimestamp(),
      });
      await batch.commit();
    } else {
      const stored = existing.data();
      if (stored.active !== true) { await signOut(auth); throw new Error('Tu cuenta está desactivada. Contacta con la persona responsable.'); }
      // El rol autorizado se conserva desde Firestore. El inicio de sesión
      // nunca intenta modificar permisos ni sincronizar roles desde el cliente.
      const directoryRef = doc(db, 'staff_directory', current.uid);
      const directorySnapshot = await getDoc(directoryRef);
      if (!directorySnapshot.exists()) {
        await setDoc(directoryRef, {
          uid: current.uid, email: current.email,
          name: stored.name || current.displayName || current.email.split('@')[0],
          role: stored.role, active: true, createdAt: serverTimestamp(),
        });
      }
    }
  };

  useEffect(() => {
    void getRedirectResult(auth).catch((error: unknown) => setGlobalError(explain(error)));
    return auth.onAuthStateChanged((current) => {
      if (!current) { setUser(null); setStaff(null); setBooting(false); return; }
      void (async () => {
        try {
          await current.reload();
          // Las cuentas recién registradas pueden enviar su solicitud sin entrar
          // en la aplicación; no cerrar su sesión antes de que se guarde la solicitud.
          if (!current.emailVerified) { setUser(null); setStaff(null); setBooting(false); return; }
          await bootstrap(current);
          setUser(auth.currentUser);
        } catch (error) {
          setGlobalError(explain(error)); setUser(null); setStaff(null);
          if (auth.currentUser) await signOut(auth);
        } finally { setBooting(false); }
      })();
    });
  }, []);

  useEffect(() => {
    if (!user || !user.emailVerified) return;
    const unsubscribers = [
      onSnapshot(doc(db, 'users', user.uid), (snapshot) => {
        if (!snapshot.exists() || snapshot.data().active !== true) {
          setGlobalError('Tu cuenta ha sido desactivada.'); void signOut(auth); return;
        }
        setStaff(snapshot.data() as Staff);
      }, (error) => {
        setGlobalError(explain(error));
        if (error.code === 'permission-denied') {
          setGlobalError('La cuenta ya no tiene acceso activo.');
          void signOut(auth);
        }
      }),
      onSnapshot(collection(db, 'products'), (snapshot) => setProducts(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as Product))), (error) => setGlobalError(`Inventario (productos): ${explain(error)}`)),
      onSnapshot(collection(db, 'events'), (snapshot) => setEvents(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as BarEvent)).sort((a, b) => b.date.localeCompare(a.date))), (error) => setGlobalError(`Eventos: ${explain(error)}`)),
      onSnapshot(isResponsable ? collection(db, 'tasks') : query(collection(db, 'tasks'), where('assignee', 'in', [user.uid, 'team'])), (snapshot) => setTasks(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as BarTask)).sort((a, b) => Number(a.completed) - Number(b.completed))), (error) => setGlobalError(`Tareas: ${explain(error)}`)),
    ];
    const movementQuery = isResponsable ? collection(db, 'movements') : query(collection(db, 'movements'), where('userId', '==', user.uid));
    unsubscribers.push(onSnapshot(movementQuery, (snapshot) => setMovements(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as Movement)).sort((a, b) => (b.createdAt?.toDate?.().getTime() ?? 0) - (a.createdAt?.toDate?.().getTime() ?? 0))), (error) => setGlobalError(`Historial de movimientos: ${explain(error)}`)));
    unsubscribers.push(onSnapshot(collection(db, 'staff_directory'), (snapshot) => setDirectory(snapshot.docs.map((item) => ({ uid: item.id, ...item.data() } as Staff))), (error) => setGlobalError(`Directorio de empleados: ${explain(error)}`)));
    if (isTotalOwner) unsubscribers.push(onSnapshot(query(collection(db, 'signup_requests'), where('status', '==', 'pending')), (snapshot) => {
      const next = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
      const newlyArrived = next.filter((request) => !seenSignupRequestIds.current.has(request.id));
      seenSignupRequestIds.current = new Set(next.map((request) => request.id));
      if (newlyArrived.length) {
        setToast(newlyArrived.length === 1 ? 'Nueva solicitud de acceso pendiente.' : `${newlyArrived.length} nuevas solicitudes de acceso pendientes.`);
        window.setTimeout(() => setToast(''), 4500);
      }
      setPendingRequests(next);
    }, (error) => setGlobalError(explain(error))));
    const messageQuery = isResponsable ? collection(db, 'messages') : query(collection(db, 'messages'), where('threadId', 'in', [user.uid, 'team']));
    unsubscribers.push(onSnapshot(messageQuery, (snapshot) => setMessages(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as ChatMessage)).sort((x, y) => (x.createdAt?.toDate?.().getTime() ?? 0) - (y.createdAt?.toDate?.().getTime() ?? 0))), (error) => setGlobalError(`Mensajes: ${explain(error)}`)));
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [user, isResponsable]);

  if (booting) return <div className="loading-screen"><div className="spinner"/><span>Conectando con CONTROL RESTAURANTE…</span></div>;
  if (!user) return <><Login/>{globalError && <div className="toast toast-error">{globalError}</div>}</>;

  const changeStock = async (product: Product, change: number, exact?: number) => {
    if (change === 0 && exact === undefined) return;
    try {
      const productRef = doc(db, 'products', product.id);
      const movementRef = doc(collection(db, 'movements'));
      await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(productRef);
        if (!snapshot.exists()) throw new Error('El producto ya no existe.');
        const current = snapshot.data() as ProductDraft;
        const nextStock = exact === undefined ? current.stock + change : exact;
        if (!Number.isFinite(nextStock) || nextStock < 0 || nextStock > 1000000) throw new Error('El stock debe estar entre 0 y 1.000.000.');
        const delta = Math.abs(nextStock - current.stock);
        if (delta <= 0) return;
        transaction.update(productRef, { stock: nextStock, updatedAt: serverTimestamp(), updatedBy: user.uid });
        transaction.set(movementRef, {
          productId: product.id, productName: current.name, type: exact === undefined ? (change > 0 ? 'entrada' : 'salida') : 'ajuste',
          quantity: delta, before: current.stock, after: nextStock, createdAt: serverTimestamp(), userId: user.uid, userEmail: user.email,
        });
      });
      notify('Stock actualizado.');
    } catch (error) { setGlobalError(explain(error)); }
  };

  const saveProduct = async (draft: ProductDraft, original: Product | null) => {
    try {
      if (draft.barcode && products.some((item) => item.barcode === draft.barcode && item.id !== original?.id)) {
        throw new Error('Ya hay un producto registrado con ese código de barras.');
      }
      const productRef = original ? doc(db, 'products', original.id) : doc(collection(db, 'products'));
      const movementRef = doc(collection(db, 'movements'));
      await runTransaction(db, async (transaction) => {
        const existing = original ? await transaction.get(productRef) : null;
        if (original && !existing?.exists()) throw new Error('El producto ya no existe.');
        const before = Number(existing?.data()?.stock ?? 0);
        const quantity = Math.abs(draft.stock - before);
        transaction.set(productRef, {
          ...draft, ...(original ? {} : { createdAt: serverTimestamp() }),
          updatedAt: serverTimestamp(), updatedBy: user.uid,
        }, { merge: Boolean(original) });
        if (quantity > 0) {
          transaction.set(movementRef, {
            productId: productRef.id, productName: draft.name,
            type: draft.stock > before ? 'entrada' : 'ajuste', quantity,
            before, after: draft.stock, createdAt: serverTimestamp(), userId: user.uid, userEmail: user.email,
          });
        }
      });
      setProductDialog(false); setScanCode(''); notify(original ? 'Producto actualizado.' : 'Producto registrado.');
    } catch (error) { setGlobalError(explain(error)); throw error; }
  };

  const handleScan = (code: string) => {
    setScannerOpen(false);
    setScanCode(code);
    setTab('catalog');
    setCatalogScannedBarcode(code);
  };

  const saveEvent = async (data: { type: string; name: string; date: string; attendees: number; notes: string; items: { productId: string; quantity: number }[] }) => {
    const eventRef = doc(collection(db, 'events'));
    try {
      await runTransaction(db, async (transaction) => {
        const unique = new Set(data.items.map((item) => item.productId));
        if (unique.size !== data.items.length) throw new Error('No repitas un producto en el evento.');
        const refs = data.items.map((item) => doc(db, 'products', item.productId));
        const snapshots = await Promise.all(refs.map((ref) => transaction.get(ref)));
        const calculated: BarEvent['items'] = [];
        for (let index = 0; index < data.items.length; index += 1) {
          const input = data.items[index]; const snapshot = snapshots[index];
          if (!snapshot.exists()) throw new Error('Uno de los productos ya no existe.');
          if (!Number.isInteger(input.quantity) || input.quantity <= 0) throw new Error('Las cantidades deben ser números enteros mayores que cero.');
          const product = snapshot.data() as ProductDraft;
          if (product.stock < input.quantity) throw new Error(`Stock insuficiente de ${product.name} (${product.stock} disponible).`);
          calculated.push({ productId: input.productId, name: product.name, quantity: input.quantity, before: product.stock, after: product.stock - input.quantity });
        }
        calculated.forEach((item, index) => {
          transaction.update(refs[index], { stock: item.after, updatedAt: serverTimestamp(), updatedBy: user.uid });
          transaction.set(doc(collection(db, 'movements')), {
            productId: item.productId, productName: item.name, type: 'evento', quantity: item.quantity, before: item.before, after: item.after,
            createdAt: serverTimestamp(), userId: user.uid, userEmail: user.email, eventName: data.name,
          });
        });
        transaction.set(eventRef, { ...data, items: calculated, reviewed: false, createdBy: user.uid, createdAt: serverTimestamp() });
      });
      setEventDialog(false); notify('Evento guardado y stock descontado.');
    } catch (error) { setGlobalError(explain(error)); throw error; }
  };

  const createTask = async (data: { title: string; priority: 'normal' | 'alta'; assignee: string }) => {
    try {
      await setDoc(doc(collection(db, 'tasks')), { ...data, completed: false, createdBy: user.uid, createdAt: serverTimestamp() });
      setTaskDialog(false); notify('Tarea asignada.');
    } catch (error) { setGlobalError(explain(error)); }
  };

  const createStaffFromChat = async (data: { name: string; email: string; password: string }) => {
    const secondary = initializeApp(firebaseConfig, `staff-chat-${Date.now()}`);
    const secondaryAuth = getSecondaryAuth(secondary);
    try {
      const credential = await createSecondaryUser(secondaryAuth, data.email.trim(), data.password);
      if (data.name.trim()) await updateProfile(credential.user, { displayName: data.name.trim() });
      await sendSecondaryVerification(credential.user);
      const profile = { uid: credential.user.uid, email: credential.user.email!, name: data.name.trim() || data.email.split('@')[0], role: 'camarero', active: true, createdAt: serverTimestamp() };
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', profile.uid), profile);
      batch.set(doc(db, 'staff_directory', profile.uid), profile);
      await batch.commit();
      await signOutSecondary(secondaryAuth);
      await deleteApp(secondary);
      notify(`Empleado ${profile.name} creado. Ya puedes abrir su chat privado.`);
    } catch (error) {
      try { await signOutSecondary(secondaryAuth); await deleteApp(secondary); } catch { /* limpieza de la instancia secundaria */ }
      throw error;
    }
  };

  const approveSignup = async (request: any) => {
    try {
      const batch = writeBatch(db);
      const profile = { uid: request.uid, email: request.email, name: request.name || request.email.split('@')[0], role: 'camarero', active: true, createdAt: serverTimestamp() };
      batch.set(doc(db, 'users', request.uid), profile); batch.set(doc(db, 'staff_directory', request.uid), profile);
      batch.update(doc(db, 'signup_requests', request.uid), { status: 'approved', reviewedAt: serverTimestamp(), reviewedBy: user.uid });
      await batch.commit(); notify('Acceso aprobado. El empleado ya puede iniciar sesión tras verificar su correo.');
    } catch (error) { setGlobalError(explain(error)); }
  };

  const sendMessage = async (body: string, threadId: string) => {
    const clean = body.trim();
    if (!clean) return;
    if (!isResponsable && threadId !== user.uid) throw new Error('Solo puedes escribir en tu conversación con el gestor.');
    if (isResponsable && threadId !== 'team' && !directory.some((member) => member.uid === threadId && member.active)) throw new Error('El empleado seleccionado no está activo.');
    const senderName = activeStaff?.name || user.email || 'Usuario';
    await setDoc(doc(collection(db, 'messages')), {
      threadId, senderId: user.uid, senderName, senderEmail: user.email || '',
      recipientId: isResponsable ? (threadId === 'team' ? 'team' : threadId) : 'manager',
      body: clean, createdAt: serverTimestamp(),
    });
    notify('Mensaje enviado.');
  };

  const doSignOut = async () => { await signOut(auth); setTab('inventory'); };
  const deleteMyAccount = async () => {
    const current = auth.currentUser;
    if (!current) return;
    const accepted = window.confirm('¿Eliminar definitivamente tu cuenta de acceso? Después podrás registrarte de nuevo con el mismo correo. Esta acción no se puede deshacer. Los datos generales del bar (productos, eventos y tareas) no se borrarán.');
    if (!accepted) return;
    try {
      await deleteUser(current);
      setGlobalError('La cuenta de acceso se ha eliminado. Ya puedes crear una cuenta nueva con ese correo.');
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? String((error as { code?: unknown }).code ?? '') : '';
      if (code === 'auth/requires-recent-login') setGlobalError('Por seguridad, cierra sesión, vuelve a entrar y elimina la cuenta inmediatamente. Si usas correo, restablece primero la contraseña si no la recuerdas.');
      else setGlobalError(explain(error));
    }
  };
  const nav = [
    { id: 'inventory', label: 'Almacén', icon: Package },
    { id: 'catalog', label: 'Catálogo', icon: Beer },
    { id: 'order', label: 'Pedidos', icon: ShoppingCart },
    { id: 'events', label: 'Eventos', icon: Beer },
    { id: 'tasks', label: 'Tareas', icon: ClipboardList },
    { id: 'chat', label: 'Gestión', icon: MessageCircle },
    { id: 'activity', label: 'Panel', icon: isResponsable ? LayoutDashboard : Activity },
  ];
  const pendingTasks = tasks.filter((task) => !task.completed).length;
  const lowStockCount = products.filter((product) => product.stock < product.minStock).length;
  const badgeFor = (id: string) => id === 'order' ? lowStockCount : id === 'tasks' ? pendingTasks : id === 'chat' && isTotalOwner ? pendingRequests.length : 0;

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setTab('inventory'); }}><span className="brand-mark small-mark">CR</span><span>CONTROL RESTAURANTE</span></a>
      <div className="top-actions">
        <span className={`connection-chip ${online ? 'is-online' : 'is-offline'}`}>{online ? <Wifi size={14}/> : <WifiOff size={14}/>}<span>{online ? 'Conectado' : 'Sin conexión'}</span></span>
        <span className="user-chip"><span className="avatar">{(activeStaff?.name || activeStaff?.email || 'C').charAt(0).toUpperCase()}</span><span className="user-chip-name">{activeStaff?.name || activeStaff?.email}</span></span>
        <PWAInstallButton compact/>
        <button className="icon-button danger" onClick={() => void deleteMyAccount()} aria-label="Eliminar mi cuenta" title="Eliminar mi cuenta"><Trash2 size={18}/></button>
        <button className="icon-button" onClick={() => void doSignOut()} aria-label="Cerrar sesión"><LogOut size={19}/></button>
      </div>
    </header>
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-identity">
          <div className="sidebar-brand"><span className="brand-mark small-mark">CR</span><div><b>CONTROL RESTAURANTE</b><small>{isResponsable ? 'Gestión responsable' : 'Usuario operativo'}</small></div></div>
          <div className="sidebar-user"><span className="avatar">{(activeStaff?.name || activeStaff?.email || 'C').charAt(0).toUpperCase()}</span><div><b>{activeStaff?.name || 'Equipo'}</b><small>{activeStaff?.email}</small></div></div>
        </div>
        <nav className="sidebar-nav" aria-label="Navegación">
          {nav.map(({ id, label, icon: Icon }) => <button key={id} className={tab === id ? 'side-nav-item active' : 'side-nav-item'} onClick={() => { setTab(id); setGlobalError(''); }}><Icon size={19}/><span>{label}</span>{badgeFor(id) > 0 && <span className="nav-badge">{badgeFor(id)}</span>}</button>)}
        </nav>
        <div className="sidebar-footer">
          <span className={`connection-chip ${online ? 'is-online' : 'is-offline'}`}>{online ? <Wifi size={14}/> : <WifiOff size={14}/>}<span>{online ? 'Conectado' : 'Sin conexión'}</span></span>
          <PWAInstallButton/>
          <button className="button button-outline full" onClick={() => void doSignOut()}><LogOut size={17}/>Cerrar sesión</button>
        </div>
      </aside>
      <main className="main-content">
      {globalError && <div className="notice notice-error global-notice"><AlertTriangle size={18}/><span>{globalError}</span><button className="icon-button" onClick={() => setGlobalError('')} aria-label="Cerrar"><X size={16}/></button></div>}
      {tab === 'inventory' && <section>
        <PageHeading eyebrow="CONTROL DE EXISTENCIAS" title="Almacén" description="Consulta y actualiza el stock al momento." action={<><button className="button button-outline" onClick={() => setScannerOpen(true)}><Barcode size={18}/>Escanear código</button>{isResponsable && <button className="button button-primary button-accent" onClick={() => setProductDialog(null)}><Plus size={19}/>Nuevo producto</button>}</>}/>
        <div className="toolbar"><label className="searchbox"><Search size={18}/><input placeholder="Buscar bebida, marca, código o categoría" value={search} onChange={(e) => setSearch(e.target.value)}/></label>
          <button className={`button ${filterLow ? 'button-warning' : 'button-outline'}`} onClick={() => setFilterLow(!filterLow)}><Filter size={17}/>Bajo mínimo{products.filter((p) => p.stock < p.minStock).length > 0 && <span className="count-badge">{products.filter((p) => p.stock < p.minStock).length}</span>}</button>
        </div>
        {products.length === 0 ? <Empty icon={<Package/>} title="Tu almacén está vacío" text="Registra el primer producto para empezar a controlar existencias." action={<button className="button button-primary" onClick={() => setProductDialog(null)}><Plus size={18}/>Añadir producto</button>}/> :
          <div className="product-list">{products.filter((p) => (!filterLow || p.stock < p.minStock) && `${p.name} ${p.brand ?? ''} ${p.barcode} ${p.category} ${p.formatLabel ?? ''}`.toLowerCase().includes(search.toLowerCase())).map((product) =>
            <ProductCard key={product.id} product={product} isResponsable={isResponsable} onChange={changeStock} onEdit={() => setProductDialog(product)} onDelete={async () => {
              if (window.confirm(`¿Eliminar ${product.name}? El historial de movimientos se conservará.`)) {
                try { await deleteDoc(doc(db, 'products', product.id)); notify('Producto eliminado.'); } catch (error) { setGlobalError(explain(error)); }
              }
            }}/>)}</div>}
      </section>}
      {tab === 'catalog' && <CatalogPage products={products} isResponsable={isResponsable} onStartScan={() => setScannerOpen(true)} scannedBarcode={catalogScannedBarcode} onBarcodeHandled={() => setCatalogScannedBarcode('')} onSave={async (draft, original) => {
        await saveProduct({
          name: draft.name, barcode: draft.barcode, photo: original?.photo ?? '', category: draft.category,
          unit: original?.unit ?? 'unidad', stock: draft.stock, minStock: draft.minStock,
          recommended: draft.recommended, location: original?.location ?? 'Almacén', notes: draft.notes,
          brand: draft.brand, volumeAmount: draft.volumeAmount, volumeUnit: draft.volumeUnit,
          formatLabel: draft.formatLabel, normalizedMl: draft.normalizedMl, price: draft.price, sku: draft.sku,
          packageType: draft.packageType, unitsPerPackage: draft.unitsPerPackage,
        }, original);
      }} onStockChange={changeStock} onDelete={async (product) => {
        if (!isResponsable) return;
        if (!window.confirm(`¿Eliminar ${product.name}? Se conservará su historial.`)) return;
        try { await deleteDoc(doc(db, 'products', product.id)); notify('Producto eliminado.'); }
        catch (error) { setGlobalError(explain(error)); }
      }} notify={notify}/>}
      {tab === 'order' && <OrderPage products={products} user={user} notify={notify} isResponsable={isResponsable} staff={directory}/> }
      {tab === 'events' && <section>
        <PageHeading eyebrow="CELEBRACIONES" title="Eventos" description="Registra consumos especiales y descuenta existencias de forma atómica." action={<button className="button button-primary" onClick={() => setEventDialog(true)}><Plus size={18}/>Nuevo evento</button>}/>
        {events.length ? <div className="event-list">{events.map((event) => <article className="event-card" key={event.id}>
          <div className="event-icon"><Beer/></div><div className="event-body"><div className="event-title-row"><div><span className="tag">{event.type}</span><h3>{event.name}</h3></div><span className={`tag ${event.reviewed ? 'tag-green' : 'tag-amber'}`}>{event.reviewed ? 'Revisado' : 'Pendiente de revisión'}</span></div>
            <p className="muted">{stamp(event.date)} · {event.attendees} asistentes{event.notes ? ` · ${event.notes}` : ''}</p>
            <div className="event-items">{event.items?.map((item) => <span key={item.productId}>{item.name}: {item.quantity} <span className="muted">({item.before} → {item.after})</span></span>)}</div>
            {isResponsable && <div className="inline-actions"><button className="button button-small button-outline" onClick={() => setEditingEvent(event)}><Settings size={15}/>Editar</button><button className="button button-small button-outline" onClick={async () => { try { await setDoc(doc(db, 'events', event.id), { reviewed: !event.reviewed }, { merge: true }); } catch (error) { setGlobalError(explain(error)); } }}>{event.reviewed ? 'Quitar revisión' : 'Marcar revisado'}</button><button className="icon-button danger" onClick={async () => { if (window.confirm('¿Eliminar este evento? Los movimientos de stock se conservarán.')) { try { await deleteDoc(doc(db, 'events', event.id)); } catch (error) { setGlobalError(explain(error)); } } }} aria-label="Eliminar evento"><Trash2 size={17}/></button></div>}
          </div></article>)}</div> : <Empty icon={<Beer/>} title="Todavía no hay eventos" text="Registra bodas, celebraciones y consumos especiales."/>}
      </section>}
      {tab === 'tasks' && <TasksPage tasks={tasks} staff={directory} user={user} isResponsable={isResponsable} filter={taskFilter} setFilter={setTaskFilter} onNew={() => setTaskDialog(true)} notify={notify} onError={(error) => setGlobalError(explain(error))}/>}
      {tab === 'chat' && <ChatPage messages={messages} directory={directory} user={user} isResponsable={isResponsable} isTotalOwner={isTotalOwner} pendingRequests={pendingRequests} onApprove={approveSignup} onCreateStaff={createStaffFromChat} onSend={sendMessage} onError={(error) => setGlobalError(explain(error))}/>}
      {tab === 'activity' && <ActivityPage isResponsable={isResponsable} isTotalOwner={isTotalOwner} user={user} products={products} movements={movements} directory={directory} movementFilter={movementFilter} setMovementFilter={setMovementFilter} onNotify={notify} onError={(error) => setGlobalError(explain(error))}/>}
      </main>
    </div>
    <nav className="bottom-nav" aria-label="Navegación principal">{nav.map(({ id, label, icon: Icon }) => <button key={id} className={tab === id ? 'nav-item active' : 'nav-item'} onClick={() => { setTab(id); setGlobalError(''); }}><Icon size={20}/><span>{label}</span>{badgeFor(id) > 0 && <span className="nav-badge">{badgeFor(id)}</span>}</button>)}</nav>
    {scannerOpen && <Scanner onScan={handleScan} onClose={() => setScannerOpen(false)}/>}
    {productDialog !== false && <ProductEditor product={productDialog} initialCode={scanCode} onClose={() => { setProductDialog(false); setScanCode(''); }} onSave={saveProduct}/>}
    {eventDialog && <EventEditor products={products} onClose={() => setEventDialog(false)} onSave={saveEvent}/>}
    {editingEvent && <EventMetadataEditor event={editingEvent} onClose={() => setEditingEvent(null)} onSave={async (changes) => {
      try { await setDoc(doc(db, 'events', editingEvent.id), changes, { merge: true }); setEditingEvent(null); notify('Evento actualizado.'); }
      catch (error) { setGlobalError(explain(error)); throw error; }
    }}/>}
    {taskDialog && <TaskEditor staff={directory} currentUid={user.uid} onClose={() => setTaskDialog(false)} onSave={createTask}/>}
    {toast && <div className="toast"><CheckCircle2 size={18}/>{toast}</div>}
  </div>;
}

function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return <div className="page-heading"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="muted">{description}</p></div><div className="heading-actions">{action}</div></div>;
}
function Empty({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return <div className="empty-state"><span className="empty-icon">{icon}</span><h3>{title}</h3><p className="muted">{text}</p>{action}</div>;
}

function ProductCard({ product, isResponsable, onChange, onEdit, onDelete }: {
  product: Product; isResponsable: boolean; onChange: (product: Product, change: number, exact?: number) => Promise<void>;
  onEdit: () => void; onDelete: () => void;
}) {
  const [exact, setExact] = useState(String(product.stock));
  return <article className="product-card">
    <div className="product-photo">{product.photo ? <img src={product.photo} alt=""/> : <Package size={23}/>}</div>
    <div className="product-info"><div className="product-title"><h3>{product.name}</h3>{product.brand && <span className="product-brand">{product.brand}</span>}</div>
      <p className="muted product-meta">{product.category || 'Sin categoría'} · {product.location} · {product.formatLabel || product.unit}{product.barcode && ` · ${product.barcode}`}</p>
      {product.notes && <p className="product-notes">{product.notes}</p>}
      <div className="stock-row"><div className="stock-stat"><strong>{product.stock}</strong><span>{['Refrescos','Aguas','Cervezas','Vinos y Licores','Zumos y Néctares'].includes(product.category) ? 'botellas/unidades' : 'unidades'} disponibles</span>{(product.unitsPerPackage??0)>1&&<small className="muted tiny">{Math.floor(product.stock/(product.unitsPerPackage??1))} {product.packageType==='caja'?'cajas':(product.packageType??'paquete')+'s'} · {product.stock%(product.unitsPerPackage??1)} sueltas</small>}</div>
        <div className="stock-controls"><button className="stock-button" aria-label={`Restar ${product.name}`} disabled={product.stock <= 0} onClick={() => void onChange(product, -1)}><Minus size={19}/></button><button className="stock-button stock-plus" aria-label={`Sumar ${product.name}`} onClick={() => void onChange(product, 1)}><Plus size={19}/></button></div>
      </div>
      <div className="product-footer"><span className="muted tiny">Actualizado: {stamp(product.updatedAt)}</span><div className="stock-adjust"><label htmlFor={`exact-${product.id}`}>Ajustar:</label><input id={`exact-${product.id}`} type="number" min="0" max="1000000" inputMode="numeric" value={exact} onChange={(e) => setExact(e.target.value)}/><button className="button button-small button-outline" onClick={() => void onChange(product, 0, Number(exact))}>Aplicar</button></div>
        {isResponsable && <div className="inline-actions"><button className="button button-small button-outline" onClick={onEdit}><Settings size={15}/>Editar ficha</button><button className="icon-button danger" onClick={onDelete} aria-label={`Eliminar ${product.name}`}><Trash2 size={17}/></button></div>}
      </div>
    </div>
  </article>;
}

function ProductEditor({ product, initialCode, onClose, onSave }: {
  product: Product | null; initialCode: string; onClose: () => void; onSave: (draft: ProductDraft, original: Product | null) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [draft, setDraft] = useState<ProductDraft>({
    name: product?.name ?? '', barcode: product?.barcode ?? initialCode, photo: product?.photo ?? '',
    category: product?.category ?? '', unit: product?.unit ?? 'unidad', stock: product?.stock ?? 0,
    minStock: product?.minStock ?? 0, recommended: product?.recommended ?? 0, location: product?.location ?? 'Almacén', notes: product?.notes ?? '',
    packageType: product?.packageType ?? 'caja', unitsPerPackage: product?.unitsPerPackage ?? 24,
  });
  const [stockPackages, setStockPackages] = useState(Math.floor((product?.stock ?? 0) / Math.max(1, product?.unitsPerPackage ?? 24)));
  const [looseUnits, setLooseUnits] = useState((product?.stock ?? 0) % Math.max(1, product?.unitsPerPackage ?? 24));
  const update = (key: keyof ProductDraft, value: string | number) => setDraft((current) => ({ ...current, [key]: value }));
  const setPackageCount = (value: number) => {
    const count = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
    setStockPackages(count);
    setDraft((current) => ({ ...current, stock: count * Math.max(1, current.unitsPerPackage ?? 1) + looseUnits }));
  };
  const setPackageSize = (value: number) => {
    const packSize = Math.max(1, Math.floor(Number.isFinite(value) ? value : 1));
    const total = draft.stock;
    setStockPackages(Math.floor(total / packSize));
    setLooseUnits(total % packSize);
    setDraft((current) => ({ ...current, unitsPerPackage: packSize, stock: total }));
  };
  const image = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Selecciona un archivo de imagen.'); return; }
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas'); canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    update('photo', canvas.toDataURL('image/jpeg', 0.75));
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError('');
    if (!draft.name.trim() || draft.stock < 0) { setError('Revisa el nombre y el stock, que debe ser cero o mayor.'); return; }
    setBusy(true);
    try { await onSave({ ...draft, name: draft.name.trim(), barcode: draft.barcode.trim(), category: draft.category.trim() }, product); }
    catch (reason) { setError(explain(reason)); } finally { setBusy(false); }
  };
  return <Modal title={product ? 'Editar producto' : 'Registrar producto'} onClose={onClose} wide>
    <form className="form-grid" onSubmit={submit}>
      {error && <div className="notice notice-error form-full">{error}</div>}
      <Field label="Nombre"><input required maxLength={100} value={draft.name} onChange={(e) => update('name', e.target.value)}/></Field>
      <Field label="Código de barras"><input value={draft.barcode} onChange={(e) => update('barcode', e.target.value)} autoComplete="off"/></Field>
      <Field label="Categoría"><input value={draft.category} onChange={(e) => update('category', e.target.value)} placeholder="Cervezas, refrescos…"/></Field>
      <Field label="Unidad"><select value={draft.unit} onChange={(e) => update('unit', e.target.value)}>{units.map((unit) => <option key={unit}>{unit}</option>)}</select></Field>
      <Field label="Tipo de envase"><select value={draft.packageType ?? 'caja'} onChange={(e) => update('packageType', e.target.value as NonNullable<ProductDraft['packageType']>)}>{['caja','paquete','pack','bandeja','fardo','saco'].map((value) => <option key={value} value={value}>{value.charAt(0).toUpperCase()+value.slice(1)}</option>)}</select></Field>
      <Field label={`Unidades por ${draft.packageType ?? 'caja'}`}><input required type="number" min="1" max="1000" step="1" value={draft.unitsPerPackage ?? 24} onChange={(e) => setPackageSize(Number(e.target.value))}/></Field>
      <Field label={`Stock disponible (${draft.packageType ?? 'cajas'})`}><input required type="number" min="0" max="1000000" step="1" value={stockPackages || ''} placeholder="Ej. 5" onChange={(e) => setPackageCount(Number(e.target.value))}/></Field>
      <div className="field"><span>Total calculado en botellas/unidades</span><strong className="stock-total-preview">{draft.stock.toLocaleString('es-ES')} unidades</strong><small className="muted">{stockPackages} {draft.packageType === 'caja' ? 'cajas' : (draft.packageType ?? 'caja')+'s'} × {draft.unitsPerPackage ?? 24} + {looseUnits} sueltas.</small></div>
      <Field label="Ubicación"><select value={draft.location} onChange={(e) => update('location', e.target.value)}>{locations.map((location) => <option key={location}>{location}</option>)}</select></Field>
      <Field label="Foto (opcional)"><input type="file" accept="image/*" capture="environment" onChange={(e) => void image(e.target.files?.[0])}/></Field>
      {draft.photo && <div className="photo-preview"><img src={draft.photo} alt="Vista previa"/><button type="button" className="button button-small button-outline" onClick={() => update('photo', '')}>Quitar foto</button></div>}
      <Field label="Observaciones"><textarea rows={2} value={draft.notes} onChange={(e) => update('notes', e.target.value)}/></Field>
      <div className="form-full modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancelar</button><button disabled={busy} className="button button-primary">{busy ? 'Guardando…' : 'Guardar producto'}</button></div>
    </form>
  </Modal>;
}

function OrderPage({ products, user, notify, isResponsable, staff }: { products: Product[]; user: User; notify: (message: string) => void; isResponsable: boolean; staff: Staff[] }) {
  type OrderMode = 'units' | 'boxes';
  type DraftLine = { quantity: number; mode: OrderMode; unitsPerBox: number };
  type OrderLine = { productId: string; name: string; category: string; unit: string; quantity: number; mode?: OrderMode; unitsPerBox?: number; packageType?: string; totalUnits?: number; stock: number; price: number };
  type SavedOrder = { id: string; status: string; createdBy: string; createdByEmail?: string; createdAt?: { toDate?: () => Date } | string; items: OrderLine[]; totalItems?: number; totalUnits?: number };
  const [lines,setLines]=useState<Record<string,DraftLine>>({});
  const [orders,setOrders]=useState<SavedOrder[]>(()=>{try{return JSON.parse(localStorage.getItem('control-bar-orders')||'[]') as SavedOrder[];}catch{return [];}});
  const [saving,setSaving]=useState(false);
  const [filter,setFilter]=useState<'all'|'mine'>('all');
  const [error,setError]=useState('');
  useEffect(()=>onSnapshot(isResponsable?collection(db,'orders'):query(collection(db,'orders'),where('createdBy','==',user.uid)),snap=>{const cloud=snap.docs.map(d=>({id:d.id,...d.data()} as SavedOrder));setOrders(current=>{const local=current.filter(o=>o.id.startsWith('local-'));const merged=[...cloud,...local];localStorage.setItem('control-bar-orders',JSON.stringify(local));return merged.sort((x,y)=>new Date(typeof y.createdAt==='string'?y.createdAt:y.createdAt?.toDate?.()?.toISOString()??0).getTime()-new Date(typeof x.createdAt==='string'?x.createdAt:x.createdAt?.toDate?.()?.toISOString()??0).getTime());});},()=>{/* El modo personal local sigue disponible aunque Firestore aún no tenga las reglas nuevas. */}),[]);
  const selected=products.filter(p=>(lines[p.id]?.quantity??0)>0);
  const lineUnits=(line:DraftLine)=>line.mode==='boxes'?line.quantity*line.unitsPerBox:line.quantity;
  const totalUnits=selected.reduce((sum,p)=>sum+lineUnits(lines[p.id]),0);
  const setQty=(id:string,value:number)=>setLines(old=>{const next={...old};const current=next[id]??{quantity:0,mode:'units' as OrderMode,unitsPerBox:0};const quantity=Math.max(0,Math.floor(Number.isFinite(value)?value:0));if(quantity===0){delete next[id];}else next[id]={...current,quantity};return next;});
  const setMode=(id:string,mode:OrderMode)=>setLines(old=>{const p=products.find(x=>x.id===id);return {...old,[id]:{...(old[id]??{quantity:0,unitsPerBox:p?.unitsPerPackage??0}),mode,unitsPerBox:old[id]?.unitsPerBox||p?.unitsPerPackage||0}};});
  const setUnitsPerBox=(id:string,value:number)=>setLines(old=>{const p=products.find(x=>x.id===id);return {...old,[id]:{...(old[id]??{quantity:0,mode:'boxes' as OrderMode}),unitsPerBox:Math.max(0,Math.floor(Number.isFinite(value)?value:0)),packageType:p?.packageType||'caja'}};});
  const suggested=(p:Product)=>Math.max(0,p.stock<p.minStock?Math.max(p.recommended,p.minStock-p.stock):0);
  const fillSuggested=()=>setLines(Object.fromEntries(products.map(p=>[p.id,{quantity:suggested(p),mode:'units' as OrderMode,unitsPerBox:0}]).filter(([,line])=>(line as DraftLine).quantity>0)));
  const saveOrder=async()=>{
    if(!selected.length){setError('Añade al menos un producto y una cantidad al pedido.');return;}
    const incomplete=selected.find(p=>lines[p.id].mode==='boxes'&&lines[p.id].unitsPerBox<1);
    if(incomplete){setError('Indica cuántas botellas contiene cada caja de '+incomplete.name+'.');return;}
    setSaving(true);setError('');
    const items:OrderLine[]=selected.map(p=>{const line=lines[p.id];const total=lineUnits(line);return {productId:p.id,name:p.name,category:p.category,unit:p.formatLabel||p.unit,quantity:line.quantity,mode:line.mode,unitsPerBox:line.mode==='boxes'?line.unitsPerBox:1,packageType:p.packageType||'caja',totalUnits:total,stock:p.stock,price:Number(p.price??0)};});
    const orderTotalUnits=items.reduce((sum,item)=>sum+(item.totalUnits??item.quantity),0);
    try{
      const ref=doc(collection(db,'orders'));
      await setDoc(ref,{status:'pending',createdBy:user.uid,createdByEmail:user.email??'',createdAt:serverTimestamp(),items,totalItems:items.length,totalUnits:orderTotalUnits});
      setLines({});notify('Pedido enviado y guardado en la nube.');
    }catch(reason){const localOrder:SavedOrder={id:'local-'+Date.now(),status:'pending',createdBy:user.uid,createdByEmail:user.email??'',createdAt:new Date().toISOString(),items,totalItems:items.length,totalUnits:orderTotalUnits};setOrders(current=>{const next=[localOrder,...current.filter(o=>!o.id.startsWith('local-'))];localStorage.setItem('control-bar-orders',JSON.stringify(next.filter(o=>o.id.startsWith('local-'))));return next;});setLines({});setError('Firebase todavía no permite guardar pedidos compartidos. Este pedido se ha guardado en este teléfono para que puedas trabajar ahora.');notify('Pedido guardado en este dispositivo.');}
    finally{setSaving(false);}
  };
  const changeStatus=async(order:SavedOrder,status:'approved'|'received')=>{
    try{if(!order.id.startsWith('local-'))await setDoc(doc(db,'orders',order.id),{status,reviewedBy:user.uid,reviewedAt:serverTimestamp()},{merge:true});setOrders(current=>{const next=current.map(o=>o.id===order.id?{...o,status}:o);localStorage.setItem('control-bar-orders',JSON.stringify(next.filter(o=>o.id.startsWith('local-'))));return next;});notify(status==='approved'?'Pedido aprobado.':'Pedido marcado como recibido.');}
    catch(reason){setError('No se pudo actualizar el pedido compartido: '+explain(reason));}
  };
  const visibleOrders=orders.filter(o=>filter==='all'||o.createdBy===user.uid);
  const statusLabel=(s:string)=>s==='pending'?'Pendiente':s==='approved'?'Aprobado':s==='received'?'Recibido':'Borrador';
  return <section>
    <PageHeading eyebrow="COMPRAS Y REPOSICIÓN" title="Pedidos" description="Prepara pedidos por unidades o cajas y consulta su estado." action={<><button className="button button-outline" onClick={fillSuggested}>Rellenar reposición sugerida</button><button className="button button-primary" disabled={saving||!selected.length} onClick={()=>void saveOrder()}><ShoppingCart size={17}/>{saving?'Enviando…':'Enviar pedido'}</button></>}/>
    {error&&<div className="notice notice-error">{error}</div>}
    <div className="order-compose">
      <div className="audit-heading"><div><h2>Crear pedido</h2><p className="muted">Elige si pides unidades sueltas o cajas completas.</p></div><span className="tag tag-blue">{selected.length} productos · {totalUnits} botellas/unidades</span></div>
      {products.length===0?<Empty icon={<Package/>} title="Todavía no hay productos" text="Registra primero bebidas y productos en el catálogo."/>:
      <div className="order-product-list">{[...products].sort((x,y)=>x.name.localeCompare(y.name,'es')).map(p=>{const line=lines[p.id]??{quantity:0,mode:'units' as OrderMode,unitsPerBox:p.unitsPerPackage??0};const units=line.mode==='boxes'?line.quantity*line.unitsPerBox:line.quantity;return <article className="order-product-row" key={p.id}>
        <div className="order-product-info"><b>{p.name}</b><small>{p.brand?p.brand+' · ':''}{p.category} · {p.formatLabel||p.unit}</small><small>Stock disponible: {p.stock}</small></div>
        <div className="order-line-controls">
          <label className="order-mode"><span>Tipo de pedido</span><select value={line.mode} onChange={e=>setMode(p.id,e.target.value as OrderMode)}><option value="units">Unidades</option><option value="boxes">{(p.packageType||'caja').charAt(0).toUpperCase()+(p.packageType||'caja').slice(1)}</option></select></label>
          {line.mode==='boxes'&&<label className="order-box-size"><span>Unidades por {p.packageType||'caja'}</span><input type="number" inputMode="numeric" min="1" step="1" value={line.unitsPerBox||''} onChange={e=>setUnitsPerBox(p.id,e.target.value===''?0:Number(e.target.value))}/></label>}
          <div className="order-qty"><span>{line.mode==='boxes'?'Número de cajas':'Cantidad de unidades'}</span><div className="order-qty-control"><button type="button" className="order-qty-step" aria-label="Restar cantidad" disabled={!line.quantity} onClick={()=>setQty(p.id,line.quantity-1)}>−</button><input aria-label={'Cantidad de '+p.name} type="number" inputMode="numeric" min="0" step="1" value={line.quantity||''} onChange={e=>setQty(p.id,e.target.value===''?0:Number(e.target.value))}/><button type="button" className="order-qty-step" aria-label="Añadir cantidad" onClick={()=>setQty(p.id,line.quantity+1)}>+</button></div></div>
          {line.quantity>0&&<small className="order-line-total">{line.mode==='boxes'?line.quantity+' '+(p.packageType||'cajas')+' × '+line.unitsPerBox+' = '+units+' unidades':'Total: '+units+' unidades'}</small>}
        </div>
      </article>})}</div>}
      <div className="inline-actions"><button className="button button-outline" onClick={()=>setLines({})}>Vaciar pedido</button><button className="button button-primary" disabled={saving||!selected.length} onClick={()=>void saveOrder()}><ShoppingCart size={17}/>{saving?'Enviando…':'Guardar y enviar pedido'}</button></div>
    </div>
    <div className="audit-heading"><div><h2>Historial de pedidos</h2><p className="muted">Consulta los pedidos guardados en este dispositivo o sincronizados.</p></div><div className="filter-tabs"><button className={filter==='all'?'filter-tab selected':'filter-tab'} onClick={()=>setFilter('all')}>Todos</button><button className={filter==='mine'?'filter-tab selected':'filter-tab'} onClick={()=>setFilter('mine')}>Los míos</button></div></div>
    {visibleOrders.length===0?<Empty icon={<ShoppingCart/>} title="Todavía no hay pedidos guardados" text="Crea el primer pedido arriba; aparecerá aquí cuando se guarde."/>:
      <div className="saved-order-list">{visibleOrders.map(order=><article className="saved-order-card" key={order.id}><div className="saved-order-head"><div><b>Pedido · {stamp(order.createdAt)}</b><small>{staff.find(member=>member.uid===order.createdBy)?.name||order.createdByEmail||'Usuario'} · {order.totalItems??order.items?.length??0} productos · {order.totalUnits??0} botellas/unidades</small></div><span className={order.status==='received'?'tag tag-green':order.status==='approved'?'tag tag-blue':'tag tag-amber'}>{statusLabel(order.status)}</span></div><div className="saved-order-items">{(order.items??[]).map((item,i)=><span key={item.productId||i}>{item.name}: <b>{item.mode==='boxes'?item.quantity+' '+(item.packageType||'cajas')+' ('+(item.unitsPerBox??'?')+' por '+(item.packageType||'caja')+' = '+(item.totalUnits??item.quantity*(item.unitsPerBox??1))+' unidades)':item.quantity+' unidades'} · {item.unit}</b></span>)}</div>{isResponsable&&order.status!=='received'&&<div className="inline-actions">{order.status==='pending'&&<button className="button button-small button-outline" onClick={()=>void changeStatus(order,'approved')}>Aprobar pedido</button>}<button className="button button-small button-primary" onClick={()=>void changeStatus(order,'received')}>Marcar recibido</button></div>}</article>)}</div>}
  </section>;
}

function EventEditor({ products, onClose, onSave }: {
  products: Product[]; onClose: () => void;
  onSave: (data: { type: string; name: string; date: string; attendees: number; notes: string; items: { productId: string; quantity: number }[] }) => Promise<void>;
}) {
  const [type, setType] = useState<string>('Celebración'); const [name, setName] = useState(''); const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [attendees, setAttendees] = useState(0); const [notes, setNotes] = useState(''); const [items, setItems] = useState<Record<string, number>>({});
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError('');
    const selected = Object.entries(items).filter(([, quantity]) => quantity > 0).map(([productId, quantity]) => ({ productId, quantity }));
    if (!selected.length) { setError('Selecciona al menos un producto consumido.'); return; }
    setBusy(true);
    try { await onSave({ type, name: name.trim(), date, attendees, notes: notes.trim(), items: selected }); }
    catch (reason) { setError(explain(reason)); } finally { setBusy(false); }
  };
  return <Modal title="Nuevo evento" onClose={onClose} wide><form className="form-grid" onSubmit={submit}>
    {error && <div className="notice notice-error form-full">{error}</div>}
    <Field label="Tipo"><select value={type} onChange={(e) => setType(e.target.value)}>{eventTypes.map((option) => <option key={option}>{option}</option>)}</select></Field>
    <Field label="Nombre"><input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Boda de Ana y Luis"/></Field>
    <Field label="Fecha"><input required type="date" value={date} onChange={(e) => setDate(e.target.value)}/></Field>
    <Field label="Asistentes"><input type="number" min="0" step="1" value={attendees} onChange={(e) => setAttendees(Math.max(0, Number(e.target.value)))}/></Field>
    <Field label="Observaciones"><textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)}/></Field>
    <div className="form-full"><h3 className="section-label">Productos consumidos</h3>{products.length ? <div className="consumption-list">{products.map((p) => <label className="consumption-row" key={p.id}><input type="checkbox" checked={(items[p.id] ?? 0) > 0} onChange={(e) => setItems((old) => ({ ...old, [p.id]: e.target.checked ? 1 : 0 }))}/><span className="consumption-name">{p.name}<small>Stock: {p.stock} {p.unit}</small></span><input aria-label={`Cantidad de ${p.name}`} type="number" min="0" max={p.stock} disabled={(items[p.id] ?? 0) === 0} value={items[p.id] ?? 0} onChange={(e) => setItems((old) => ({ ...old, [p.id]: Number(e.target.value) }))}/></label>)}</div> : <p className="muted">Primero registra productos en el almacén.</p>}</div>
    <div className="form-full modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancelar</button><button className="button button-primary" disabled={busy || products.length === 0}>{busy ? 'Guardando…' : 'Guardar y descontar stock'}</button></div>
  </form></Modal>;
}

function EventMetadataEditor({ event, onClose, onSave }: {
  event: BarEvent; onClose: () => void;
  onSave: (changes: Pick<BarEvent, 'type' | 'name' | 'date' | 'attendees' | 'notes'>) => Promise<void>;
}) {
  const [type, setType] = useState(event.type); const [name, setName] = useState(event.name);
  const [date, setDate] = useState(event.date); const [attendees, setAttendees] = useState(event.attendees);
  const [notes, setNotes] = useState(event.notes); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  return <Modal title="Editar evento" onClose={onClose}><form className="stack" onSubmit={async (formEvent) => {
    formEvent.preventDefault(); setBusy(true); setError('');
    try { await onSave({ type, name: name.trim(), date, attendees, notes: notes.trim() }); }
    catch (reason) { setError(explain(reason)); } finally { setBusy(false); }
  }}>
    <div className="notice notice-info">Los productos y movimientos originales se conservan; esta edición solo cambia los datos del evento.</div>
    {error && <div className="notice notice-error">{error}</div>}
    <Field label="Tipo"><select value={type} onChange={(e) => setType(e.target.value)}>{eventTypes.map((option) => <option key={option}>{option}</option>)}</select></Field>
    <Field label="Nombre"><input required value={name} onChange={(e) => setName(e.target.value)}/></Field>
    <Field label="Fecha"><input required type="date" value={date} onChange={(e) => setDate(e.target.value)}/></Field>
    <Field label="Asistentes"><input type="number" min="0" step="1" value={attendees} onChange={(e) => setAttendees(Math.max(0, Number(e.target.value)))}/></Field>
    <Field label="Observaciones"><textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)}/></Field>
    <div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancelar</button><button className="button button-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar cambios'}</button></div>
  </form></Modal>;
}

function TasksPage({ tasks, staff, user, isResponsable, filter, setFilter, onNew, notify, onError }: {
  tasks: BarTask[]; staff: Staff[]; user: User; isResponsable: boolean; filter: string; setFilter: (filter: string) => void;
  onNew: () => void; notify: (message: string) => void; onError: (error: unknown) => void;
}) {
  const shown = tasks.filter((task) => (isResponsable || task.assignee === user.uid || task.assignee === 'team') && (filter === 'pendientes' ? !task.completed : filter === 'completadas' ? task.completed : (task.assignee === user.uid || task.assignee === 'team') && !task.completed));
  const toggle = async (task: BarTask) => {
    if (task.completed && !isResponsable) return;
    if (task.completed && isResponsable && !task.reviewedAt) {
      try { await setDoc(doc(db, 'tasks', task.id), { reviewedAt: serverTimestamp(), reviewedBy: user.uid }, { merge: true }); notify('Trabajo comprobado y revisado.'); }
      catch (error) { onError(error); }
      return;
    }
    const completionNotes = task.completed ? undefined : window.prompt('Observaciones de la tarea (opcional):');
    if (completionNotes === null) return;
    try { await setDoc(doc(db, 'tasks', task.id), task.completed ? { completed: false, completedAt: null, completedBy: null, reviewedAt: null, reviewedBy: null } : { completed: true, completedAt: serverTimestamp(), completedBy: user.uid, completionNotes: completionNotes?.trim() ?? '' }, { merge: true }); notify(task.completed ? 'Tarea reabierta.' : 'Tarea completada.'); }
    catch (error) { onError(error); }
  };
  const remove = async (task: BarTask) => {
    if (!window.confirm(`¿Eliminar la tarea «${task.title}»?`)) return;
    try { await deleteDoc(doc(db, 'tasks', task.id)); } catch (error) { onError(error); }
  };
  const createCalmDay = async () => {
    const batch = writeBatch(db);
    ['Repasar y limpiar barra', 'Reponer cámaras', 'Revisar terraza', 'Limpiar mesas', 'Preparar zona de servicio'].forEach((title) => {
      batch.set(doc(collection(db, 'tasks')), { title, priority: 'normal', assignee: 'team', completed: false, createdBy: user.uid, createdAt: serverTimestamp() });
    });
    try { await batch.commit(); notify('Plantilla de día tranquilo añadida al equipo.'); }
    catch (error) { onError(error); }
  };
  return <section><PageHeading eyebrow="ORGANIZACIÓN DEL EQUIPO" title="Tareas diarias" description="Reparte el trabajo y marca lo que ya está hecho." action={isResponsable && <><button className="button button-outline" onClick={() => void createCalmDay()}><ClipboardList size={17}/>Día tranquilo</button><button className="button button-primary" onClick={onNew}><Plus size={18}/>Nueva tarea</button></>}/>
    <div className="filter-tabs">{[['pendientes', 'Pendientes'], ['completadas', 'Completadas'], ['mías', 'Mías']].map(([value, label]) => <button key={value} className={filter === value ? 'filter-tab selected' : 'filter-tab'} onClick={() => setFilter(value)}>{label}</button>)}</div>
    {shown.length ? <div className="task-list">{shown.map((task) => <article className={`task-card ${task.completed ? 'task-done' : ''}`} key={task.id}>
      <button className={`check-task ${task.completed ? 'checked' : ''}`} onClick={() => void toggle(task)} aria-label={task.completed ? (isResponsable && !task.reviewedAt ? 'Revisar tarea' : 'Reabrir tarea') : 'Marcar realizada'} title={task.completed ? (isResponsable && !task.reviewedAt ? 'Marcar como revisada' : 'Reabrir tarea') : 'Marcar realizada'}><Check size={18}/></button>
      <div className="task-copy"><h3>{task.title}</h3><p className="muted">{task.assignee === 'team' ? 'Todo el equipo' : staff.find((member) => member.uid === task.assignee)?.name || 'Usuario'} · {stamp(task.createdAt)}{task.completedAt ? ` · Realizada por ${staff.find((member) => member.uid === task.completedBy)?.name || 'empleado'} · ${stamp(task.completedAt)}` : ''}{task.reviewedAt ? ` · Revisada por gestor · ${stamp(task.reviewedAt)}` : ''}</p>{task.completionNotes && <p className="muted">{task.completionNotes}</p>}</div>
      <span className={`tag ${task.priority === 'alta' ? 'tag-red' : 'tag-blue'}`}>{task.priority === 'alta' ? 'Prioridad alta' : 'Normal'}</span>
      {isResponsable && <button className="icon-button danger" aria-label="Eliminar tarea" onClick={() => void remove(task)}><Trash2 size={17}/></button>}
    </article>)}</div> : <Empty icon={<ClipboardList/>} title="No hay tareas en esta vista" text="Añade tareas para organizar el trabajo diario."/>}
  </section>;
}

function TaskEditor({ staff, currentUid, onClose, onSave }: { staff: Staff[]; currentUid: string; onClose: () => void; onSave: (data: { title: string; priority: 'normal' | 'alta'; assignee: string }) => Promise<void> }) {
  const [title, setTitle] = useState(''); const [priority, setPriority] = useState<'normal' | 'alta'>('normal'); const [assignee, setAssignee] = useState('team'); const [busy, setBusy] = useState(false);
  const templates = ['Limpiar barra', 'Reponer cámaras', 'Revisar terraza', 'Limpiar mesas', 'Preparar zona de servicio'];
  return <Modal title="Nueva tarea" onClose={onClose}><form className="stack" onSubmit={async (event) => { event.preventDefault(); setBusy(true); await onSave({ title: title.trim(), priority, assignee }); setBusy(false); }}>
    <Field label="Tarea"><input required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Describe qué hay que hacer"/></Field>
    <div className="template-row">{templates.map((template) => <button type="button" className="chip-button" key={template} onClick={() => setTitle(template)}>{template}</button>)}</div>
    <Field label="Prioridad"><select value={priority} onChange={(e) => setPriority(e.target.value as 'normal' | 'alta')}><option value="normal">Normal</option><option value="alta">Alta</option></select></Field>
    <Field label="Asignar a"><select value={assignee} onChange={(e) => setAssignee(e.target.value)}><option value="team">Todo el equipo</option><option value={currentUid}>A mí</option>{staff.filter((member) => member.active && member.uid !== currentUid).map((member) => <option key={member.uid} value={member.uid}>{member.name || member.email}</option>)}</select></Field>
    <div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancelar</button><button className="button button-primary" disabled={busy}>{busy ? 'Guardando…' : 'Crear tarea'}</button></div>
  </form></Modal>;
}


function ChatPage({ messages, directory, user, isResponsable, isTotalOwner, pendingRequests, onApprove, onCreateStaff, onSend, onError }: {
  messages: ChatMessage[]; directory: Staff[]; user: User; isResponsable: boolean; isTotalOwner: boolean; pendingRequests: any[];
  onApprove: (request: any) => Promise<void>; onCreateStaff: (data: { name: string; email: string; password: string }) => Promise<void>;
  onSend: (body: string, threadId: string) => Promise<void>; onError: (error: unknown) => void;
}) {
  const [thread, setThread] = useState(isResponsable ? 'team' : user.uid);
  const [body, setBody] = useState(''); const [sending, setSending] = useState(false);
  const [createOpen, setCreateOpen] = useState(false); const [newName, setNewName] = useState(''); const [newEmail, setNewEmail] = useState(''); const [newPassword, setNewPassword] = useState(''); const [creating, setCreating] = useState(false);
  const visible = messages.filter((message) => isResponsable ? message.threadId === thread : message.threadId === user.uid || message.threadId === 'team');
  const selectedEmployee = directory.find((member) => member.uid === thread);
  const emailHref = selectedEmployee ? `mailto:${selectedEmployee.email}?subject=${encodeURIComponent('Mensaje de CONTROL RESTAURANTE')}&body=${encodeURIComponent(body)}` : '';
  const submit = async (event: FormEvent) => { event.preventDefault(); if (!body.trim()) return; setSending(true); try { await onSend(body, thread); setBody(''); } catch (error) { onError(error); } finally { setSending(false); } };
  const submitNewStaff = async (event: FormEvent) => { event.preventDefault(); setCreating(true); try { await onCreateStaff({ name: newName.trim(), email: newEmail.trim(), password: newPassword }); setNewName(''); setNewEmail(''); setNewPassword(''); setCreateOpen(false); } catch (error) { onError(error); } finally { setCreating(false); } };
  return <section><PageHeading eyebrow="COMUNICACIÓN Y PERSONAL" title="Mensajes / Gestión" description={isResponsable ? 'Envía avisos a todo el equipo, inicia chats privados y gestiona las altas.' : 'Tu conversación privada con el gestor y los avisos generales del equipo.'} action={isTotalOwner && <button className="button button-primary" onClick={() => setCreateOpen(true)}><UserPlus size={17}/>Nuevo empleado</button>}/>
    {isTotalOwner && <article className="panel-card access-requests"><div className="card-heading"><div><h2>Solicitudes de acceso pendientes</h2><p className="muted">Aprueba manualmente a cada nuevo empleado antes de que pueda entrar.</p></div><span className="request-count">{pendingRequests.length}</span></div>
      {pendingRequests.length ? <div className="staff-list">{pendingRequests.map((request) => <div className="staff-row" key={request.id}><span className="avatar">{(request.name || request.email).charAt(0).toUpperCase()}</span><span className="staff-copy"><b>{request.name}</b><small>{request.email}</small></span><button className="button button-primary button-small" onClick={() => void onApprove(request)}>Aprobar acceso</button></div>)}</div> : <p className="muted small">No hay solicitudes pendientes. También puedes dar de alta directamente con «Nuevo empleado».</p>}
    </article>}
    {isResponsable && <div className="filter-tabs chat-threads"><button className={thread === 'team' ? 'filter-tab selected' : 'filter-tab'} onClick={() => setThread('team')}>Todo el equipo</button>{directory.filter((member) => member.active && member.uid !== user.uid).map((member) => <button key={member.uid} className={thread === member.uid ? 'filter-tab selected' : 'filter-tab'} onClick={() => setThread(member.uid)}>{member.name || member.email}</button>)}</div>}
    <div className="chat-window" aria-live="polite">{visible.length ? visible.map((message) => <article key={message.id} className={message.senderId === user.uid ? 'chat-bubble chat-mine' : 'chat-bubble'}><div className="chat-message-meta"><b>{message.senderName}</b><span>{stamp(message.createdAt)}</span></div><p>{message.body}</p></article>) : <Empty icon={<MessageCircle/>} title="Todavía no hay mensajes" text={isResponsable ? (thread === 'team' ? 'Escribe una orden o un aviso para todo el equipo.' : 'Inicia aquí la conversación privada con este empleado.') : 'Aquí aparecerán los mensajes del gestor y los avisos del equipo.'}/>}</div>
    <form className="chat-compose" onSubmit={(event) => void submit(event)}><textarea rows={2} maxLength={2000} value={body} onChange={(event) => setBody(event.target.value)} placeholder={isResponsable ? (thread === 'team' ? 'Escribe una orden para todo el equipo…' : 'Escribe un mensaje privado…') : 'Escribe un mensaje al gestor…'}/><button className="button button-primary" disabled={sending || !body.trim()}><Send size={17}/>{sending ? 'Enviando…' : 'Enviar'}</button></form>
    {isResponsable && selectedEmployee && <a className="button button-outline" style={{marginTop:8,display:'inline-flex'}} href={emailHref}>Preparar correo para {selectedEmployee.email}</a>}
    {createOpen && isTotalOwner && <Modal title="Dar de alta a un empleado" onClose={() => setCreateOpen(false)}><form className="stack" onSubmit={(event) => void submitNewStaff(event)}><div className="notice notice-info"><Shield size={17}/>Se creará como camarero. El empleado recibirá verificación por correo y podrás escribirle en privado desde esta pantalla.</div><Field label="Nombre y apellidos"><input required maxLength={80} value={newName} onChange={(e) => setNewName(e.target.value)}/></Field><Field label="Correo electrónico"><input required type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)}/></Field><Field label="Contraseña temporal (mínimo 6 caracteres)"><input required minLength={6} type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)}/></Field><div className="modal-actions"><button type="button" className="button button-outline" onClick={() => setCreateOpen(false)}>Cancelar</button><button className="button button-primary" disabled={creating}>{creating ? 'Creando…' : 'Crear empleado'}</button></div></form></Modal>}
  </section>;
}

function ActivityPage({ isResponsable, isTotalOwner, user, products, movements, directory, movementFilter, setMovementFilter, onNotify, onError }: {
  isResponsable: boolean; isTotalOwner: boolean; user: User; products: Product[]; movements: Movement[]; directory: Staff[];
  movementFilter: string; setMovementFilter: (value: string) => void; onNotify: (message: string) => void; onError: (error: unknown) => void;
}) {
  const [createOpen, setCreateOpen] = useState(false); const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const low = products.filter((p) => p.stock < p.minStock);
  const shown = movements.filter((movement) => !movementFilter || movement.type === movementFilter || movement.userId === movementFilter);
  const backup = async () => {
    try {
      const [productSnapshot, eventSnapshot, taskSnapshot, movementSnapshot, userSnapshot] = await Promise.all([
        getDocs(collection(db, 'products')),
        getDocs(collection(db, 'events')),
        getDocs(collection(db, 'tasks')),
        getDocs(collection(db, 'movements')),
        getDocs(collection(db, 'staff_directory')),
      ]);
      const serial = (snap: typeof productSnapshot) => snap.docs.map((entry) => ({ id: entry.id, ...entry.data(), createdAt: entry.data().createdAt?.toDate?.()?.toISOString() ?? null, updatedAt: entry.data().updatedAt?.toDate?.()?.toISOString() ?? null }));
      downloadFile('control-bar-backup.json', JSON.stringify({
        exportedAt: new Date().toISOString(), products: serial(productSnapshot), events: serial(eventSnapshot), tasks: serial(taskSnapshot),
        movements: serial(movementSnapshot), staff: serial(userSnapshot),
      }, null, 2));
      onNotify('Copia de seguridad descargada.');
    } catch (error) { onError(error); }
  };
  const exportInventory = () => {
    const rows = [['Nombre', 'Código', 'Categoría', 'Unidad', 'Stock', 'Mínimo', 'Recomendado', 'Ubicación', 'Observaciones'], ...products.map((p) => [p.name, p.barcode, p.category, p.unit, p.stock, p.minStock, p.recommended, p.location, p.notes])];
    downloadFile('inventario-control-bar.csv', rows.map((row) => row.map(csvCell).join(',')).join('\n'), 'text/csv;charset=utf-8');
  };
  const restore = async (file?: File) => {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text()) as { products?: Product[] };
      if (!Array.isArray(data.products)) throw new Error('El archivo no contiene una lista de productos.');
      if (!window.confirm(`Se restaurarán ${data.products.length} productos. Los productos con el mismo identificador se actualizarán. ¿Continuar?`)) return;
      for (const product of data.products) {
        if (!product.id || !product.name || !Number.isFinite(product.stock) || product.stock < 0
          || !Number.isFinite(product.minStock) || product.minStock < 0
          || !Number.isFinite(product.recommended) || product.recommended < 0
          || !units.includes(product.unit as typeof units[number])
          || !locations.includes(product.location as typeof locations[number])) {
          throw new Error('El archivo contiene un producto no válido.');
        }
      }
      for (const { id, ...product } of data.products) {
        const productRef = doc(db, 'products', id);
        const movementRef = doc(collection(db, 'movements'));
        await runTransaction(db, async (transaction) => {
          const current = await transaction.get(productRef);
          const before = current.exists() ? Number(current.data().stock) : 0;
          const quantity = Math.abs(product.stock - before);
          transaction.set(productRef, { ...product, updatedAt: serverTimestamp(), updatedBy: user.uid }, { merge: true });
          if (quantity > 0) transaction.set(movementRef, {
            productId: id, productName: product.name, type: product.stock > before ? 'entrada' : 'ajuste',
            quantity, before, after: product.stock,
            createdAt: serverTimestamp(), userId: user.uid, userEmail: user.email,
          });
        });
      }
      onNotify(`Restaurados ${data.products.length} productos.`);
    } catch (error) { onError(error); }
  };
  const setActive = async (member: Staff) => {
    const active = !member.active;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', member.uid), { active });
      batch.update(doc(db, 'staff_directory', member.uid), { active });
      await batch.commit();
      onNotify(active ? `Cuenta de ${member.email} activada.` : `Cuenta de ${member.email} desactivada.`);
    } catch (error) { onError(error); }
  };
  const createStaff = async (event: FormEvent) => {
    event.preventDefault(); setCreating(true);
    const secondary = initializeApp(firebaseConfig, `staff-create-${Date.now()}`);
    const secondaryAuth = getSecondaryAuth(secondary);
    try {
      const credential = await createSecondaryUser(secondaryAuth, email.trim(), password);
      if (name.trim()) await updateProfile(credential.user, { displayName: name.trim() });
      await sendSecondaryVerification(credential.user);
      const newStaff: Staff = { uid: credential.user.uid, email: credential.user.email!, name: name.trim() || email.split('@')[0], role: 'camarero', active: true };
      await setDoc(doc(db, 'users', newStaff.uid), { ...newStaff, createdAt: serverTimestamp() });
      await setDoc(doc(db, 'staff_directory', newStaff.uid), { ...newStaff, createdAt: serverTimestamp() });
      await signOutSecondary(secondaryAuth); await deleteApp(secondary);
      setCreateOpen(false); setEmail(''); setPassword(''); setName(''); onNotify('Cuenta operativa creada. Debe verificar su correo para acceder.');
    } catch (error) { onError(error); try { await signOutSecondary(secondaryAuth); await deleteApp(secondary); } catch { /* la inicialización de la instancia ya terminó */ } }
    finally { setCreating(false); }
  };
  const counts = [
    { label: 'Productos', value: products.length, icon: Package },
    { label: 'Bajo mínimo', value: low.length, icon: AlertTriangle },
    { label: 'Movimientos', value: movements.length, icon: Activity },
    { label: 'Equipo activo', value: directory.filter((member) => member.active).length, icon: Users },
  ];
  return <section><PageHeading eyebrow={isResponsable ? 'PANEL DE GESTIÓN' : 'TU CUENTA'} title={isResponsable ? 'Panel de control' : 'Mi actividad'} description={isResponsable ? 'Resumen, auditoría y administración del bar.' : 'Consulta los movimientos que has registrado.'} action={isResponsable && <PWAInstallButton/>}/>
    {isResponsable && <>
      <div className="stats-grid">{counts.map(({ label, value, icon: Icon }) => <article className="stat-card" key={label}><span className="stat-icon"><Icon size={19}/></span><span className="stat-value">{value}</span><span className="stat-label">{label}</span></article>)}</div>
      <div className="panel-grid">
        {isTotalOwner && <article className="panel-card"><div className="card-heading"><div><h2>Copias y archivos</h2><p className="muted">Respalda o recupera los datos de trabajo.</p></div><Archive size={21}/></div>
          <div className="button-row"><button className="button button-outline" onClick={() => void backup()}><Download size={17}/>Copia completa JSON</button><button className="button button-outline" onClick={exportInventory}><FileDown size={17}/>Inventario CSV</button></div>
          <label className="button button-outline file-button"><Upload size={17}/>Restaurar productos JSON<input hidden type="file" accept="application/json,.json" onChange={(e) => void restore(e.target.files?.[0])}/></label>
        </article>}
        <article className="panel-card"><div className="card-heading"><div><h2>Gestión de equipo</h2><p className="muted">Los nuevos usuarios entran como camareros.</p></div><Users size={21}/></div>
          {isTotalOwner && <button className="button button-primary" onClick={() => setCreateOpen(true)}><UserPlus size={17}/>Crear cuenta operativa</button>}
          <div className="staff-list">{directory.map((member) => <div className="staff-row" key={member.uid}><span className="avatar">{(member.name || member.email).charAt(0).toUpperCase()}</span><span className="staff-copy"><b>{member.name || member.email}</b><small>{member.email}</small></span>
            <span className="staff-role">{member.email.toLowerCase() === OWNER_EMAIL ? 'Gestor total' : 'Empleado'}</span>
            <span className={`status-dot ${member.active ? 'online' : ''}`}/>{isTotalOwner && member.email.toLowerCase() !== OWNER_EMAIL && <button className={`button button-small ${member.active ? 'button-outline' : 'button-primary'}`} onClick={() => void setActive(member)}>{member.active ? 'Desactivar' : 'Activar'}</button>}</div>)}</div>
        </article>
      </div>
    </>}
    <div className="audit-heading"><div><h2>{isResponsable ? 'Auditoría de movimientos' : 'Movimientos registrados por ti'}</h2><p className="muted">{isResponsable ? 'Historial inmutable de cambios de stock.' : 'Tu actividad de almacén, en tiempo real.'}</p></div><label className="filter-select"><Filter size={16}/><select value={movementFilter} onChange={(e) => setMovementFilter(e.target.value)}><option value="">Todos los movimientos</option><option value="entrada">Entradas</option><option value="salida">Salidas</option><option value="ajuste">Ajustes</option><option value="evento">Eventos</option>{isResponsable && directory.map((member) => <option key={member.uid} value={member.uid}>{member.name || member.email}</option>)}</select></label></div>
    {shown.length ? <div className="table-wrap audit-table"><table><thead><tr><th>Fecha</th><th>Producto</th><th>Tipo</th><th>Cantidad</th><th>Stock</th>{isResponsable && <th>Usuario</th>}</tr></thead><tbody>{shown.map((movement) => <tr key={movement.id}><td>{stamp(movement.createdAt)}</td><td><b>{movement.productName}</b>{movement.eventName && <small>{movement.eventName}</small>}</td><td><span className={`tag ${movement.type === 'entrada' ? 'tag-green' : movement.type === 'salida' ? 'tag-amber' : 'tag-blue'}`}>{movement.type}</span></td><td>{movement.quantity}</td><td>{movement.before} → {movement.after}</td>{isResponsable && <td>{directory.find((member) => member.uid === movement.userId)?.name || movement.userEmail}</td>}</tr>)}</tbody></table></div> : <Empty icon={<Activity/>} title="Sin movimientos todavía" text="Los cambios de stock aparecerán aquí."/>}
    {createOpen && isTotalOwner && <Modal title="Crear cuenta operativa" onClose={() => setCreateOpen(false)}><form className="stack" onSubmit={(event) => void createStaff(event)}>
      <div className="notice notice-info"><Shield size={17}/>Solo se crea una cuenta camarero. El usuario debe verificar el correo para entrar.</div>
      <Field label="Nombre"><input required value={name} onChange={(e) => setName(e.target.value)}/></Field><Field label="Correo electrónico"><input required type="email" value={email} onChange={(e) => setEmail(e.target.value)}/></Field><Field label="Contraseña temporal (mínimo 6 caracteres)"><input required minLength={6} type="password" value={password} onChange={(e) => setPassword(e.target.value)}/></Field>
      <div className="modal-actions"><button type="button" className="button button-outline" onClick={() => setCreateOpen(false)}>Cancelar</button><button className="button button-primary" disabled={creating}>{creating ? 'Creando…' : 'Crear cuenta'}</button></div>
    </form></Modal>}
  </section>;
}

export default App;

