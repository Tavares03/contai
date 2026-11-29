import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import { DEFAULT_LOOK, mascotSvg, type MascotLook, type MascotMood } from './mascot-art';

export type CoinSide = 'cara' | 'coroa';

/**
 * O mascote animado (a moedinha). O tamanho vem do CSS de quem usa (largura do host).
 * `flip()` joga a moeda para cima; quando ela cai, sai o evento `flipped` com cara ou coroa.
 */
@Component({
  selector: 'app-mascot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `<span
    class="mascot-host"
    [class.is-flipping]="flipping()"
    (animationend)="landed($event)"
    [innerHTML]="html()"
  ></span>`,
  styles: `
    app-mascot {
      display: inline-block;
      line-height: 0;
    }
    .mascot-host,
    .mascot-host > svg {
      display: block;
      width: 100%;
      height: auto;
      overflow: visible;
    }
    .mascot-host.is-flipping {
      animation: moeda-flip 1s cubic-bezier(0.3, 0.6, 0.35, 1);
    }
    .moeda,
    .moeda * {
      transform-box: view-box;
    }
    .moeda .shadow {
      transform-origin: 103px 191px;
    }
    .moeda .bodyg {
      transform-origin: 103px 188px;
    }

    /* Radiante: pulinhos com balanço e braços "tcharam". */
    .moeda.anim-radiante .bodyg {
      animation: moeda-bounce 0.7s ease-in-out infinite;
    }
    .moeda.anim-radiante .shadow {
      animation: moeda-shadow 0.7s ease-in-out infinite;
    }
    .moeda.anim-radiante .armL {
      animation: moeda-jazzL 0.35s ease-in-out infinite alternate;
    }
    .moeda.anim-radiante .armR {
      animation: moeda-jazzR 0.35s ease-in-out infinite alternate;
    }

    /* Feliz: pula comemorando. */
    .moeda.anim-feliz .bodyg {
      animation: moeda-hop 0.9s cubic-bezier(0.3, 0.7, 0.4, 1) infinite;
    }
    .moeda.anim-feliz .shadow {
      animation: moeda-shadow 0.9s cubic-bezier(0.3, 0.7, 0.4, 1) infinite;
    }
    .moeda.anim-feliz .armL {
      animation: moeda-cheerL 0.45s ease-in-out infinite alternate;
    }
    .moeda.anim-feliz .armR {
      animation: moeda-cheerR 0.45s ease-in-out infinite alternate;
    }
    .moeda.anim-feliz .pop {
      animation: moeda-pop 0.9s ease-out infinite;
      transform-box: fill-box;
      transform-origin: left bottom;
    }

    /* Tranquilo: respira e dá tchau. */
    .moeda.anim-tranquilo .bodyg {
      animation: moeda-breathe 3.2s ease-in-out infinite;
    }
    .moeda.anim-tranquilo .armR {
      animation: moeda-wave 1.3s ease-in-out infinite;
    }

    /* Confuso: inclina a cabeça e coça. */
    .moeda.anim-confuso .bodyg {
      animation: moeda-tilt 3s ease-in-out infinite;
    }
    .moeda.anim-confuso .armL {
      animation: moeda-scratch 0.5s ease-in-out infinite alternate;
    }

    /* Apreensivo: tremedeira. */
    .moeda.anim-apreensivo .bodyg {
      animation: moeda-tremble 0.22s linear infinite;
    }

    /* Bravo: bate o pé. */
    .moeda.anim-bravo .bodyg {
      animation: moeda-stomp 0.5s ease-in-out infinite;
    }

    /* Triste: soluça. */
    .moeda.anim-triste .bodyg {
      animation: moeda-sob 1.6s ease-in-out infinite;
    }

    /* Cochilando: balança devagar. */
    .moeda.anim-esqueceu .bodyg {
      animation: moeda-snooze 3.6s ease-in-out infinite;
    }

    .moeda[class*='anim-'] .blink {
      animation: moeda-blink 4.2s infinite;
    }
    .moeda[class*='anim-'] .twinkle {
      animation: moeda-twinkle 1.2s ease-in-out infinite;
      transform-box: fill-box;
      transform-origin: center;
    }
    .moeda[class*='anim-'] .float {
      animation: moeda-float 2.4s ease-in-out infinite;
    }
    .moeda[class*='anim-'] .bob {
      animation: moeda-float 1.6s ease-in-out infinite;
    }
    .moeda[class*='anim-'] .pulse {
      animation: moeda-pulse 0.6s ease-in-out infinite;
      transform-box: fill-box;
      transform-origin: center;
    }
    .moeda[class*='anim-'] .wiggle {
      animation: moeda-wiggle 0.8s ease-in-out infinite;
      transform-box: fill-box;
      transform-origin: center;
    }
    .moeda[class*='anim-'] .rise {
      animation: moeda-rise 1.4s ease-out infinite;
    }
    .moeda[class*='anim-'] .drip,
    .moeda[class*='anim-'] .tear {
      animation: moeda-drip 1.4s ease-in infinite;
    }
    .moeda[class*='anim-'] .floatz {
      animation: moeda-floatz 2.6s ease-in-out infinite;
    }

    @keyframes moeda-flip {
      0% {
        transform: perspective(500px) translateY(0) rotateY(0) scale(1, 1);
      }
      12% {
        transform: perspective(500px) translateY(4%) rotateY(0) scale(1.06, 0.92);
      }
      50% {
        transform: perspective(500px) translateY(-34%) rotateY(540deg) scale(1, 1);
      }
      86% {
        transform: perspective(500px) translateY(0) rotateY(1080deg) scale(1.06, 0.93);
      }
      100% {
        transform: perspective(500px) translateY(0) rotateY(1080deg) scale(1, 1);
      }
    }
    @keyframes moeda-hop {
      0%,
      100% {
        transform: translateY(0) scale(1.04, 0.96);
      }
      40% {
        transform: translateY(-14px) scale(0.97, 1.04);
      }
      70% {
        transform: translateY(-4px) scale(1, 1);
      }
    }
    @keyframes moeda-bounce {
      0%,
      100% {
        transform: translateY(0) rotate(-3deg) scale(1.03, 0.97);
      }
      50% {
        transform: translateY(-10px) rotate(3deg) scale(0.98, 1.03);
      }
    }
    @keyframes moeda-shadow {
      0%,
      100% {
        transform: scale(1);
      }
      40%,
      50% {
        transform: scale(0.78);
      }
    }
    @keyframes moeda-cheerL {
      from {
        transform: rotate(-10deg);
      }
      to {
        transform: rotate(8deg);
      }
    }
    @keyframes moeda-cheerR {
      from {
        transform: rotate(10deg);
      }
      to {
        transform: rotate(-8deg);
      }
    }
    @keyframes moeda-jazzL {
      from {
        transform: rotate(-6deg);
      }
      to {
        transform: rotate(6deg);
      }
    }
    @keyframes moeda-jazzR {
      from {
        transform: rotate(6deg);
      }
      to {
        transform: rotate(-6deg);
      }
    }
    @keyframes moeda-pop {
      0% {
        transform: scale(0.6);
        opacity: 0;
      }
      30% {
        transform: scale(1.1);
        opacity: 1;
      }
      100% {
        transform: scale(1);
        opacity: 0;
      }
    }
    @keyframes moeda-breathe {
      0%,
      100% {
        transform: scale(1, 1);
      }
      50% {
        transform: scale(1.015, 1.035);
      }
    }
    @keyframes moeda-wave {
      0%,
      100% {
        transform: rotate(0);
      }
      50% {
        transform: rotate(-16deg);
      }
    }
    @keyframes moeda-tilt {
      0%,
      100% {
        transform: rotate(-4deg);
      }
      50% {
        transform: rotate(4deg);
      }
    }
    @keyframes moeda-scratch {
      from {
        transform: rotate(-4deg);
      }
      to {
        transform: rotate(4deg);
      }
    }
    @keyframes moeda-tremble {
      0%,
      100% {
        transform: translateX(0);
      }
      25% {
        transform: translateX(-1.4px);
      }
      75% {
        transform: translateX(1.4px);
      }
    }
    @keyframes moeda-stomp {
      0%,
      100% {
        transform: rotate(-2.5deg) translateY(0);
      }
      25% {
        transform: rotate(0) translateY(-3px);
      }
      50% {
        transform: rotate(2.5deg) translateY(0);
      }
      75% {
        transform: rotate(0) translateY(-3px);
      }
    }
    @keyframes moeda-sob {
      0%,
      100% {
        transform: translateY(0) scale(1, 1);
      }
      20% {
        transform: translateY(1.5px) scale(1.02, 0.97);
      }
      40% {
        transform: translateY(0) scale(1, 1);
      }
      55% {
        transform: translateY(1.5px) scale(1.02, 0.97);
      }
    }
    @keyframes moeda-snooze {
      0%,
      100% {
        transform: rotate(-3deg) scale(1, 1);
      }
      50% {
        transform: rotate(3deg) scale(1.02, 1.03);
      }
    }
    @keyframes moeda-blink {
      0%,
      90%,
      100% {
        transform: scaleY(1);
      }
      93% {
        transform: scaleY(0.08);
      }
    }
    @keyframes moeda-twinkle {
      0%,
      100% {
        transform: scale(0.6) rotate(0);
        opacity: 0.5;
      }
      50% {
        transform: scale(1.15) rotate(20deg);
        opacity: 1;
      }
    }
    @keyframes moeda-float {
      0%,
      100% {
        transform: translateY(0);
      }
      50% {
        transform: translateY(-5px);
      }
    }
    @keyframes moeda-pulse {
      0%,
      100% {
        transform: scale(0.85);
      }
      50% {
        transform: scale(1.15);
      }
    }
    @keyframes moeda-wiggle {
      0%,
      100% {
        transform: rotate(-12deg);
      }
      50% {
        transform: rotate(12deg);
      }
    }
    @keyframes moeda-rise {
      0% {
        transform: translateY(6px) scale(0.7);
        opacity: 0;
      }
      30% {
        opacity: 1;
      }
      100% {
        transform: translateY(-16px) scale(1.15);
        opacity: 0;
      }
    }
    @keyframes moeda-drip {
      0% {
        transform: translateY(-4px);
        opacity: 0;
      }
      20% {
        opacity: 1;
      }
      100% {
        transform: translateY(14px);
        opacity: 0;
      }
    }
    @keyframes moeda-floatz {
      0% {
        transform: translate(0, 6px);
        opacity: 0;
      }
      30% {
        opacity: 1;
      }
      100% {
        transform: translate(10px, -18px);
        opacity: 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .moeda *,
      .mascot-host.is-flipping {
        animation: none !important;
      }
    }
  `,
})
export class Mascot {
  private sanitizer = inject(DomSanitizer);
  readonly mood = input<MascotMood>('tranquilo');
  readonly look = input<MascotLook>(DEFAULT_LOOK);
  readonly still = input(false);
  readonly crop = input<'full' | 'head'>('full');
  readonly background = input<string | undefined>(undefined);
  /** Saiu cara ou coroa depois de `flip()`. */
  readonly flipped = output<CoinSide>();

  protected readonly flipping = signal(false);

  // SVG gerado pelo próprio app (sem texto do usuário).
  protected readonly html = computed<SafeHtml>(() =>
    this.sanitizer.bypassSecurityTrustHtml(
      mascotSvg(this.mood(), this.look(), {
        still: this.still(),
        crop: this.crop(),
        background: this.background(),
      }),
    ),
  );

  /** Joga a moeda para cima (cara ou coroa). */
  flip() {
    if (this.flipping()) return;
    const reduced =
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      this.flipped.emit(Math.random() < 0.5 ? 'cara' : 'coroa');
      return;
    }
    this.flipping.set(true);
  }

  protected landed(e: AnimationEvent) {
    if (e.animationName !== 'moeda-flip') return;
    this.flipping.set(false);
    this.flipped.emit(Math.random() < 0.5 ? 'cara' : 'coroa');
  }
}
