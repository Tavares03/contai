/** Carrega o motor 3D do Pipo sob demanda (fica fora do pacote inicial do app). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type PipoEngine = any;

let engine: Promise<PipoEngine> | null = null;

export function loadPipo(): Promise<PipoEngine> {
  return (engine ??= import('./engine'));
}
