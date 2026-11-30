// Testes de regressão do vestir do Pipo: camadas de roupa, capuz e braços por cima da roupa.
// Sem GPU: as peças são conferidas com raios (Raycaster) contra a geometria montada.
import { beforeAll, describe, expect, it } from 'vitest';
import * as E from './engine';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Pipo = any;
type Look = Partial<Record<string, string>>;
const { THREE, K, ITEMS } = E as any;

beforeAll(() => {
  // jsdom não desenha em canvas: um contexto 2D que aceita tudo e não faz nada basta para montar o modelo
  const ctx = (canvas: HTMLCanvasElement): any => {
    const fn: any = () => proxy;
    const proxy: any = new Proxy(
      {},
      {
        get: (_t, k) =>
          k === 'canvas'
            ? canvas
            : k === 'createImageData'
              ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) })
              : fn,
        set: () => true,
      },
    );
    return proxy;
  };
  (HTMLCanvasElement.prototype as any).getContext = function () {
    return ctx(this);
  };
});

function make(look: Look, pose = 'neutral'): Pipo {
  const p = new (E as any).Pipo({ faceSize: 32 });
  p.setLook(Object.fromEntries(Object.entries(look).filter(([, id]) => id).map(([s, id]) => [s, { id }])));
  p.setPose(pose);
  p.snap();
  p.root.updateMatrixWorld(true);
  return p;
}

const visible = (o: any) => {
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
};
/** Primeiro objeto visível atingido por um raio, e de que peça ele é. */
function firstHit(p: Pipo, from: any, to: any) {
  const dir = to.clone().sub(from).normalize();
  const hits = new THREE.Raycaster(from, dir).intersectObject(p.root, true);
  for (const h of hits) {
    if (!visible(h.object)) continue;
    let item: string | null = null;
    for (let o = h.object; o && !item; o = o.parent) item = o.userData?.item ?? null;
    return { obj: h.object, item };
  }
  return null;
}
/** Ponto do corpo (coordenadas da moeda) no mundo. */
const bodyPt = (p: Pipo, x: number, y: number, z = 0) => new THREE.Vector3(x, y, z).applyMatrix4(p.body.matrixWorld);
/** Câmera em volta de um ponto: azimute (0 = de frente, PI = de costas) e elevação. */
const eye = (target: any, az: number, el = 0.15, d = 6) =>
  target.clone().add(new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d));

const isArm = (p: Pipo, o: any) => {
  for (let q = o; q; q = q.parent) for (const A of Object.values(p.arms) as any[]) if (q === A.upper || q === A.fore || q === A.hand) return true;
  return false;
};

const TOPS = Object.values(ITEMS)
  .filter((i: any) => i.slot === 'top')
  .map((i: any) => i.id as string);
const OUTERS = Object.values(ITEMS)
  .filter((i: any) => i.slot === 'outer' && i.shell !== false && !(i.hides || []).includes('top'))
  .map((i: any) => i.id as string);

describe('camadas de roupa', () => {
  it('a peça de baixo nunca aparece por cima do casaco (frente, lados e mangas)', () => {
    const C = { R: 0.985, neck0: -0.56, ys: 0.0858, xs: 0.981 };
    const neckOuter = (x: number) => C.neck0 + (C.ys - C.neck0) * Math.min(1, Math.abs(x) / C.xs) ** 2;
    const fails: string[] = [];
    for (const outer of OUTERS) {
      const gap = ITEMS[outer].gap || 0;
      for (const top of TOPS) {
        for (const pose of ['neutral', 'armsCrossed']) {
          const p = make({ top, outer }, pose);
          // casaco sem manga (colete): a manga da peça de baixo aparece, e é para aparecer
          const sleeved = !!p.mounted.outer.sleeve;
          // pontos cobertos pelo casaco, vistos de vários ângulos
          for (let x = -0.84; x <= 0.841; x += 0.28)
            for (let y = -0.92; y <= -0.2; y += 0.18) {
              if (y > neckOuter(x) - 0.06 || Math.hypot(x, y) > C.R - 0.03 || Math.abs(x) < gap + 0.05) continue;
              const t = bodyPt(p, x, y, 0.1);
              for (const az of [0, 0.6, -0.6]) {
                const h = firstHit(p, eye(t, az), t);
                if (h && h.item === top && (sleeved || !isArm(p, h.obj))) fails.push(`${top} sob ${outer} (${pose}) em ${x.toFixed(2)},${y.toFixed(2)} az ${az}`);
              }
            }
          // mangas: o meio de cada braço, de frente e de lado
          if (sleeved) for (const A of Object.values(p.arms) as any[]) {
            const mid = A.S.clone().lerp(A.W, 0.6);
            for (const az of [0, A.s * 1.2]) {
              const h = firstHit(p, eye(mid, az), mid);
              if (h && h.item === top) fails.push(`manga de ${top} sob ${outer} (${pose})`);
            }
          }
        }
      }
    }
    expect(fails.slice(0, 10)).toEqual([]);
  }, 30000);

  it('casaco aberto na frente tem as costas fechadas', () => {
    for (const outer of ['jeans', 'jaleco', 'blazer']) {
      const p = make({ top: 'camiseta', outer });
      for (const y of [-0.9, -0.75, -0.6]) {
        const t = bodyPt(p, 0, y, -0.1), h = firstHit(p, eye(t, Math.PI), t);
        expect(h?.item, `${outer} em y=${y}`).toBe(outer);
      }
    }
  });
});

describe('capuz', () => {
  it('não deixa buraco nas costas nem fica solto em cima da cabeça', () => {
    for (const look of [{ top: 'hoodie' }, { top: 'hoodie', outer: 'puffer' }, { top: 'hoodie', outer: 'jeans' }] as Look[]) {
      const p = make(look);
      for (const x of [-0.5, 0, 0.5]) {
        // de baixo para cima pelas costas: roupa, depois só a moeda (nada do moletom solto lá em cima)
        const seq: string[] = [];
        for (let y = -0.9; y <= 0.95; y += 0.05) {
          const t = bodyPt(p, x, y, -0.1), h = firstHit(p, eye(t, Math.PI, 0), t);
          const kind = h?.item === 'hoodie' || (look['outer'] && h?.item === look['outer']) ? 'roupa' : 'moeda';
          if (seq[seq.length - 1] !== kind) seq.push(kind);
        }
        expect(seq, JSON.stringify(look) + ' x=' + x).toEqual(['roupa', 'moeda']);
      }
    }
  });

  it('o capuz deitado fica preso à roupa, sem vão entre os dois', () => {
    const p = make({ top: 'hoodie' });
    const hood = p.mounted.top.objs[0].children.find((o: any) => o.userData.hood);
    expect(hood).toBeTruthy();
    const box = new THREE.Box3().setFromObject(hood);
    const inv = p.body.matrixWorld.clone().invert();
    box.applyMatrix4(inv);
    // nas costas, abaixo da gola, e encostado nas costas do moletom (z = -0.225)
    expect(box.max.y).toBeLessThan(0.3);
    expect(box.min.z).toBeGreaterThan(-0.45);
  });
});

describe('braços com roupa', () => {
  const ARM_POSES = ['touched', 'armsCrossed', 'worried', 'needy', 'thinking', 'handsOnHips'];
  it('a manga passa por cima da roupa, não por dentro dela', () => {
    const fails: string[] = [];
    for (const look of [{ top: 'moletom' }, { top: 'camiseta', outer: 'puffer' }, { top: 'hoodie', outer: 'varsity' }, { top: 'moletom', scarf: 'cachecol' }] as Look[]) {
      for (const pose of ARM_POSES) {
        const p = make(look, pose);
        for (const A of Object.values(p.arms) as any[])
          for (const u of [0.45, 0.65, 0.85]) {
            const pt = A.S.clone().lerp(A.W, u), h = firstHit(p, eye(pt, 0, 0.1), pt);
            if (!h || !isArm(p, h.obj)) fails.push(`${JSON.stringify(look)} ${pose} braço ${A.side} em ${u} atrás de ${h?.item}`);
          }
      }
    }
    expect(fails).toEqual([]);
  }, 30000);

  it('sem roupa, os braços ficam exatamente onde a pose manda', () => {
    for (const pose of ARM_POSES) {
      const p = make({}, pose);
      expect(p.shell).toBeNull();
      for (const A of Object.values(p.arms) as any[]) expect(A.offS.length() + A.offT.length()).toBe(0);
    }
  });

  it('o ajuste não dá tranco nas animações', () => {
    const jerk = (look: Look, pose: string, action?: string) => {
      const p = make(look, pose);
      if (action) p.play(action);
      let a: any = null, b: any = null, worst = 0;
      for (let i = 0; i < 200; i++) {
        p.update(1 / 60);
        const w = [p.arms.R.W.clone(), p.arms.L.W.clone()];
        if (a && b) for (let k = 0; k < 2; k++) worst = Math.max(worst, w[k].clone().sub(a[k]).sub(a[k].clone().sub(b[k])).length());
        b = a;
        a = w;
      }
      return worst;
    };
    const looks: Look[] = [{ top: 'moletom' }, { top: 'hoodie', outer: 'puffer', scarf: 'cachecol' }, { top: 'camiseta', outer: 'jeans' }];
    const fails: string[] = [];
    for (const [pose, action] of [['dancing'], ['neutral', 'wave'], ['neutral', 'giggle'], ['neutral', 'yawn'], ['neutral', 'stretch'], ['neutral', 'celebrate'], ['neutral', 'checkWatch']]) {
      const base = jerk({}, pose, action);
      for (const look of looks) {
        const j = jerk(look, pose, action);
        if (j > base + 0.05) fails.push(`${pose}/${action} ${JSON.stringify(look)}: ${j.toFixed(3)} (sem roupa ${base.toFixed(3)})`);
      }
    }
    expect(fails).toEqual([]);
  }, 30000);
});

describe('pulso com manga comprida', () => {
  it('relógio e pulseira descem para depois do punho da manga', () => {
    const p = make({ top: 'moletom', watch: 'smartwatch', bracelet: 'contas' });
    for (const s of ['watch', 'bracelet']) for (const o of p.mounted[s].objs) expect(o.position.y).toBeLessThan(0);
    const q = make({ top: 'camiseta', watch: 'smartwatch' });
    for (const o of q.mounted.watch.objs) expect(o.position.y).toBe(0);
    // o punho da manga fica antes do relógio (mais perto do ombro)
    const cuffY = -K.fore + 0.075, watchY = -K.fore + 0.085 - 0.05;
    expect(watchY).toBeLessThan(cuffY - 0.02);
  });
});
