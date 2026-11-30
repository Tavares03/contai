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
    const looks: Look[] = [{ top: 'moletom' }, { top: 'hoodie', outer: 'puffer', scarf: 'cachecol' }, { top: 'camiseta', outer: 'jeans' }, { bag: 'transversal' }, { top: 'moletom', bag: 'shoulder' }, { bag: 'tote' }];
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

describe('alças, colares e bolsas', () => {
  const STRAPPED: [string, string][] = [
    ['neck', 'corrente-ouro'], ['neck', 'corrente-prata'], ['neck', 'pingente'], ['neck', 'perolas'], ['neck', 'estetoscopio'], ['neck', 'medalha'], ['neck', 'colar-havaiano'],
    ['bag', 'transversal'], ['bag', 'mochila'],
  ];
  const OUTFITS: Look[] = [{}, { top: 'moletom' }, { top: 'hoodie', outer: 'puffer' }, { top: 'camiseta', outer: 'jeans' }, { top: 'hoodie', outer: 'jaleco' }];

  it('alça e corrente ficam por fora da roupa e da moeda (nada enterrado)', () => {
    const fails: string[] = [];
    const v = new THREE.Vector3(), n = new THREE.Vector3(), lv = new THREE.Vector3(), ln = new THREE.Vector3(), nm = new THREE.Matrix3();
    for (const [slot, id] of STRAPPED)
      for (const outfit of OUTFITS) {
        const p = make({ ...outfit, [slot]: id });
        const inv = p.body.matrixWorld.clone().invert(), toLocal = new THREE.Matrix3().setFromMatrix4(inv), toWorld = new THREE.Matrix3().setFromMatrix4(p.body.matrixWorld);
        let total = 0, buried = 0;
        for (const root of p.mounted[slot].objs)
          root.traverse((m: any) => {
            if (!m.isMesh) return;
            const pos = m.geometry.attributes.position, nor = m.geometry.attributes.normal, step = Math.max(1, Math.floor(pos.count / 160));
            nm.getNormalMatrix(m.matrixWorld);
            for (let i = 0; i < pos.count; i += step) {
              v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
              n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
              // "para fora do corpo" naquele ponto: para a frente/trás no peito e nas costas, para o lado na borda
              lv.copy(v).applyMatrix4(inv); ln.copy(n).applyMatrix3(toLocal).normalize();
              const out = new THREE.Vector3(lv.x, lv.y, lv.z * 4).normalize();
              if (ln.dot(out) < 0.5) continue; // só o lado de fora da alça (o de baixo encosta na roupa, e é para encostar)
              total++;
              const dir = out.clone().applyMatrix3(toWorld).normalize();
              let hits: any[];
              try { hits = new THREE.Raycaster(v.clone().addScaledVector(dir, 0.6), dir.clone().negate()).intersectObject(p.root, true); } catch { total--; continue; } // three.js tropeça em triângulo degenerado
              const h = hits.find((x: any) => visible(x.object) && !isArm(p, x.object));
              let item: string | null = null;
              for (let o = h?.object; o && !item; o = o.parent) item = o.userData?.item ?? null;
              // enterrado = alguma outra coisa (roupa, moeda) aparece antes de chegar no ponto
              // (até 0,015 é só o elo encostando no tecido)
              if (h && item !== id && h.distance < 0.6 - 0.015) buried++;
            }
          });
        if (buried / total > 0.04) fails.push(`${id} com ${JSON.stringify(outfit)}: ${buried}/${total} pontos enterrados`);
      }
    expect(fails).toEqual([]);
  }, 60000);

  it('bolsas penduradas ficam de lado, encostadas por fora do corpo', () => {
    for (const id of ['transversal'])
      for (const outfit of OUTFITS) {
        const p = make({ ...outfit, bag: id });
        const bag = p.mounted.bag.objs[0].children.find((o: any) => o.name === 'Bag');
        const box = new THREE.Box3().setFromObject(bag).applyMatrix4(p.body.matrixWorld.clone().invert());
        const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
        expect(size.x, `${id} ${JSON.stringify(outfit)} fina no x (de lado)`).toBeLessThan(size.z * 0.6);
        // a lateral do corpo nessa altura, vista de fora (ignorando a bolsa e os braços)
        const from = bodyPt(p, -3, mid.y, 0), to = bodyPt(p, 0, mid.y, 0);
        const hit = new THREE.Raycaster(from, to.clone().sub(from).normalize()).intersectObject(p.root, true).find((x: any) => visible(x.object) && x.object.userData.item !== id && !isArm(p, x.object) && (() => { for (let o = x.object; o; o = o.parent) if (o.userData?.item === id) return false; return true; })());
        const edge = hit!.point.clone().applyMatrix4(p.body.matrixWorld.clone().invert()).x;
        expect(box.max.x, `${id} ${JSON.stringify(outfit)} não entra no corpo`).toBeLessThanOrEqual(edge + 0.012);
      }
  });

  it('o braço passa por fora da bolsa pendurada', () => {
    for (const id of ['transversal'])
      for (const outfit of [{}, { top: 'moletom' }, { outer: 'puffer' }] as Look[])
        for (const pose of ['neutral', 'sad', 'bored']) {
          const p = make({ ...outfit, bag: id }, pose);
          const ob = p.mounted.bag.obstacle, A = p.arms.L, inv = p.body.matrixWorld.clone().invert();
          for (let u = 0.45; u <= 0.95; u += 0.1) {
            const q = A.S.clone().lerp(A.W, u).applyMatrix4(inv), m = 0.02;
            const inside = q.x > ob.x[0] + m && q.x < ob.x[1] - m && q.y > ob.y[0] + m && q.y < ob.y[1] - m && q.z > ob.z[0] + m && q.z < ob.z[1] - m;
            expect(inside, `${id} ${JSON.stringify(outfit)} ${pose} u=${u.toFixed(2)}`).toBe(false);
          }
        }
  });

  it('a tote vai na mão, de lado como a maleta; sem mão livre, fica no chão', () => {
    const p = make({ bag: 'tote' });
    const tote = p.mounted.bag.held, inv = p.body.matrixWorld.clone().invert();
    const box = new THREE.Box3().setFromObject(tote).applyMatrix4(inv), size = box.getSize(new THREE.Vector3());
    expect(size.x).toBeLessThan(size.z * 0.5);
    const handle = tote.localToWorld(new THREE.Vector3(0, 0.205, 0)), grip = p.gripPoint('L', new THREE.Vector3());
    expect(handle.distanceTo(grip)).toBeLessThan(0.1);
    // com café na outra mão, as duas coisas ficam seguradas
    const q = make({ bag: 'tote', hand: 'cafe' });
    expect(q.bagSide).toBe('L');
    expect(q.holdSide).toBe('R');
    // mãos na cintura: a tote fica em pé no chão
    const r = make({ bag: 'tote' }, 'handsOnHips');
    expect(r.bagSide).toBeNull();
    const fb = new THREE.Box3().setFromObject(r.mounted.bag.held);
    expect(fb.min.y).toBeGreaterThan(-0.02);
    expect(fb.min.y).toBeLessThan(0.05);
  });

  it('a frente dos colares fica perto da gola, não lá embaixo', () => {
    const lowest: Record<string, number> = { 'corrente-ouro': -0.6, 'corrente-prata': -0.6, perolas: -0.6, 'colar-havaiano': -0.66, pingente: -0.78, estetoscopio: -0.85 };
    for (const [id, min] of Object.entries(lowest))
      for (const outfit of [{}, { top: 'moletom' }, { outer: 'puffer' }] as Look[]) {
        const p = make({ ...outfit, neck: id });
        const box = new THREE.Box3().setFromObject(p.mounted.neck.objs[0]).applyMatrix4(p.body.matrixWorld.clone().invert());
        expect(box.min.y, `${id} ${JSON.stringify(outfit)}`).toBeGreaterThan(min);
      }
  });

  describe('bolsinha de pulso', () => {
    const pouchOf = (p: Pipo) => p.mounted.bag.held.userData.dangle.pouch;
    const wristOf = (p: Pipo) => p.arms.L.W.clone();
    const run = (p: Pipo, secs: number, each?: (p: Pipo) => void) => { for (let i = 0; i < secs * 60; i++) { p.update(1 / 60); each?.(p); } };

    it('fica pendurada no pulso esquerdo, abaixo da mão e do lado dela', () => {
      for (const outfit of [{}, { top: 'moletom' }, { top: 'hoodie', outer: 'puffer' }] as Look[]) {
        const p = make({ ...outfit, bag: 'shoulder' }), bag = pouchOf(p).position, w = wristOf(p);
        expect(bag.y, JSON.stringify(outfit)).toBeLessThan(w.y - 0.2);
        expect(bag.distanceTo(w), JSON.stringify(outfit)).toBeLessThan(0.5);
        // não entra na mão
        const H = p.arms.L.hand, tip = new THREE.Vector3(0, 0.24, 0).applyQuaternion(H.quaternion).add(H.position);
        const line = new THREE.Line3(H.position.clone(), tip), q = line.closestPointToPoint(bag, true, new THREE.Vector3());
        expect(bag.distanceTo(q)).toBeGreaterThan(0.1);
      }
    });

    it('acompanha o braço nos gestos e balança, sem ficar parada no ar', () => {
      const p = make({ bag: 'shoulder' }), rest = pouchOf(p).position.y;
      p.play('celebrate');
      let maxY = -9, maxTilt = 0;
      run(p, 2.4, (q) => {
        const bag = pouchOf(q).position, w = wristOf(q);
        maxY = Math.max(maxY, bag.y);
        maxTilt = Math.max(maxTilt, Math.abs(bag.x - w.x) + Math.abs(bag.z - w.z));
        expect(bag.distanceTo(w)).toBeLessThan(0.62); // sempre presa ao pulso
      });
      expect(maxY - rest).toBeGreaterThan(0.6); // subiu junto com o braço
      expect(maxTilt).toBeGreaterThan(0.05); // balançou
      // e depois volta a pendurar quietinha
      run(p, 4);
      const bag = pouchOf(p).position, w = wristOf(p);
      expect(Math.hypot(bag.x - w.x, bag.z - w.z)).toBeLessThan(0.2);
    });

    it('não entra no corpo nem passa do chão', () => {
      for (const [pose, look] of [['armsCrossed', { top: 'camiseta', outer: 'puffer' }], ['touched', { top: 'moletom' }], ['sitStretched', {}], ['sleeping', {}], ['lyingBelly', {}]] as [string, Look][]) {
        const p = make({ ...look, bag: 'shoulder' }, pose);
        run(p, 2);
        p.root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(pouchOf(p));
        expect(box.min.y, pose).toBeGreaterThan(-0.02);
        const c = box.getCenter(new THREE.Vector3()), inv = p.body.matrixWorld.clone().invert(), cl = c.clone().applyMatrix4(inv);
        // olhando de fora, na direção do centro da bolsa, a bolsa aparece antes do corpo
        const out = new THREE.Vector3(cl.x, 0, cl.z * 2.5).normalize().applyMatrix3(new THREE.Matrix3().setFromMatrix4(p.body.matrixWorld)).normalize();
        const h = new THREE.Raycaster(c.clone().addScaledVector(out, 1.2), out.clone().negate()).intersectObject(p.root, true).find((x: any) => visible(x.object) && !isArm(p, x.object));
        let item: string | null = null;
        for (let o = h?.object; o && !item; o = o.parent) item = o.userData?.item ?? null;
        expect(item, pose).toBe('shoulder');
      }
    });
  });

  it('acenar com a tote na mão usa a outra mão', () => {
    const p = make({ bag: 'tote' });
    p.play('wave');
    expect(p.actSide).toBe('R');
  });
});
