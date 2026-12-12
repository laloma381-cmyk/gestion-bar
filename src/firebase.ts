import { initializeApp, getApps } from 'firebase/app';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { initializeAuth, browserLocalPersistence } from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

// Evita la persistencia IndexedDB de Firebase Auth, que puede producir DB_TIMEOUT\n// en navegadores móviles/PWA cuando el almacenamiento queda bloqueado.\nexport const auth = initializeAuth(app, { persistence: browserLocalPersistence });
export const db = initializeFirestore(
  app,
  {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  },
  firebaseConfig.firestoreDatabaseId,
);
export { app, firebaseConfig };
