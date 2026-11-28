/**
 * Tudo que depende do Firebase fica aqui. Este módulo só é carregado
 * (import dinâmico) quando o Firebase está configurado.
 */
import { initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  type Auth,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import type { CollectionName, Store, StoreEntry } from './store';

export interface AppUser {
  uid: string;
  name: string | null;
  email: string | null;
  photoURL: string | null;
}

let app: FirebaseApp | null = null;
let auth: Auth;
let db: Firestore;

export function init(config: FirebaseOptions) {
  if (app) return;
  app = initializeApp(config);
  auth = getAuth(app);
  auth.languageCode = 'pt-BR';
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    ignoreUndefinedProperties: true,
  });
}

export function onUser(cb: (u: AppUser | null) => void): () => void {
  return onAuthStateChanged(auth, (u) =>
    cb(u ? { uid: u.uid, name: u.displayName, email: u.email, photoURL: u.photoURL } : null),
  );
}

export async function signInGoogle() {
  await signInWithPopup(auth, new GoogleAuthProvider());
}
export async function signInEmail(email: string, password: string) {
  await signInWithEmailAndPassword(auth, email, password);
}
export async function signUpEmail(email: string, password: string) {
  await createUserWithEmailAndPassword(auth, email, password);
}
export async function resetPassword(email: string) {
  await sendPasswordResetEmail(auth, email);
}
export async function signOut() {
  await fbSignOut(auth);
}

const AUTH_ERRORS: Record<string, string> = {
  'auth/invalid-email': 'Esse e-mail não parece válido.',
  'auth/missing-password': 'Digite a senha.',
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'Não existe conta com esse e-mail.',
  'auth/email-already-in-use': 'Já existe uma conta com esse e-mail. Use "Entrar".',
  'auth/weak-password': 'A senha precisa ter pelo menos 6 caracteres.',
  'auth/too-many-requests': 'Muitas tentativas. Espere um pouco e tente de novo.',
  'auth/network-request-failed': 'Sem conexão com a internet.',
  'auth/popup-closed-by-user': 'A janela do Google foi fechada antes de terminar.',
  'auth/cancelled-popup-request': 'A janela do Google foi fechada antes de terminar.',
  'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Permita pop-ups ou entre com e-mail.',
  'auth/unauthorized-domain':
    'Este endereço não está autorizado no Firebase. Adicione-o em Authentication → Configurações → Domínios autorizados.',
  'auth/operation-not-allowed': 'Esse jeito de entrar não está ativado no Firebase (Authentication → Método de login).',
};

export function authErrorMessage(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  return AUTH_ERRORS[code] ?? 'Não foi possível entrar. Tente de novo.';
}

class FirestoreStore implements Store {
  readonly kind = 'cloud' as const;
  constructor(private uid: string) {}

  private col(c: CollectionName) {
    return collection(db, 'users', this.uid, c);
  }

  watch<T extends { id: string }>(
    c: CollectionName,
    cb: (items: T[], fromServer: boolean) => void,
    onError?: (err: unknown) => void,
  ): () => void {
    return onSnapshot(
      this.col(c),
      { includeMetadataChanges: true },
      (snap) => cb(snap.docs.map((d) => ({ ...(d.data() as T), id: d.id })), !snap.metadata.fromCache),
      (err) => {
        console.error('Firestore', c, err);
        onError?.(err);
      },
    );
  }

  put<T extends { id: string }>(c: CollectionName, item: T): Promise<void> {
    return setDoc(doc(this.col(c), item.id), item);
  }

  remove(c: CollectionName, id: string): Promise<void> {
    return deleteDoc(doc(this.col(c), id));
  }

  async putMany(entries: StoreEntry[]): Promise<void> {
    for (let i = 0; i < entries.length; i += 450) {
      const batch = writeBatch(db);
      for (const { c, item } of entries.slice(i, i + 450)) batch.set(doc(this.col(c), item.id), item);
      await batch.commit();
    }
  }
}

export function createStore(uid: string): Store {
  return new FirestoreStore(uid);
}
