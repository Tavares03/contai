import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  NgZone,
  OnDestroy,
  output,
  signal,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import type { MascotMood } from '../../core/finance/mood';
import { DEFAULT_LOOK, type MascotLook } from '../../core/models';
import {
  emotionForMood,
  engineLook,
  type CoinMetal,
  type CoinSide,
  type MascotAction,
  type MascotEmotion,
} from './pipo';
import { PipoSnapshotService } from './pipo-snapshot.service';
import { loadPipo, type PipoEngine } from './pipo3d/loader';

export type { CoinSide };

interface LiveState {
  look: MascotLook;
  emotion: MascotEmotion;
  pose: string | null;
  metal: CoinMetal;
}

/** Palco 3D vivo: um renderizador por mascote animado na tela. */
class LiveStage {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private renderer: any;
  private scene: any;
  private cam: any;
  private controls: any;
  private pipo: any;
  private fx: any;
  private clock: any;
  private raf = 0;
  private visible = true;
  private idle = 0;
  private resize: ResizeObserver;
  private io: IntersectionObserver;
  private onVis = () => this.kick();
  private down: { x: number; y: number; t: number } | null = null;

  constructor(
    private E: PipoEngine,
    private host: HTMLElement,
    opts: { interactive: boolean; crop: 'full' | 'head'; onTap: () => void },
    private zone: NgZone,
  ) {
    const T = E.THREE;
    this.renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const { scene, blob, floor } = E.buildScene(this.renderer, { shadows: true });
    this.scene = scene;
    blob.visible = floor.visible = opts.crop !== 'head';
    this.cam = new T.PerspectiveCamera(30, 1, 0.1, 100);
    const target = E.frameCamera(this.cam, opts.crop, opts.crop === 'head' ? 0.18 : 0.36);
    if (opts.interactive) {
      this.controls = new E.OrbitControls(this.cam, this.renderer.domElement);
      this.controls.target.copy(target);
      Object.assign(this.controls, {
        enableDamping: true,
        enablePan: false,
        minDistance: 3.5,
        maxDistance: 11,
        maxPolarAngle: Math.PI * 0.56,
      });
      host.classList.add('grab');
    }
    this.pipo = new E.Pipo();
    this.pipo.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.pipo.setCrop(opts.crop);
    scene.add(this.pipo.root);
    this.fx = new E.Effects(scene);
    this.clock = new T.Clock();
    host.appendChild(this.renderer.domElement);

    const cv: HTMLCanvasElement = this.renderer.domElement;
    cv.addEventListener(
      'pointerdown',
      (e) => (this.down = { x: e.clientX, y: e.clientY, t: performance.now() }),
    );
    cv.addEventListener('pointerup', (e) => {
      const d = this.down;
      this.down = null;
      if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || performance.now() - d.t > 450)
        return;
      if (!opts.interactive) return; // sem órbita, quem envolve o mascote decide o que o toque faz
      const r = cv.getBoundingClientRect();
      const ndc = new T.Vector2(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        -((e.clientY - r.top) / r.height) * 2 + 1,
      );
      const ray = new T.Raycaster();
      ray.setFromCamera(ndc, this.cam);
      if (ray.intersectObject(this.pipo.root, true).length) opts.onTap();
    });

    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(host);
    this.io = new IntersectionObserver((ents) => {
      this.visible = ents.some((x) => x.isIntersecting);
      this.kick();
    });
    this.io.observe(host);
    document.addEventListener('visibilitychange', this.onVis);
    this.fit();
    this.kick();
  }

  private fit() {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || w;
    this.renderer.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }

  private kick() {
    if (this.raf || !this.visible || document.hidden) return;
    this.clock.getDelta();
    this.zone.runOutsideAngular(() => (this.raf = requestAnimationFrame(this.frame)));
  }

  private frame = () => {
    this.raf = 0;
    if (!this.visible || document.hidden) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.pipo.update(dt);
    this.idle += dt;
    if (
      !this.pipo.reduced &&
      !this.pipo.action &&
      this.idle > 11 &&
      this.pipo.poseId === 'neutral'
    ) {
      this.idle = 0;
      this.pipo.play(this.E.pick(['look', 'hop', 'stretch', 'wave', 'nod']));
    }
    this.fx.update(dt, this.pipo.root, this.pipo.reduced);
    this.controls?.update();
    this.renderer.render(this.scene, this.cam);
    this.raf = requestAnimationFrame(this.frame);
  };

  apply(s: LiveState) {
    this.pipo.setLook(engineLook(s.look));
    this.pipo.setMetal(this.E.metalSpec(s.metal.id, s.metal.custom));
    const em = this.E.EMOTIONS[s.emotion] ?? this.E.EMOTIONS.neutro;
    this.pipo.setEmotion(s.emotion);
    this.pipo.setPose(s.pose ?? em.pose ?? 'neutral');
    this.fx.set(em.fx ?? 'nenhum');
  }

  play(a: MascotAction): number {
    const A = this.E.ACTIONS[a];
    if (!A) return 0;
    this.idle = 0;
    this.pipo.play(a);
    if (A.fx) this.fx.burst(A.fx, A.dur);
    return A.dur;
  }

  get reduced(): boolean {
    return this.pipo.reduced;
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.visible = false;
    this.resize.disconnect();
    this.io.disconnect();
    document.removeEventListener('visibilitychange', this.onVis);
    this.controls?.dispose();
    this.pipo.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}

/**
 * O Pipo, a moeda mascote em 3D. O tamanho vem do CSS de quem usa (largura do host).
 * Parado (`still`), vira uma foto leve; animado, ganha um palco 3D próprio.
 * `flip()` joga a moeda para cima; quando ela cai, sai o evento `flipped` com cara ou coroa.
 */
@Component({
  selector: 'app-mascot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    @if (still()) {
      @if (src(); as s) {
        <img class="pipo-img" [src]="s" alt="" draggable="false" />
      } @else {
        <span class="pipo-ph" [style.background]="background() ?? null"></span>
      }
    } @else {
      <span class="pipo-live" #live></span>
    }
  `,
  styles: `
    app-mascot {
      display: inline-block;
      line-height: 0;
    }
    .pipo-img,
    .pipo-ph,
    .pipo-live {
      display: block;
      width: 100%;
      aspect-ratio: 1 / 1;
      position: relative;
    }
    .pipo-ph {
      border-radius: 24%;
    }
    .pipo-live canvas {
      position: absolute;
      inset: 0;
      display: block;
      width: 100% !important;
      height: 100% !important;
    }
    .pipo-live.grab canvas {
      cursor: grab;
      touch-action: none;
    }
  `,
})
export class Mascot implements OnDestroy {
  private snaps = inject(PipoSnapshotService);
  private zone = inject(NgZone);

  readonly mood = input<MascotMood>('tranquilo');
  /** Emoção exata (tem prioridade sobre o humor). */
  readonly emotion = input<MascotEmotion | null>(null);
  readonly pose = input<string | null>(null);
  readonly look = input<MascotLook>(DEFAULT_LOOK);
  readonly metal = input<CoinMetal>({ id: 'ouro' });
  readonly still = input(false);
  readonly crop = input<'full' | 'head'>('full');
  readonly background = input<string | undefined>(undefined);
  /** Girar com o dedo e tocar no Pipo para ver a reação. */
  readonly interactive = input(false);
  /** Tamanho da foto em px de tela (só no modo parado). */
  readonly px = input(120);
  /** Saiu cara ou coroa depois de `flip()`. */
  readonly flipped = output<CoinSide>();

  protected readonly src = signal<string | null>(null);
  private readonly liveEl = viewChild<ElementRef<HTMLElement>>('live');
  private stage: LiveStage | null = null;
  private starting = false;
  private flipping = false;
  private destroyed = false;

  private readonly current = computed<LiveState>(() => ({
    look: this.look(),
    emotion: this.emotion() ?? emotionForMood(this.mood()),
    pose: this.pose(),
    metal: this.metal(),
  }));

  constructor() {
    effect(() => {
      if (!this.still()) return;
      const s = this.current();
      const dpr = typeof window === 'undefined' ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      this.snaps
        .render({
          look: s.look,
          emotion: s.emotion,
          metal: s.metal,
          pose: s.pose ?? undefined,
          crop: this.crop(),
          background: this.background(),
          size: Math.min(512, Math.round(this.px() * dpr)),
        })
        .then((url) => this.src.set(url))
        .catch(() => undefined);
    });
    effect(() => {
      const el = this.liveEl();
      const s = this.current();
      if (!el) return;
      if (this.stage) this.stage.apply(s);
      else if (!this.starting) this.start(el.nativeElement);
    });
  }

  private start(host: HTMLElement) {
    this.starting = true;
    loadPipo()
      .then((E) => {
        if (this.destroyed) return;
        this.stage = new LiveStage(
          E,
          host,
          { interactive: this.interactive(), crop: this.crop(), onTap: () => this.tap() },
          this.zone,
        );
        this.stage.apply(this.current());
        if (this.current().emotion === 'neutro' || this.current().emotion === 'feliz')
          setTimeout(() => this.stage?.play('wave'), 700);
      })
      .catch(() => undefined);
  }

  private tap() {
    if (Math.random() < 0.5) this.flip();
    else this.play('giggle');
  }

  /** Pede uma animação curta (acenar, pular, dançar...). */
  play(a: MascotAction) {
    this.stage?.play(a);
  }

  /** Joga a moeda para cima (cara ou coroa). */
  flip() {
    if (this.flipping) return;
    const side = (): CoinSide => (Math.random() < 0.5 ? 'cara' : 'coroa');
    if (!this.stage || this.stage.reduced) {
      this.flipped.emit(side());
      return;
    }
    this.flipping = true;
    const dur = this.stage.play('spin');
    setTimeout(() => {
      this.flipping = false;
      this.flipped.emit(side());
    }, dur * 1000);
  }

  ngOnDestroy() {
    this.destroyed = true;
    this.stage?.dispose();
    this.stage = null;
  }
}
