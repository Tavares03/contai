import type { FirebaseOptions } from 'firebase/app';

/**
 * Cole aqui a configuração do seu projeto Firebase
 * (Console do Firebase → Configurações do projeto → Seus apps → App da Web).
 *
 * Enquanto estiver `null`, o app funciona em "modo local":
 * os dados ficam só neste aparelho.
 *
 * Esses valores NÃO são segredo — quem protege seus dados são as regras
 * do Firestore (arquivo firestore.rules) e o login.
 */
export const firebaseConfig: FirebaseOptions | null = null;
