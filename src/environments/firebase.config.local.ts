import type { FirebaseOptions } from 'firebase/app';

/**
 * Modo local para desenvolver e testar sem login (npm run start:local).
 * Os dados ficam só no navegador, em outro endereço (porta 4301), sem tocar na sua conta.
 */
export const firebaseConfig: FirebaseOptions | null = null;
