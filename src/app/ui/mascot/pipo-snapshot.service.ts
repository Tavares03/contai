import { Injectable } from '@angular/core';
import type { MascotLook } from '../../core/models';
import { engineLook, type CoinMetal, type MascotEmotion } from './pipo';
import { loadPipo, type PipoEngine } from './pipo3d/loader';

export interface SnapshotOptions {
  look: MascotLook;
  emotion: MascotEmotion;
  metal: CoinMetal;
  crop?: 'full' | 'head';
  /** Lado do quadrado em px (já considerando a densidade da tela). */
  size?: number;
  /** Fundo em quadrado arredondado (logo e ícone da aba). */
  background?: string;
  pose?: string;
}

interface Ctx {
  E: PipoEngine;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  renderer: any;
  scene: any;
  cam: any;
  pipo: any;
  blob: any;
  floor: any;
}

/**
 * Fotos do Pipo para lugares pequenos e estáticos (logo, ícone da aba, listas).
 * Um único renderizador escondido desenha tudo, em fila, com cache.
 */
@Injectable({ providedIn: 'root' })
export class PipoSnapshotService {
  private ctx: Promise<Ctx> | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private cache = new Map<string, Promise<string>>();

  render(o: SnapshotOptions): Promise<string> {
    const key = JSON.stringify(o);
    const hit = this.cache.get(key);
    if (hit) return hit;
    const job = this.queue.then(() => this.draw(o));
    this.queue = job.catch(() => undefined);
    if (this.cache.size > 120) this.cache.clear();
    this.cache.set(key, job);
    return job;
  }

  private init(): Promise<Ctx> {
    return (this.ctx ??= loadPipo().then((E) => {
      const renderer = new E.THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
      renderer.setPixelRatio(1);
      const { scene, blob, floor } = E.buildScene(renderer, { shadows: true });
      const cam = new E.THREE.PerspectiveCamera(30, 1, 0.1, 100);
      const pipo = new E.Pipo({ faceSize: 512 });
      pipo.reduced = true;
      scene.add(pipo.root);
      return { E, renderer, scene, cam, pipo, blob, floor };
    }));
  }

  private async draw(o: SnapshotOptions): Promise<string> {
    const c = await this.init();
    const size = Math.round(o.size ?? 256);
    c.renderer.setSize(size, size, false);
    c.pipo.setLook(engineLook(o.look));
    c.pipo.setMetal(c.E.metalSpec(o.metal.id, o.metal.custom));
    c.pipo.setEmotion(o.emotion);
    c.pipo.setPose(o.pose ?? c.E.EMOTIONS[o.emotion]?.pose ?? 'neutral');
    c.pipo.setCrop(o.crop ?? 'full');
    c.pipo.snap();
    c.blob.visible = c.floor.visible = o.crop !== 'head';
    c.E.frameCamera(c.cam, o.crop ?? 'full', o.crop === 'head' ? 0.18 : 0.36);
    c.renderer.render(c.scene, c.cam);
    const src: HTMLCanvasElement = c.renderer.domElement;
    if (!o.background) return src.toDataURL('image/png');
    const out = document.createElement('canvas');
    out.width = out.height = size;
    const x = out.getContext('2d')!;
    const r = size * 0.24;
    x.fillStyle = o.background;
    x.beginPath();
    x.roundRect(0, 0, size, size, r);
    x.fill();
    x.drawImage(src, 0, 0, size, size);
    return out.toDataURL('image/png');
  }
}
