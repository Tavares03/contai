import type { FirebaseOptions } from 'firebase/app';

/**
 * Configuração do projeto Firebase do Contaí
 * (Console do Firebase → Configurações do projeto → Seus apps → App da Web).
 *
 * Com `null` o app funciona em "modo local": os dados ficam só no aparelho.
 *
 * Esses valores NÃO são segredo — eles vão para o navegador de qualquer jeito.
 * Quem protege os dados são as regras do Firestore (firestore.rules) e o login.
 */
export const firebaseConfig: FirebaseOptions | null = {
  apiKey: 'AIzaSyBSYf-MMIwi0mPfqe0EguwOBVWtfCIrw38',
  authDomain: 'contai-d9ff9.firebaseapp.com',
  projectId: 'contai-d9ff9',
  storageBucket: 'contai-d9ff9.firebasestorage.app',
  messagingSenderId: '1068266204932',
  appId: '1:1068266204932:web:8161bbd4e671dc5ab16a51',
};
