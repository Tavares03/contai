/**
 * Desenho do Pipo, o pintinho do ovo de ouro (mascote do Contaí).
 * Gera o SVG a partir do humor e dos acessórios. Sem dependência de Angular,
 * para poder ser usado também no script que gera os ícones.
 */

import type { PipoMood } from '../../core/finance/mood';
import { DEFAULT_LOOK, type PipoLook } from '../../core/models';

export type { PipoMood, PipoLook };
export { DEFAULT_LOOK };


export const LOOK_OPTIONS: { [K in keyof PipoLook]: { id: PipoLook[K]; label: string }[] } = {
  head: [
    { id: 'nenhum', label: 'Nada' },
    { id: 'bone', label: 'Boné' },
    { id: 'gorro', label: 'Gorro' },
    { id: 'chapeu', label: 'Chapéu de palha' },
    { id: 'coroa', label: 'Coroa' },
  ],
  eyes: [
    { id: 'nenhum', label: 'Nada' },
    { id: 'oculos', label: 'Óculos' },
    { id: 'escuros', label: 'Óculos escuros' },
  ],
  neck: [
    { id: 'nenhum', label: 'Nada' },
    { id: 'gravata', label: 'Gravata' },
    { id: 'cachecol', label: 'Cachecol' },
    { id: 'medalha', label: 'Medalha' },
  ],
  extra: [
    { id: 'nenhum', label: 'Nada' },
    { id: 'maleta', label: 'Maleta' },
    { id: 'mochila', label: 'Mochila' },
    { id: 'confete', label: 'Confete' },
  ],
};

const O = '#3A2616';
const ST = `stroke="${O}" stroke-width="3" stroke-linejoin="round"`;
const C = { base: '#FFE14D', light: '#FFF8B8', dark: '#F0B400', beak: '#FF8A1F', beakDark: '#E0661B' };
const A = { eyeL: [82, 96], eyeR: [118, 96], s: 11, mouth: [100, 113], cheekL: [66, 111], cheekR: [134, 111], hat: [100, 56, 58], neck: [100, 134, 64], hand: [160, 138] } as const;

let seq = 0;

function defs(p: string): string {
  const g = (id: string, a: string, b: string, c: string) =>
    `<radialGradient id="${p}-${id}" cx="38%" cy="30%" r="85%"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;
  return `<defs>${g('body', C.light, C.base, C.dark)}${g('gold', '#FFF4B0', '#FFC83D', '#D99100')}</defs>`;
}

function body(p: string): string {
  return `
    <path d="M94 56 C86 40 95 33 100 45 C103 31 114 35 106 54" fill="${C.base}" ${ST}/>
    <ellipse cx="100" cy="112" rx="56" ry="60" fill="url(#${p}-body)" ${ST}/>
    <ellipse cx="78" cy="78" rx="15" ry="8" transform="rotate(-30 78 78)" fill="#fff" opacity=".45"/>
    <g class="flapL" style="transform-origin:54px 122px"><path d="M54 116 C34 112 28 134 46 142 C53 145 58 138 58 130 Z" fill="${C.dark}" ${ST}/></g>
    <g class="flapR" style="transform-origin:146px 122px"><path d="M146 116 C166 112 172 134 154 142 C147 145 142 138 142 130 Z" fill="${C.dark}" ${ST}/></g>
    <path d="M42 142 L52 132 L62 144 L74 132 L86 144 L100 132 L114 144 L126 132 L138 144 L148 132 L158 142 C160 176 134 192 100 192 C66 192 40 176 42 142 Z" fill="url(#${p}-gold)" ${ST}/>
    <path d="M62 160 l3 -7 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 Z" fill="#fff" opacity=".85"/>`;
}

function eyes(mood: PipoMood): string {
  const [lx, ly] = A.eyeL;
  const [rx, ry] = A.eyeR;
  const s = A.s;
  if (mood === 'feliz') {
    const arc = (x: number, y: number) =>
      `<path d="M${x - s * 0.85} ${y + 3} Q${x} ${y - s * 1.05} ${x + s * 0.85} ${y + 3}" fill="none" stroke="${O}" stroke-width="4.5" stroke-linecap="round"/>`;
    return arc(lx, ly) + arc(rx, ry);
  }
  const ex = s * 0.82;
  const ey = s;
  const pr = mood === 'apreensivo' ? s * 0.38 : s * 0.58;
  const pdx = mood === 'apreensivo' ? s * 0.28 : 0;
  const pdy = mood === 'esqueceu' ? s * 0.38 : s * 0.12;
  const one = (x: number, y: number, dir: number) => `<ellipse cx="${x}" cy="${y}" rx="${ex}" ry="${ey}" fill="#fff" stroke="${O}" stroke-width="2.5"/>
    <circle cx="${x + pdx * dir}" cy="${y + pdy}" r="${pr}" fill="${O}"/>
    <circle cx="${x + pdx * dir + pr * 0.38}" cy="${y + pdy - pr * 0.4}" r="${pr * 0.34}" fill="#fff"/>
    <circle cx="${x + pdx * dir - pr * 0.35}" cy="${y + pdy + pr * 0.35}" r="${pr * 0.16}" fill="#fff"/>`;
  if (mood === 'esqueceu') {
    const lid = (x: number, y: number) =>
      `<path d="M${x - ex - 2} ${y - ey - 2} H${x + ex + 2} V${y - 1} H${x - ex - 2} Z" fill="${C.base}"/><path d="M${x - ex} ${y - 1} H${x + ex}" stroke="${O}" stroke-width="3" stroke-linecap="round"/>`;
    return one(lx, ly, 1) + one(rx, ry, 1) + lid(lx, ly) + lid(rx, ry);
  }
  let out = `<g class="blink" style="transform-origin:100px ${ly}px">${one(lx, ly, -1)}${one(rx, ry, 1)}</g>`;
  if (mood === 'bravo') {
    out += `<path d="M${lx - ex - 2} ${ly - ey - 3} L${lx + ex + 2} ${ly - ey - 3} L${lx + ex + 2} ${ly - ey * 0.05} L${lx - ex - 2} ${ly - ey * 0.7} Z" fill="${C.base}"/>`;
    out += `<path d="M${rx - ex - 2} ${ry - ey - 3} L${rx + ex + 2} ${ry - ey - 3} L${rx + ex + 2} ${ry - ey * 0.7} L${rx - ex - 2} ${ry - ey * 0.05} Z" fill="${C.base}"/>`;
    out += `<path d="M${lx - ex - 2} ${ly - s * 1.25} L${lx + ex + 1} ${ly - s * 0.62} M${rx - ex - 1} ${ry - s * 0.62} L${rx + ex + 2} ${ry - s * 1.25}" stroke="${O}" stroke-width="4.5" stroke-linecap="round"/>`;
  }
  if (mood === 'apreensivo') {
    out += `<path d="M${lx - s * 0.9} ${ly - s * 1.35} L${lx + s * 0.75} ${ly - s * 1.75} M${rx - s * 0.75} ${ry - s * 1.75} L${rx + s * 0.9} ${ry - s * 1.35}" stroke="${O}" stroke-width="4" stroke-linecap="round"/>`;
  }
  return out;
}

function beak(mood: PipoMood): string {
  const [x, y] = A.mouth;
  if (mood === 'feliz')
    return `<path d="M${x - 11} ${y - 4} L${x + 11} ${y - 4} L${x} ${y + 4} Z" fill="${C.beak}" ${ST}/><path d="M${x - 8} ${y + 4} L${x + 8} ${y + 4} L${x} ${y + 15} Z" fill="${C.beakDark}" ${ST}/><path d="M${x - 4} ${y + 6} L${x + 4} ${y + 6} L${x} ${y + 10} Z" fill="#FF7A8A"/>`;
  if (mood === 'bravo')
    return `<path d="M${x - 11} ${y - 2} L${x + 11} ${y - 6} L${x + 2} ${y + 6} Z" fill="${C.beak}" ${ST}/><path d="M${x - 8} ${y + 6} L${x + 8} ${y + 3} L${x + 1} ${y + 9} Z" fill="${C.beakDark}" ${ST}/>`;
  if (mood === 'apreensivo')
    return `<path d="M${x - 9} ${y - 3} L${x + 9} ${y - 3} L${x + 1} ${y + 7} Z" fill="${C.beak}" ${ST}/><path d="M${x - 5} ${y + 8} q3 -2 5 0 t5 0" fill="none" stroke="${O}" stroke-width="2.5" stroke-linecap="round"/>`;
  return `<path d="M${x - 11} ${y - 4} L${x + 11} ${y - 4} L${x} ${y + 9} Z" fill="${C.beak}" ${ST}/><path d="M${x - 9} ${y - 1} L${x + 9} ${y - 1}" stroke="${O}" stroke-width="2" stroke-linecap="round"/>`;
}

function cheeks(mood: PipoMood): string {
  if (mood !== 'feliz' && mood !== 'tranquilo') return '';
  const [a, b] = [A.cheekL, A.cheekR];
  return `<ellipse cx="${a[0]}" cy="${a[1]}" rx="8" ry="5" fill="#FF5C8A" opacity=".5"/><ellipse cx="${b[0]}" cy="${b[1]}" rx="8" ry="5" fill="#FF5C8A" opacity=".5"/>`;
}

function fx(mood: PipoMood): string {
  const [hx, hy] = A.hat;
  const star = (x: number, y: number, d: number, sc = 1) =>
    `<path class="twinkle" style="animation-delay:${d}s" transform="translate(${x} ${y}) scale(${sc})" d="M0 -9 L2.4 -2.4 L9 0 L2.4 2.4 L0 9 L-2.4 2.4 L-9 0 L-2.4 -2.4 Z" fill="#FFD400" stroke="${O}" stroke-width="1.5" stroke-linejoin="round"/>`;
  if (mood === 'feliz') return star(hx - 64, hy + 18, 0) + star(hx + 64, hy + 6, 0.4, 1.2) + star(hx + 62, hy + 74, 0.8, 0.8) + star(hx - 64, hy + 86, 0.6, 0.7);
  if (mood === 'bravo') {
    const puff = (x: number, y: number, d: number) =>
      `<g class="rise" style="animation-delay:${d}s"><circle cx="${x}" cy="${y}" r="7" fill="#fff" stroke="${O}" stroke-width="2"/><circle cx="${x + 7}" cy="${y - 4}" r="6" fill="#fff" stroke="${O}" stroke-width="2"/><circle cx="${x + 4}" cy="${y - 10}" r="5" fill="#fff" stroke="${O}" stroke-width="2"/></g>`;
    return (
      puff(hx - 52, hy + 2, 0) +
      puff(hx + 44, hy - 2, 0.5) +
      `<path transform="translate(${hx + 38} ${hy + 26})" d="M-7 -2 q3 0 3 -5 M2 -7 q0 3 5 3 M7 2 q-3 0 -3 5 M-2 7 q0 -3 -5 -3" fill="none" stroke="#FF3B30" stroke-width="3" stroke-linecap="round"/>`
    );
  }
  if (mood === 'apreensivo') {
    const [x, y] = A.eyeR;
    return `<path class="drip" d="M${x + A.s * 2.4} ${y - A.s * 1.8} q-6 9 0 12 q6 -3 0 -12 Z" fill="#7FD4FF" stroke="${O}" stroke-width="2" stroke-linejoin="round"/>`;
  }
  if (mood === 'esqueceu') {
    const z = (x: number, y: number, size: number, d: number) =>
      `<text class="floatz" style="animation-delay:${d}s" x="${x}" y="${y}" font-family="Bricolage Grotesque Variable, Bricolage Grotesque, sans-serif" font-weight="800" font-size="${size}" fill="${O}">z</text>`;
    return z(hx + 40, hy + 6, 14, 0) + z(hx + 52, hy - 8, 18, 0.8) + z(hx + 66, hy - 24, 22, 1.6);
  }
  return '';
}

function accessories(look: PipoLook, p: string): { back: string; front: string } {
  const [hx, hy, hw] = A.hat;
  const [nx, ny, nw] = A.neck;
  const [lx, ly] = A.eyeL;
  const [rx, ry] = A.eyeR;
  const s = A.s;
  const [px, py] = A.hand;
  let back = '';
  let front = '';
  const tag = (id: string, svg: string) => `<g data-acc="${id}">${svg}</g>`;

  if (look.extra === 'mochila') {
    front += tag(
      'mochila',
      `<path d="M${nx - 15} ${ny - 2} L${nx - 20} ${ny + 34} M${nx + 15} ${ny - 2} L${nx + 20} ${ny + 34}" stroke="${O}" stroke-width="10" stroke-linecap="round"/><path d="M${nx - 15} ${ny - 2} L${nx - 20} ${ny + 34} M${nx + 15} ${ny - 2} L${nx + 20} ${ny + 34}" stroke="#7C4DFF" stroke-width="6" stroke-linecap="round"/>`,
    );
  }
  if (look.neck === 'gravata') {
    front += tag(
      'gravata',
      `<path d="M${nx - 6} ${ny - 2} L${nx + 6} ${ny - 2} L${nx + 4} ${ny + 5} L${nx + 9} ${ny + 28} L${nx} ${ny + 36} L${nx - 9} ${ny + 28} L${nx - 4} ${ny + 5} Z" fill="#2F6BFF" ${ST}/><path d="M${nx - 3} ${ny + 14} L${nx + 6} ${ny + 10} M${nx - 6} ${ny + 24} L${nx + 7} ${ny + 19}" stroke="#9EC0FF" stroke-width="2"/>`,
    );
  }
  if (look.neck === 'cachecol') {
    front += tag(
      'cachecol',
      `<path d="M${nx - nw / 2} ${ny - 6} Q${nx} ${ny + 8} ${nx + nw / 2} ${ny - 6} L${nx + nw / 2} ${ny + 4} Q${nx} ${ny + 18} ${nx - nw / 2} ${ny + 4} Z" fill="#FF3B5C" ${ST}/><path d="M${nx + nw / 4} ${ny + 6} L${nx + nw / 4 + 4} ${ny + 32} L${nx + nw / 4 + 15} ${ny + 30} L${nx + nw / 4 + 11} ${ny + 4} Z" fill="#FF3B5C" ${ST}/><path d="M${nx + nw / 4 + 2} ${ny + 16} L${nx + nw / 4 + 13} ${ny + 14} M${nx + nw / 4 + 3} ${ny + 24} L${nx + nw / 4 + 14} ${ny + 22}" stroke="#fff" stroke-width="3"/>`,
    );
  }
  if (look.neck === 'medalha') {
    front += tag(
      'medalha',
      `<path d="M${nx - 9} ${ny - 4} L${nx} ${ny + 18} L${nx + 9} ${ny - 4}" fill="none" stroke="#FF3B5C" stroke-width="6" stroke-linejoin="round"/><circle cx="${nx}" cy="${ny + 26}" r="10" fill="url(#${p}-gold)" ${ST}/><path transform="translate(${nx} ${ny + 26}) scale(.55)" d="M0 -9 L2.6 -3 L9 -2.8 L4 1.4 L5.6 8 L0 4.4 L-5.6 8 L-4 1.4 L-9 -2.8 L-2.6 -3 Z" fill="#fff"/>`,
    );
  }
  if (look.eyes === 'oculos') {
    front += tag(
      'oculos',
      `<circle cx="${lx}" cy="${ly}" r="${s * 1.25}" fill="#fff" fill-opacity=".18" stroke="${O}" stroke-width="3"/><circle cx="${rx}" cy="${ry}" r="${s * 1.25}" fill="#fff" fill-opacity=".18" stroke="${O}" stroke-width="3"/><path d="M${lx + s * 1.25} ${ly} Q100 ${ly - 4} ${rx - s * 1.25} ${ry}" fill="none" stroke="${O}" stroke-width="3"/>`,
    );
  }
  if (look.eyes === 'escuros') {
    front += tag(
      'escuros',
      `<rect x="${lx - s * 1.25}" y="${ly - s * 0.85}" width="${s * 2.5}" height="${s * 1.75}" rx="${s * 0.7}" fill="#1D1B2E" ${ST}/><rect x="${rx - s * 1.25}" y="${ry - s * 0.85}" width="${s * 2.5}" height="${s * 1.75}" rx="${s * 0.7}" fill="#1D1B2E" ${ST}/><path d="M${lx + s * 1.25} ${ly - 2} H${rx - s * 1.25}" stroke="${O}" stroke-width="3"/><path d="M${lx - s * 0.7} ${ly - s * 0.3} l${s * 0.6} -${s * 0.3} M${rx - s * 0.7} ${ry - s * 0.3} l${s * 0.6} -${s * 0.3}" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>`,
    );
  }
  if (look.head === 'gorro') {
    front += tag(
      'gorro',
      `<path d="M${hx - hw / 2} ${hy + 6} C${hx - hw / 2} ${hy - 30} ${hx + hw / 2} ${hy - 30} ${hx + hw / 2} ${hy + 6} Z" fill="#FF3B5C" ${ST}/><path d="M${hx - hw / 2 + 10} ${hy - 12} C${hx - 6} ${hy - 20} ${hx + 6} ${hy - 20} ${hx + hw / 2 - 10} ${hy - 12}" fill="none" stroke="#FF9CB0" stroke-width="3"/><rect x="${hx - hw / 2 - 3}" y="${hy - 2}" width="${hw + 6}" height="12" rx="6" fill="#fff" ${ST}/><circle cx="${hx}" cy="${hy - 28}" r="9" fill="#fff" ${ST}/>`,
    );
  }
  if (look.head === 'chapeu') {
    front += tag(
      'chapeu',
      `<ellipse cx="${hx}" cy="${hy + 2}" rx="${hw * 0.78}" ry="9" fill="#F4C46A" ${ST}/><path d="M${hx - hw * 0.38} ${hy + 2} C${hx - hw * 0.38} ${hy - 24} ${hx + hw * 0.38} ${hy - 24} ${hx + hw * 0.38} ${hy + 2} Z" fill="#F4C46A" ${ST}/><path d="M${hx - hw * 0.38} ${hy - 4} H${hx + hw * 0.38}" stroke="#FF3B5C" stroke-width="5"/><path d="M${hx - hw * 0.6} ${hy + 4} Q${hx} ${hy + 10} ${hx + hw * 0.6} ${hy + 4}" fill="none" stroke="#C9962F" stroke-width="2"/>`,
    );
  }
  if (look.head === 'bone') {
    front += tag(
      'bone',
      `<path d="M${hx - hw / 2 + 4} ${hy + 5} C${hx - hw / 2 + 4} ${hy - 24} ${hx + hw / 2 - 4} ${hy - 24} ${hx + hw / 2 - 4} ${hy + 5} Z" fill="#7C4DFF" ${ST}/><path d="M${hx - hw / 2 + 6} ${hy + 3} L${hx - hw / 2 - 16} ${hy + 8} Q${hx - hw / 2 - 18} ${hy + 15} ${hx - hw / 2 - 8} ${hy + 14} L${hx - hw / 2 + 10} ${hy + 11} Z" fill="#6236E0" ${ST}/><circle cx="${hx}" cy="${hy - 21}" r="3.5" fill="#FFD400" stroke="${O}" stroke-width="2"/><path d="M${hx - 8} ${hy - 10} h16" stroke="#B9A2FF" stroke-width="3" stroke-linecap="round"/>`,
    );
  }
  if (look.head === 'coroa') {
    front += tag(
      'coroa',
      `<path d="M${hx - hw * 0.36} ${hy + 4} L${hx - hw * 0.36} ${hy - 16} L${hx - hw * 0.18} ${hy - 5} L${hx} ${hy - 24} L${hx + hw * 0.18} ${hy - 5} L${hx + hw * 0.36} ${hy - 16} L${hx + hw * 0.36} ${hy + 4} Z" fill="url(#${p}-gold)" ${ST}/><circle cx="${hx}" cy="${hy - 3}" r="3.5" fill="#FF3B5C" stroke="${O}" stroke-width="1.5"/><circle cx="${hx - hw * 0.2}" cy="${hy - 1}" r="2.6" fill="#2F6BFF" stroke="${O}" stroke-width="1.5"/><circle cx="${hx + hw * 0.2}" cy="${hy - 1}" r="2.6" fill="#2F6BFF" stroke="${O}" stroke-width="1.5"/>`,
    );
  }
  if (look.extra === 'maleta') {
    front += tag(
      'maleta',
      `<path d="M${px - 6} ${py} V${py - 6} H${px + 6} V${py}" fill="none" stroke="${O}" stroke-width="3"/><rect x="${px - 15}" y="${py}" width="30" height="21" rx="4" fill="#7A4A22" ${ST}/><path d="M${px - 15} ${py + 8} H${px + 15}" stroke="${O}" stroke-width="2"/><rect x="${px - 3}" y="${py + 6}" width="6" height="5" rx="1" fill="#FFD400" stroke="${O}" stroke-width="1.5"/>`,
    );
  }
  if (look.extra === 'confete') {
    const bits: [number, number, string, number][] = [
      [-70, 30, '#FF3B5C', 20],
      [70, 20, '#2F6BFF', -25],
      [-62, 100, '#34E27A', 35],
      [68, 96, '#FF8A1F', -15],
      [-36, -14, '#7C4DFF', 10],
      [40, -22, '#FF6FA8', -30],
    ];
    back += tag(
      'confete',
      bits
        .map(
          ([dx, dy, col, r], i) =>
            `<rect class="twinkle" style="animation-delay:${i * 0.2}s" x="${hx + dx - 4}" y="${hy + dy - 2}" width="8" height="4" rx="1" fill="${col}" transform="rotate(${r} ${hx + dx} ${hy + dy})"/>`,
        )
        .join(''),
    );
  }
  return { back, front };
}

export interface PipoOptions {
  /** Sem animação e sem sombra (ícones, favicon). */
  still?: boolean;
  /** 'head' recorta só a parte de cima (para ícones pequenos). */
  crop?: 'full' | 'head';
  /** Fundo opcional (cor) atrás do Pipo, ocupando o quadro todo. */
  background?: string;
  label?: string;
}

const MOOD_LABEL: Record<PipoMood, string> = {
  feliz: 'feliz',
  tranquilo: 'tranquilo',
  apreensivo: 'apreensivo',
  bravo: 'bravo',
  esqueceu: 'com saudade',
};

export function pipoSvg(mood: PipoMood, look: PipoLook, opts: PipoOptions = {}): string {
  const p = `pp${++seq}`;
  const viewBox = opts.crop === 'head' ? '24 22 152 152' : '0 0 200 200';
  const acc = accessories(look, p);
  const inner = acc.back + body(p) + cheeks(mood) + eyes(mood) + beak(mood) + acc.front + fx(mood);
  const shadow = opts.still ? '' : `<ellipse class="shadow" cx="100" cy="190" rx="44" ry="6" fill="rgba(58,38,22,.18)"/>`;
  const bg = opts.background ? `<rect x="-20" y="-20" width="240" height="240" fill="${opts.background}"/>` : '';
  const cls = opts.still ? 'pipo' : `pipo anim-${mood}`;
  const label = opts.label ?? `Pipo, o pintinho do Contaí, ${MOOD_LABEL[mood]}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" class="${cls}" role="img" aria-label="${label}">${defs(p)}${bg}${shadow}<g class="bodyg">${inner}</g></svg>`;
}
