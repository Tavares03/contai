import { ChangeDetectionStrategy, Component, computed, inject, input, ViewEncapsulation } from '@angular/core';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import { DEFAULT_LOOK, pipoSvg, type PipoLook, type PipoMood } from './pipo-art';

/** O Pipo animado. O tamanho vem do CSS de quem usa (largura do host). */
@Component({
  selector: 'app-pipo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `<span class="pipo-host" [innerHTML]="html()"></span>`,
  styles: `
    app-pipo {
      display: inline-block;
      line-height: 0;
    }
    .pipo-host,
    .pipo-host > svg {
      display: block;
      width: 100%;
      height: auto;
      overflow: visible;
    }
    .pipo,
    .pipo * {
      transform-box: view-box;
    }
    .pipo .shadow {
      transform-origin: 100px 190px;
    }
    .pipo.anim-feliz .bodyg {
      animation: pipo-hop 0.9s cubic-bezier(0.3, 0.7, 0.4, 1) infinite;
      transform-origin: 100px 188px;
    }
    .pipo.anim-feliz .shadow {
      animation: pipo-shadow 0.9s cubic-bezier(0.3, 0.7, 0.4, 1) infinite;
    }
    .pipo.anim-tranquilo .bodyg {
      animation: pipo-breathe 3.2s ease-in-out infinite;
      transform-origin: 100px 188px;
    }
    .pipo.anim-apreensivo .bodyg {
      animation: pipo-tremble 0.22s linear infinite;
      transform-origin: 100px 188px;
    }
    .pipo.anim-bravo .bodyg {
      animation: pipo-shake 0.32s ease-in-out infinite;
      transform-origin: 100px 188px;
    }
    .pipo.anim-esqueceu .bodyg {
      animation: pipo-sway 3.6s ease-in-out infinite;
      transform-origin: 100px 188px;
    }
    .pipo[class*='anim-'] .blink {
      animation: pipo-blink 4.2s infinite;
    }
    .pipo[class*='anim-'] .flapL {
      animation: pipo-flapL 1.6s ease-in-out infinite;
    }
    .pipo[class*='anim-'] .flapR {
      animation: pipo-flapR 1.6s ease-in-out infinite;
    }
    .pipo.anim-feliz .flapL,
    .pipo.anim-feliz .flapR {
      animation-duration: 0.3s;
    }
    .pipo[class*='anim-'] .twinkle {
      animation: pipo-twinkle 1.2s ease-in-out infinite;
      transform-box: fill-box;
      transform-origin: center;
    }
    .pipo[class*='anim-'] .rise {
      animation: pipo-rise 1.1s ease-out infinite;
    }
    .pipo[class*='anim-'] .drip {
      animation: pipo-drip 1.6s ease-in infinite;
    }
    .pipo[class*='anim-'] .floatz {
      animation: pipo-floatz 2.6s ease-in-out infinite;
    }
    @keyframes pipo-hop {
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
    @keyframes pipo-shadow {
      0%,
      100% {
        transform: scale(1);
      }
      40% {
        transform: scale(0.75);
      }
    }
    @keyframes pipo-breathe {
      0%,
      100% {
        transform: scale(1, 1);
      }
      50% {
        transform: scale(1.015, 1.035);
      }
    }
    @keyframes pipo-tremble {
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
    @keyframes pipo-shake {
      0%,
      100% {
        transform: rotate(0);
      }
      25% {
        transform: rotate(-3deg);
      }
      75% {
        transform: rotate(3deg);
      }
    }
    @keyframes pipo-sway {
      0%,
      100% {
        transform: rotate(-4deg);
      }
      50% {
        transform: rotate(4deg);
      }
    }
    @keyframes pipo-blink {
      0%,
      90%,
      100% {
        transform: scaleY(1);
      }
      93% {
        transform: scaleY(0.08);
      }
    }
    @keyframes pipo-flapL {
      0%,
      100% {
        transform: rotate(0);
      }
      50% {
        transform: rotate(-28deg);
      }
    }
    @keyframes pipo-flapR {
      0%,
      100% {
        transform: rotate(0);
      }
      50% {
        transform: rotate(28deg);
      }
    }
    @keyframes pipo-twinkle {
      0%,
      100% {
        transform: scale(0.6);
        opacity: 0.5;
      }
      50% {
        transform: scale(1.15);
        opacity: 1;
      }
    }
    @keyframes pipo-rise {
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
    @keyframes pipo-drip {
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
    @keyframes pipo-floatz {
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
      .pipo * {
        animation: none !important;
      }
    }
  `,
})
export class Pipo {
  private sanitizer = inject(DomSanitizer);
  readonly mood = input<PipoMood>('tranquilo');
  readonly look = input<PipoLook>(DEFAULT_LOOK);
  readonly still = input(false);
  readonly crop = input<'full' | 'head'>('full');
  readonly background = input<string | undefined>(undefined);

  // SVG gerado pelo próprio app (sem texto do usuário).
  protected readonly html = computed<SafeHtml>(() =>
    this.sanitizer.bypassSecurityTrustHtml(
      pipoSvg(this.mood(), this.look(), { still: this.still(), crop: this.crop(), background: this.background() }),
    ),
  );
}
