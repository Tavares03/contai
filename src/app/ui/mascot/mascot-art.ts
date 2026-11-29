/**
 * Desenho do Tostão, a moedinha mascote do Contaí.
 *
 * Gera o SVG a partir do humor e do visual escolhido (acessórios, tênis e metal).
 * O volume "3D" vem de gradientes com luz de cima à esquerda, brilhos e sombras
 * suaves, sem contorno preto, como um bonequinho de massinha.
 * Sem dependência de Angular, para servir também ao script que gera os ícones.
 */

import type { MascotMood } from '../../core/finance/mood';
import { DEFAULT_LOOK, LOOK_IDS, type MascotLook } from '../../core/models';

export type { MascotMood, MascotLook };
export { DEFAULT_LOOK };

/** Nome do mascote. Trocar aqui muda o app inteiro. */
export const MASCOT_NAME = 'Tostão';

type Slot = keyof MascotLook;

const LABELS: { [K in Slot]: Record<MascotLook[K], string> } = {
  head: {
    nenhum: 'Nada',
    bone: 'Boné',
    gorro: 'Gorro',
    chapeu: 'Chapéu',
    coroa: 'Coroa',
    fone: 'Fone',
    faixa: 'Faixa',
    festa: 'Chapéu de festa',
  },
  eyes: { nenhum: 'Nada', oculos: 'Óculos', escuros: 'Óculos escuros', monoculo: 'Monóculo' },
  neck: {
    nenhum: 'Nada',
    corrente: 'Corrente',
    cachecol: 'Cachecol',
    gravata: 'Gravata',
    borboleta: 'Gravata-borboleta',
    medalha: 'Medalha',
  },
  extra: {
    nenhum: 'Nada',
    maleta: 'Maleta',
    mochila: 'Mochila',
    relogio: 'Relógio',
    cafe: 'Café',
    celular: 'Celular',
    sacola: 'Sacola',
    confete: 'Confete',
  },
  feet: { creme: 'Creme', vermelho: 'Vermelho', azul: 'Azul', preto: 'Preto' },
  metal: { ouro: 'Ouro', prata: 'Prata', bronze: 'Bronze' },
};

type Pt = readonly [number, number];

const INK = '#3B2414';
const MOUTH = '#5E2416';
const TONGUE = '#FF8676';
const BLUSH = '#FF8C6B';
const TEAR = '#8FD3FF';
const FONT = "'Bricolage Grotesque Variable', 'Bricolage Grotesque', system-ui, sans-serif";

interface Metal {
  hi: string;
  light: string;
  base: string;
  mid: string;
  dark: string;
  deep: string;
}

const METALS: Record<MascotLook['metal'], Metal> = {
  ouro: {
    hi: '#FFFBE3',
    light: '#FFF0A6',
    base: '#FFD94D',
    mid: '#F8C224',
    dark: '#E09F10',
    deep: '#B57506',
  },
  prata: {
    hi: '#FFFFFF',
    light: '#F6F8FB',
    base: '#DDE2EA',
    mid: '#C4CBD6',
    dark: '#9CA5B3',
    deep: '#737D8C',
  },
  bronze: {
    hi: '#FFEBD8',
    light: '#FFD0A2',
    base: '#EBA36A',
    mid: '#D5864C',
    dark: '#B06634',
    deep: '#83461F',
  },
};

interface ShoePal {
  light: string;
  base: string;
  dark: string;
  accent: string;
  lace: string;
}

const SHOES: Record<MascotLook['feet'], ShoePal> = {
  creme: { light: '#FFFFFF', base: '#F3E8D4', dark: '#C2AB82', accent: '#EDB43A', lace: '#7A5236' },
  vermelho: {
    light: '#FFA192',
    base: '#F0584B',
    dark: '#B4362C',
    accent: '#FFF3E0',
    lace: '#FFF3E0',
  },
  azul: { light: '#A6C6FF', base: '#538AEC', dark: '#2E5BB6', accent: '#FFF3E0', lace: '#FFF3E0' },
  preto: { light: '#74675D', base: '#433933', dark: '#1F1915', accent: '#F2C14E', lace: '#F5EDDD' },
};

/** Opções de cada parte do visual, na ordem em que aparecem nos Ajustes. */
export const LOOK_OPTIONS = Object.fromEntries(
  (Object.keys(LOOK_IDS) as Slot[]).map((k) => [
    k,
    LOOK_IDS[k].map((id) => ({
      id,
      label: (LABELS[k] as Record<string, string>)[id],
      swatch:
        k === 'metal'
          ? METALS[id as MascotLook['metal']].base
          : k === 'feet'
            ? SHOES[id as MascotLook['feet']].base
            : undefined,
    })),
  ]),
) as { [K in Slot]: { id: MascotLook[K]; label: string; swatch?: string }[] };

// ---------- Geometria (viewBox 0 0 200 200) ----------

/** Centro e raios da face da moeda; T é a espessura que aparece à direita. */
const CX = 98;
const CY = 90;
const RX = 55;
const RY = 57;
const T = 10;
const EL: Pt = [79, 84];
const ER: Pt = [113, 84];
const MO: Pt = [96, 106];
const GROUND = 188;
/** Quanto o corpo desce quando ele está sentado. */
const SIT = 16;
/** Onde ficam as coisas que ele não está segurando. */
const FLOOR_X = 170;

const SIL = `M${CX} ${CY - RY} H${CX + T} A${RX} ${RY} 0 0 1 ${CX + T} ${CY + RY} H${CX} A${RX} ${RY} 0 0 1 ${CX} ${CY - RY} Z`;

interface Arm {
  /** Ombro (escondido atrás da moeda), controle da curva e mão. */
  s: Pt;
  c: Pt;
  h: Pt;
  /** O braço passa na frente da moeda (mãos no queixo, braços cruzados...). */
  front?: boolean;
}

interface Pose {
  l: Arm;
  r: Arm;
  /** Qual braço desenhar primeiro (o outro fica por cima). */
  first?: 'l' | 'r';
  /** Mão livre para segurar a maleta, o café etc. Sem mão livre, o item fica no chão. */
  hold: 'l' | 'r' | null;
  sit?: boolean;
}

const POSES: Record<MascotMood, Pose> = {
  // Comemorando com os dois braços para cima.
  feliz: {
    l: { s: [54, 100], c: [34, 92], h: [30, 60] },
    r: { s: [154, 96], c: [176, 86], h: [172, 56] },
    hold: 'r',
  },
  // Braços abertos, "tcharam!".
  radiante: {
    l: { s: [54, 104], c: [36, 106], h: [22, 84] },
    r: { s: [154, 102], c: [174, 102], h: [184, 80] },
    hold: 'r',
  },
  // Um braço solto e o outro dando tchau.
  tranquilo: {
    l: { s: [54, 108], c: [38, 120], h: [42, 142] },
    r: { s: [154, 100], c: [178, 98], h: [178, 66] },
    hold: 'l',
  },
  // Coçando a cabeça e com a mão no queixo.
  confuso: {
    l: { s: [54, 96], c: [26, 82], h: [50, 50] },
    r: { s: [154, 112], c: [152, 142], h: [122, 127], front: true },
    hold: null,
  },
  // Mãozinhas juntas, nervoso.
  apreensivo: {
    l: { s: [56, 114], c: [60, 142], h: [86, 129], front: true },
    r: { s: [152, 112], c: [144, 144], h: [108, 129], front: true },
    hold: null,
  },
  // Braços cruzados.
  bravo: {
    l: { s: [56, 112], c: [68, 148], h: [130, 123], front: true },
    r: { s: [152, 110], c: [132, 150], h: [68, 125], front: true },
    first: 'r',
    hold: null,
  },
  // Sentado, braços caídos.
  triste: {
    l: { s: [54, 110], c: [40, 128], h: [46, 144] },
    r: { s: [154, 108], c: [168, 128], h: [156, 144] },
    hold: null,
    sit: true,
  },
  // Sentado, mãos na barriga, cochilando.
  esqueceu: {
    l: { s: [56, 112], c: [56, 138], h: [82, 139], front: true },
    r: { s: [152, 110], c: [152, 140], h: [116, 139], front: true },
    hold: null,
    sit: true,
  },
};

let seq = 0;

const f = (n: number) => +n.toFixed(2);
const pt = ([x, y]: Pt) => `${f(x)} ${f(y)}`;

function stops(list: [number, string, number?][]): string {
  return list
    .map(
      ([o, c, a]) =>
        `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`,
    )
    .join('');
}

function defs(p: string, m: Metal, s: ShoePal): string {
  const ball = (id: string, list: [number, string, number?][]) =>
    `<radialGradient id="${p}-${id}" cx=".36" cy=".3" r=".82">${stops(list)}</radialGradient>`;
  return `<defs>
    <radialGradient id="${p}-face" gradientUnits="userSpaceOnUse" cx="82" cy="62" r="92" fx="70" fy="48">${stops(
      [
        [0, m.hi],
        [0.2, m.light],
        [0.52, m.base],
        [0.84, m.mid],
        [1, m.dark],
      ],
    )}</radialGradient>
    <radialGradient id="${p}-inner" gradientUnits="userSpaceOnUse" cx="${CX + 7}" cy="${CY + 9}" r="${RX - 3}">${stops(
      [
        [0, m.base, 0],
        [0.8, m.base, 0],
        [1, m.deep, 0.3],
      ],
    )}</radialGradient>
    <linearGradient id="${p}-edge" gradientUnits="userSpaceOnUse" x1="${CX + RX - 18}" y1="${CY - RY}" x2="${CX + RX + T}" y2="${CY + RY * 0.4}">${stops(
      [
        [0, m.mid],
        [0.5, m.dark],
        [1, m.deep],
      ],
    )}</linearGradient>
    <linearGradient id="${p}-ringA" gradientUnits="userSpaceOnUse" x1="${CX - RX}" y1="${CY - RY}" x2="${CX + RX}" y2="${CY + RY}">${stops(
      [
        [0, m.deep, 0.55],
        [0.5, m.dark, 0.12],
        [1, m.hi, 0.95],
      ],
    )}</linearGradient>
    <linearGradient id="${p}-ringB" gradientUnits="userSpaceOnUse" x1="${CX - RX}" y1="${CY - RY}" x2="${CX + RX}" y2="${CY + RY}">${stops(
      [
        [0, m.hi, 0.95],
        [0.55, m.hi, 0.15],
        [1, m.deep, 0.4],
      ],
    )}</linearGradient>
    ${ball('ball', [
      [0, m.light],
      [0.5, m.base],
      [1, m.dark],
    ])}
    <radialGradient id="${p}-shoe" cx=".38" cy=".22" r=".75">${stops([
      [0, s.light],
      [0.45, s.base],
      [1, s.dark],
    ])}</radialGradient>
    ${ball('gold', [
      [0, '#FFF7C8'],
      [0.45, '#FFCD3C'],
      [1, '#C98A0B'],
    ])}
    ${ball('brown', [
      [0, '#C3906A'],
      [0.5, '#93603C'],
      [1, '#5A371F'],
    ])}
    ${ball('cream', [
      [0, '#FFFFFF'],
      [0.5, '#F4EBDB'],
      [1, '#CDB892'],
    ])}
    ${ball('red', [
      [0, '#FF9C86'],
      [0.5, '#E2523F'],
      [1, '#9C3424'],
    ])}
    ${ball('kraft', [
      [0, '#FBE6BE'],
      [0.55, '#E9C48A'],
      [1, '#BE8F4E'],
    ])}
    ${ball('phone', [
      [0, '#8C9A7E'],
      [0.5, '#5E6B52'],
      [1, '#36402F'],
    ])}
    <linearGradient id="${p}-sole" x1="0" y1="0" x2="0" y2="1">${stops([
      [0, '#FFFFFF'],
      [1, '#E2D3B8'],
    ])}</linearGradient>
    <linearGradient id="${p}-lens" x1="0" y1="0" x2="0" y2="1">${stops([
      [0, '#644A39'],
      [1, '#1C120C'],
    ])}</linearGradient>
    <filter id="${p}-blur" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.6"/></filter>
    <filter id="${p}-soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="1.2"/></filter>
    <clipPath id="${p}-sil"><path d="${SIL}"/></clipPath>
  </defs>`;
}

// ---------- Corpo ----------

function coin(p: string, m: Metal): string {
  // Reflexo na borda: arco da elipse deslocada, de -58° a 0°.
  const a0 = (-58 * Math.PI) / 180;
  const rim0: Pt = [CX + T + RX * Math.cos(a0), CY + RY * Math.sin(a0)];
  return [
    `<path d="${SIL}" fill="url(#${p}-edge)"/>`,
    `<path d="M${pt(rim0)} A${RX} ${RY} 0 0 1 ${CX + T + RX} ${CY}" fill="none" stroke="${m.light}" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>`,
    `<ellipse cx="${CX}" cy="${CY}" rx="${RX}" ry="${RY}" fill="url(#${p}-face)"/>`,
    // Aro em relevo: sombra por dentro em cima, luz embaixo.
    `<ellipse cx="${CX}" cy="${CY}" rx="${RX - 7}" ry="${RY - 7}" fill="url(#${p}-inner)"/>`,
    `<ellipse cx="${CX}" cy="${CY}" rx="${RX - 7}" ry="${RY - 7}" fill="none" stroke="url(#${p}-ringA)" stroke-width="2.4"/>`,
    `<ellipse cx="${CX}" cy="${CY}" rx="${RX - 4.4}" ry="${RY - 4.4}" fill="none" stroke="url(#${p}-ringB)" stroke-width="1.5"/>`,
    // Brilho de cima.
    `<ellipse cx="73" cy="50" rx="17" ry="7.5" transform="rotate(-38 73 50)" fill="#fff" opacity=".6" filter="url(#${p}-blur)"/>`,
    `<ellipse cx="64" cy="57" rx="4.4" ry="2.4" transform="rotate(-42 64 57)" fill="#fff" opacity=".9"/>`,
    // Luz rebatida embaixo.
    `<path d="M${CX - RX * 0.62} ${CY + RY * 0.78} Q${CX} ${CY + RY + 4} ${CX + RX * 0.62} ${CY + RY * 0.78}" fill="none" stroke="${m.hi}" stroke-width="2.4" opacity=".45" filter="url(#${p}-soft)"/>`,
  ].join('');
}

function tube(d: string, w: number, m: Metal): string {
  return (
    `<path d="${d}" fill="none" stroke="${m.dark}" stroke-width="${w}" stroke-linecap="round"/>` +
    `<path d="${d}" fill="none" stroke="${m.base}" stroke-width="${f(w - 3)}" stroke-linecap="round" transform="translate(-.6 -.9)"/>` +
    `<path d="${d}" fill="none" stroke="${m.light}" stroke-width="${f(w * 0.28)}" stroke-linecap="round" transform="translate(-1.5 -2)" opacity=".85"/>`
  );
}

function hand([x, y]: Pt, thumb: 1 | -1, p: string, m: Metal): string {
  const tx = x + thumb * 8.2;
  const ty = y - 5.2;
  const paint = `fill="url(#${p}-ball)" stroke="${m.dark}" stroke-width=".9" stroke-opacity=".5"`;
  return (
    `<ellipse cx="${x + 1.6}" cy="${y + 2.8}" rx="10.5" ry="9.4" fill="${m.deep}" opacity=".3" filter="url(#${p}-soft)"/>` +
    `<ellipse cx="${x}" cy="${y}" rx="10.6" ry="9.8" ${paint}/>` +
    `<ellipse cx="${f(tx)}" cy="${f(ty)}" rx="4.3" ry="5.4" transform="rotate(${thumb * 28} ${f(tx)} ${f(ty)})" ${paint}/>`
  );
}

function legs(p: string, m: Metal, s: ShoePal, sit: boolean): string {
  const sole = `fill="url(#${p}-sole)" stroke="#CDBB98" stroke-width=".8"`;
  const upper = `fill="url(#${p}-shoe)" stroke="${s.dark}" stroke-width=".9" stroke-opacity=".6"`;
  if (sit) {
    // Sentado: os tênis aparecem de frente, com o bico para a gente.
    const shoe = (x: number) => `<g transform="translate(${x} ${GROUND}) scale(1.3)">
      <ellipse cx="0" cy="-3.4" rx="13.5" ry="4.8" ${sole}/>
      <path d="M-12.5 -4.5 C-13 -19 13 -19 12.5 -4.5 C7 -2 -7 -2 -12.5 -4.5 Z" ${upper}/>
      <ellipse cx="0" cy="-7" rx="8" ry="3.8" fill="#fff" opacity=".4"/>
      <path d="M-12 -8.5 C-9 -6.5 -6 -9.5 -3 -9.5" fill="none" stroke="${s.accent}" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M-4 -14.5 h8 M-4.6 -11.5 h9.2" stroke="${s.lace}" stroke-width="1.7" stroke-linecap="round"/>
    </g>`;
    return (
      tube(`M88 156 L83 172`, 12.5, m) + tube(`M110 156 L117 172`, 12.5, m) + shoe(80) + shoe(120)
    );
  }
  // Tênis de lado, com o bico para fora (o da esquerda é espelhado).
  const shoe = (
    x: number,
    dir: 1 | -1,
  ) => `<g transform="translate(${x} ${GROUND}) scale(${dir * 1.2} 1.2)">
    <path d="M-13 -9 H12 C19 -9 20.5 0 14 0 H-11 C-16.5 0 -17 -9 -13 -9 Z" ${sole}/>
    <path d="M-15.6 -4 H19.6" stroke="#D2C09E" stroke-width=".9" opacity=".8"/>
    <path d="M-12.5 -8 C-15 -20 -8 -27.5 0 -27 C6 -26.5 9 -22 11.5 -18 C16.5 -15.5 19 -12 17.5 -8 Z" ${upper}/>
    <ellipse cx="-2.5" cy="-25.8" rx="7" ry="2.8" fill="${s.dark}"/>
    <path d="M-10.5 -12 C-4 -10.5 3 -14 9 -12" fill="none" stroke="${s.accent}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M-12.6 -11.5 C-14 -17 -12 -21.5 -8.6 -23.6" fill="none" stroke="${s.accent}" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M.6 -22.6 l5.4 2.4 M3 -19.2 l5.4 2.4 M5 -15.8 l4.6 2" stroke="${s.lace}" stroke-width="1.7" stroke-linecap="round"/>
    <ellipse cx="11.5" cy="-13" rx="5" ry="2.8" transform="rotate(25 11.5 -13)" fill="#fff" opacity=".5"/>
    <ellipse cx="-6" cy="-19" rx="3" ry="5" transform="rotate(20 -6 -19)" fill="#fff" opacity=".35"/>
  </g>`;
  return (
    tube(`M87 138 L82 156`, 12.5, m) +
    tube(`M111 138 L116 156`, 12.5, m) +
    shoe(78, -1) +
    shoe(122, 1)
  );
}

// ---------- Rosto ----------

const line = (d: string, w = 4.2, color = INK) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

function dotEye(x: number, y: number, rx = 5.4, ry = 6.8): string {
  return (
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${INK}"/>` +
    `<circle cx="${f(x + rx * 0.32)}" cy="${f(y - ry * 0.36)}" r="${f(rx * 0.4)}" fill="#fff"/>` +
    `<circle cx="${f(x - rx * 0.3)}" cy="${f(y + ry * 0.38)}" r="${f(rx * 0.18)}" fill="#fff" opacity=".85"/>`
  );
}

function starPath(outer: number, inner: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? inner : outer;
    pts.push(`${f(Math.cos(a) * r)} ${f(Math.sin(a) * r)}`);
  }
  return `M${pts.join(' L')} Z`;
}

const SPARK =
  'M0 -10 C1.2 -3 3 -1.2 10 0 C3 1.2 1.2 3 0 10 C-1.2 3 -3 1.2 -10 0 C-3 -1.2 -1.2 -3 0 -10 Z';
const HEART = 'M0 7 C-9 1 -10 -5 -6 -7.5 C-3 -9.3 0 -7 0 -4.5 C0 -7 3 -9.3 6 -7.5 C10 -5 9 1 0 7 Z';

function drop(x: number, y: number, s: number): string {
  return `M${x} ${f(y - 6 * s)} C${f(x + 2.5 * s)} ${f(y - 2.5 * s)} ${f(x + 5 * s)} ${y} ${f(x + 5 * s)} ${f(y + 2.5 * s)} A${f(5 * s)} ${f(5 * s)} 0 0 1 ${f(x - 5 * s)} ${f(y + 2.5 * s)} C${f(x - 5 * s)} ${y} ${f(x - 2.5 * s)} ${f(y - 2.5 * s)} ${x} ${f(y - 6 * s)} Z`;
}

function bigMouth(p: string, w: number, h: number): string {
  const [x, y] = MO;
  const d = `M${x - w} ${y - 3} Q${x} ${y - 4.5} ${x + w} ${y - 3} Q${f(x + w * 0.85)} ${y + h} ${x} ${y + h} Q${f(x - w * 0.85)} ${y + h} ${x - w} ${y - 3} Z`;
  return (
    `<clipPath id="${p}-mc"><path d="${d}"/></clipPath>` +
    `<path d="${d}" fill="${MOUTH}"/>` +
    `<g clip-path="url(#${p}-mc)"><ellipse cx="${x + 1}" cy="${y + h - 1}" rx="${f(w * 0.62)}" ry="${f(h * 0.42)}" fill="${TONGUE}"/></g>`
  );
}

function face(mood: MascotMood, p: string): string {
  const [lx, ly] = EL;
  const [rx, ry] = ER;
  const [mx, my] = MO;
  const cheeks = (op = 0.5) =>
    `<g filter="url(#${p}-soft)" opacity="${op}"><ellipse cx="66" cy="99" rx="7.5" ry="4.6" fill="${BLUSH}"/><ellipse cx="126" cy="99" rx="7.5" ry="4.6" fill="${BLUSH}"/></g>`;
  const blink = (svg: string) =>
    `<g class="blink" style="transform-origin:96px ${ly}px">${svg}</g>`;
  const happyEye = (x: number, y: number) =>
    line(`M${x - 7} ${y + 2.5} Q${x} ${y - 7} ${x + 7} ${y + 2.5}`);
  const sleepEye = (x: number, y: number) =>
    line(`M${x - 7} ${y - 1} Q${x} ${y + 5.5} ${x + 7} ${y - 1}`, 3.8);
  const starEye = (x: number, y: number) =>
    `<path transform="translate(${x} ${y}) rotate(-8)" d="${starPath(9.5, 4.3)}" fill="${INK}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><circle cx="${x + 2.4}" cy="${y - 2.8}" r="1.8" fill="#fff"/>`;
  const sadEye = (x: number, y: number) =>
    `<ellipse cx="${x}" cy="${y}" rx="6.2" ry="7.4" fill="${INK}"/><circle cx="${x + 2.1}" cy="${y - 2.8}" r="2.7" fill="#fff"/><circle cx="${x - 2}" cy="${y + 2.6}" r="1.3" fill="#fff"/>` +
    line(`M${x - 5} ${y + 3.8} Q${x} ${y + 8} ${x + 5} ${y + 3.8}`, 1.8, TEAR);
  const worriedBrows =
    line(`M${lx - 7} ${ly - 10} L${lx + 6} ${ly - 15}`, 3.4) +
    line(`M${rx - 6} ${ry - 15} L${rx + 7} ${ry - 10}`, 3.4);

  switch (mood) {
    case 'feliz':
      return cheeks() + happyEye(lx, ly) + happyEye(rx, ry) + bigMouth(p, 12, 14);
    case 'radiante':
      return cheeks(0.6) + starEye(lx, ly) + starEye(rx, ry) + bigMouth(p, 13, 16);
    case 'tranquilo':
      return (
        cheeks() +
        blink(dotEye(lx, ly) + dotEye(rx, ry)) +
        line(`M${mx - 8} ${my - 1} Q${mx} ${my + 8} ${mx + 8} ${my - 1}`, 3.8)
      );
    case 'confuso':
      return (
        blink(dotEye(lx, ly) + dotEye(rx, ry + 1, 4.4, 5.6)) +
        line(`M${lx - 6} ${ly - 12} L${lx + 6} ${ly - 11}`, 3.4) +
        line(`M${rx - 7} ${ry - 12} Q${rx} ${ry - 19} ${rx + 7} ${ry - 14}`, 3.4) +
        line(`M${mx - 4} ${my + 4} Q${mx + 2} ${my + 1} ${mx + 9} ${my + 3}`, 3.4)
      );
    case 'apreensivo':
      return (
        blink(dotEye(lx, ly + 1, 4.6, 5.8) + dotEye(rx, ry + 1, 4.6, 5.8)) +
        worriedBrows +
        line(`M${mx - 10} ${my + 3} q2.5 -3.4 5 0 t5 0 t5 0 t5 0`, 3.2)
      );
    case 'bravo':
      return (
        `<clipPath id="${p}-ecl"><path d="M${lx - 10} ${ly - 4} L${lx + 10} ${ly + 1.5} V${ly + 12} H${lx - 10} Z"/></clipPath>` +
        `<clipPath id="${p}-ecr"><path d="M${rx - 10} ${ry + 1.5} L${rx + 10} ${ry - 4} V${ry + 12} H${rx - 10} Z"/></clipPath>` +
        `<g clip-path="url(#${p}-ecl)">${dotEye(lx, ly + 1)}</g><g clip-path="url(#${p}-ecr)">${dotEye(rx, ry + 1)}</g>` +
        line(`M${lx - 8} ${ly - 12} L${lx + 7} ${ly - 5}`, 4) +
        line(`M${rx - 7} ${ry - 5} L${rx + 8} ${ry - 12}`, 4) +
        line(`M${mx - 8} ${my + 5} Q${mx} ${my - 2} ${mx + 8} ${my + 5}`, 3.8)
      );
    case 'triste': {
      const stream = (x: number, dir: 1 | -1) =>
        line(
          `M${x} ${ly + 8} C${x + dir * 1.5} ${ly + 16} ${x} ${ly + 24} ${x + dir * 2} ${ly + 33}`,
          3.6,
          TEAR,
        ) +
        `<path class="tear" style="animation-delay:${dir === 1 ? 0.5 : 0}s" d="${drop(x + dir * 2, ly + 38, 0.62)}" fill="${TEAR}"/>`;
      return (
        cheeks(0.35) +
        sadEye(lx, ly) +
        sadEye(rx, ry) +
        worriedBrows +
        `<path d="M${mx - 8} ${my + 7} Q${mx} ${my - 4} ${mx + 8} ${my + 7} Q${mx} ${my + 3} ${mx - 8} ${my + 7} Z" fill="${MOUTH}"/>` +
        `<g opacity=".85">${stream(lx - 4, -1)}${stream(rx + 4, 1)}</g>`
      );
    }
    case 'esqueceu':
      return (
        cheeks(0.4) +
        sleepEye(lx, ly) +
        sleepEye(rx, ry) +
        `<ellipse cx="${mx + 1}" cy="${my + 3}" rx="3.4" ry="4.2" fill="${MOUTH}"/>`
      );
  }
}

/** Efeitos em volta da cabeça (estrelinhas, interrogação, zzz...). */
function fx(mood: MascotMood): string {
  const spark = (x: number, y: number, s: number, d: number, color = '#FFC83A') =>
    `<g transform="translate(${x} ${y}) scale(${s})"><path class="twinkle" style="animation-delay:${d}s" d="${SPARK}" fill="${color}"/></g>`;
  const heart = (x: number, y: number, s: number, cls: string, broken = false) =>
    `<g transform="translate(${x} ${y}) scale(${s})"><g class="${cls}"><path d="${HEART}" fill="#FF7F72"/><ellipse cx="-4" cy="-4.5" rx="2.2" ry="1.4" fill="#fff" opacity=".7"/>${
      broken ? line('M0 -4.5 L-2.2 -1 L1.6 1.6 L-.4 6', 1.7, '#FFF4EA') : ''
    }</g></g>`;
  switch (mood) {
    case 'feliz':
      return (
        `<g class="pop">${line('M150 30 L156 19', 4.2, '#F5AE22')}${line('M161 39 L172 32', 4.2, '#F5AE22')}${line('M165 51 L177 50', 4.2, '#F5AE22')}</g>` +
        spark(34, 34, 0.75, 0.3)
      );
    case 'radiante':
      return (
        spark(30, 38, 1, 0) +
        spark(170, 30, 1.2, 0.4) +
        spark(184, 120, 0.8, 0.8) +
        spark(16, 122, 0.7, 0.6)
      );
    case 'tranquilo':
      return heart(160, 38, 0.8, 'float');
    case 'confuso':
      return `<g class="bob"><text x="150" y="44" font-family="${FONT}" font-weight="800" font-size="34" fill="#F2A33A">?</text><text x="170" y="24" font-family="${FONT}" font-weight="800" font-size="18" fill="#F2A33A" opacity=".6">?</text></g>`;
    case 'apreensivo':
      return (
        `<g class="drip"><path d="${drop(144, 56, 1)}" fill="${TEAR}"/><ellipse cx="142" cy="57" rx="1.4" ry="2.2" fill="#fff" opacity=".8"/></g>` +
        `<g class="wiggle">${line('M154 24 c8 -8 18 2 10 7 c-8 5 -18 -5 -8 -9 c10 -4 20 6 9 10 c-9 3 -15 -4 -9 -6', 2, '#9A8B7C')}</g>`
      );
    case 'bravo': {
      const puff = (x: number, y: number, d: number) =>
        `<g class="rise" style="animation-delay:${d}s"><circle cx="${x}" cy="${y}" r="6" fill="#EFE8DC"/><circle cx="${x + 6}" cy="${y - 4}" r="5" fill="#EFE8DC"/><circle cx="${x + 3}" cy="${y - 9}" r="4" fill="#EFE8DC"/></g>`;
      const veins = [0, 90, 180, 270]
        .map(
          (r) =>
            `<path transform="rotate(${r})" d="M-9 -3.5 Q-3.5 -3.5 -3.5 -9" fill="none" stroke="#F0483A" stroke-width="3.6" stroke-linecap="round"/>`,
        )
        .join('');
      return (
        `<g transform="translate(154 40)"><g class="pulse">${veins}</g></g>` +
        puff(44, 34, 0) +
        puff(142, 22, 0.6)
      );
    }
    case 'triste':
      return heart(162, 40, 0.85, 'float', true);
    case 'esqueceu': {
      const z = (x: number, y: number, size: number, d: number) =>
        `<text class="floatz" style="animation-delay:${d}s" x="${x}" y="${y}" font-family="${FONT}" font-weight="800" font-size="${size}" fill="#7C8CF0">z</text>`;
      return z(140, 44, 14, 0) + z(152, 30, 18, 0.8) + z(166, 14, 22, 1.6);
    }
  }
}

// ---------- Acessórios ----------

interface Layers {
  /** Atrás da moeda. */
  back: string;
  /** Na frente da moeda, antes dos braços. */
  front: string;
}

function headwear(look: MascotLook, p: string, m: Metal): Layers {
  switch (look.head) {
    case 'bone':
      // Boné virado para trás: a aba aparece atrás, do lado esquerdo.
      return {
        back: `<path d="M66 46 C50 33 28 27 19 35 C13 43 31 54 64 57 Z" fill="url(#${p}-cream)"/><path d="M22 41 C34 48 50 52 64 53" fill="none" stroke="#CDB892" stroke-width="1.6"/>`,
        front: `<path d="M45 60 C42 24 72 10 102 10 C134 10 160 26 158 58 C132 47 72 47 45 60 Z" fill="url(#${p}-cream)"/>
          <path d="M87 50 C87 38 111 38 111 50 Z" fill="${m.mid}"/>
          <path d="M85 48.5 H113" stroke="#E2D3B6" stroke-width="5" stroke-linecap="round"/>
          <circle cx="92" cy="48.5" r="1.1" fill="#A08B6A"/><circle cx="99" cy="48.5" r="1.1" fill="#A08B6A"/><circle cx="106" cy="48.5" r="1.1" fill="#A08B6A"/>
          <path d="M102 11 C98 21 97 31 99 40 M102 11 C82 16 68 28 62 49 M102 11 C124 16 140 29 146 47" fill="none" stroke="#D6C5A4" stroke-width="1.3"/>
          <ellipse cx="102" cy="11" rx="4.4" ry="2.5" fill="#EFE3CC"/>
          <path d="M45 60 C72 47 132 47 158 58" fill="none" stroke="#CDB892" stroke-width="2" opacity=".7"/>`,
      };
    case 'gorro': {
      const ribs = [60, 74, 88, 102, 116, 130, 144]
        .map(
          (x) =>
            `<path d="M${x} 50 C${f(x + (x - 101) * 0.1)} 30 ${f(x + (x - 101) * 0.2)} 14 ${f(101 + (x - 101) * 0.55)} 5" fill="none" stroke="#4E2F1A" stroke-width="1.6" opacity=".3"/>`,
        )
        .join('');
      const cuff = Array.from({ length: 15 }, (_, i) => {
        const x = 44 + i * 8.4;
        const top = 45 - 9 * Math.sin((Math.PI * (x - 40)) / 125);
        return `<path d="M${f(x)} ${f(top + 2)} V${f(top + 17)}" stroke="#4E2F1A" stroke-width="1.6" opacity=".28" stroke-linecap="round"/>`;
      }).join('');
      return {
        back: '',
        front: `<path d="M44 58 C38 18 68 2 101 2 C136 2 166 18 160 56 Z" fill="url(#${p}-brown)"/>${ribs}
          <path d="M40 46 C70 35 132 33 164 44 L165 64 C132 54 70 56 39 66 Z" fill="url(#${p}-brown)"/>
          <path d="M40 46 C70 35 132 33 164 44" fill="none" stroke="#D2A07A" stroke-width="2" opacity=".6"/>${cuff}`,
      };
    }
    case 'chapeu':
      return {
        back: '',
        front: `<ellipse cx="100" cy="47" rx="62" ry="13" fill="#D3BF9A"/>
          <path d="M62 47 C60 16 82 6 100 6 C120 6 142 16 140 47 Z" fill="url(#${p}-cream)"/>
          <path d="M61 36 C82 30 120 30 141 36 L141 45 C120 39 82 39 61 45 Z" fill="#8A5A3B"/>
          <path d="M38 47 C40 59 70 63 100 63 C130 63 160 59 162 47 C150 55 126 57 100 57 C74 57 50 55 38 47 Z" fill="url(#${p}-cream)"/>
          <path d="M44 51 C60 59 140 59 156 51" fill="none" stroke="#C4AE86" stroke-width="1.2" stroke-dasharray="2 2.5"/>`,
      };
    case 'coroa':
      return {
        back: '',
        front: `<path d="M66 44 L62 14 L80 28 L99 6 L118 26 L136 12 L132 44 Q99 37 66 44 Z" fill="url(#${p}-gold)"/>
          <path d="M65 36 Q99 29 133 36 L132 45 Q99 38 66 45 Z" fill="#E3A215"/>
          <circle cx="62" cy="14" r="3.4" fill="#FFE58A"/><circle cx="99" cy="6" r="3.6" fill="#FFE58A"/><circle cx="136" cy="12" r="3.4" fill="#FFE58A"/>
          <circle cx="99" cy="38" r="3.8" fill="#E8473A"/><circle cx="80" cy="40" r="2.8" fill="#3D7BE0"/><circle cx="118" cy="40" r="2.8" fill="#3D7BE0"/>
          <circle cx="98" cy="36.8" r="1.2" fill="#fff" opacity=".8"/>
          <path d="M72 38 L70 22 M99 30 L99 14" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>`,
      };
    case 'fone':
      return {
        back: `<path d="M44 92 C34 18 166 12 164 90" fill="none" stroke="#E6DAC3" stroke-width="8" stroke-linecap="round"/>
          <path d="M44 92 C34 18 166 12 164 90" fill="none" stroke="#fff" stroke-width="2.4" opacity=".75" transform="translate(-1 -2)"/>
          <path d="M72 28 C90 19 118 18 136 26" fill="none" stroke="#7A5236" stroke-width="5" stroke-linecap="round"/>`,
        front: `<ellipse cx="51" cy="94" rx="6" ry="14" fill="#7A5236"/><ellipse cx="42" cy="94" rx="10.5" ry="17" fill="url(#${p}-cream)"/><ellipse cx="39" cy="89" rx="3.4" ry="7" fill="#fff" opacity=".6"/>
          <ellipse cx="160" cy="92" rx="6" ry="14" fill="#7A5236"/><ellipse cx="168" cy="92" rx="10.5" ry="17" fill="url(#${p}-cream)"/><ellipse cx="165" cy="87" rx="3.4" ry="7" fill="#fff" opacity=".6"/>`,
      };
    case 'faixa':
      return {
        back: '',
        front: `<g clip-path="url(#${p}-sil)">
          <path d="M30 64 Q98 36 180 60" fill="none" stroke="#C9B48E" stroke-width="14" transform="translate(0 2)"/>
          <path d="M30 64 Q98 36 180 60" fill="none" stroke="#FFFDF6" stroke-width="13"/>
          <path d="M30 64 Q98 36 180 60" fill="none" stroke="#EDB43A" stroke-width="3.2"/>
          <path d="M30 59 Q98 31 180 55" fill="none" stroke="#fff" stroke-width="2" opacity=".9"/>
        </g>`,
      };
    case 'festa': {
      const cone = 'M76 44 L106 7 L126 38 Q101 49 76 44 Z';
      return {
        back: '',
        front: `<clipPath id="${p}-cone"><path d="${cone}"/></clipPath>
          <path d="${cone}" fill="#FFE7A3"/>
          <g clip-path="url(#${p}-cone)">
            <path d="M60 37 L140 15 M60 23 L140 1 M60 51 L140 29" stroke="#F59E4C" stroke-width="5"/>
            <path d="M106 7 L126 38 Q115 44 104 46 Z" fill="#B97A10" opacity=".16"/>
          </g>
          <path d="M76 44 Q101 49 126 38" fill="none" stroke="#F59E4C" stroke-width="3"/>
          <circle cx="106" cy="7" r="5.5" fill="#FF8A7A"/><circle cx="104.4" cy="5.4" r="1.8" fill="#fff" opacity=".7"/>`,
      };
    }
    default:
      return { back: '', front: '' };
  }
}

function eyewear(look: MascotLook, p: string): string {
  const [lx, ly] = EL;
  const [rx, ry] = ER;
  switch (look.eyes) {
    case 'oculos': {
      const R = 12;
      const frame = 'fill="none" stroke="#5A3A22" stroke-width="3" stroke-linecap="round"';
      return `<circle cx="${lx}" cy="${ly}" r="${R}" fill="#fff" fill-opacity=".16" stroke="#5A3A22" stroke-width="3.2"/>
        <circle cx="${rx}" cy="${ry}" r="${R}" fill="#fff" fill-opacity=".16" stroke="#5A3A22" stroke-width="3.2"/>
        <path d="M${lx + R} ${ly - 1} Q96 ${ly - 6} ${rx - R} ${ry - 1}" ${frame}/>
        <g clip-path="url(#${p}-sil)"><path d="M${lx - R} ${ly - 2} L40 ${ly - 5} M${rx + R} ${ry - 2} L170 ${ry - 6}" ${frame}/></g>
        ${line(`M${lx - 7} ${ly - 6} Q${lx - 9} ${ly - 2} ${lx - 8} ${ly + 1}`, 1.8, '#fff')}
        ${line(`M${rx - 7} ${ry - 6} Q${rx - 9} ${ry - 2} ${rx - 8} ${ry + 1}`, 1.8, '#fff')}`;
    }
    case 'escuros': {
      const lens = (x: number, y: number) =>
        `<path d="M${x - 14} ${y - 8} Q${x} ${y - 10} ${x + 14} ${y - 8} Q${x + 15} ${y + 6} ${x + 4} ${y + 9} Q${x - 12} ${y + 10} ${x - 14} ${y - 8} Z" fill="url(#${p}-lens)" stroke="#2A1A10" stroke-width="2.2" stroke-linejoin="round"/>` +
        line(`M${x - 15} ${y - 8.5} Q${x} ${y - 11} ${x + 14.5} ${y - 8.5}`, 3.4, '#2A1A10') +
        line(`M${x - 9} ${y - 3} L${x - 2} ${y - 6}`, 2.6, 'rgba(255,255,255,.55)') +
        line(`M${x + 3} ${y + 3} L${x + 7} ${y + 1}`, 1.8, 'rgba(255,255,255,.35)');
      return (
        `<g clip-path="url(#${p}-sil)">${line(`M${lx - 14} ${ly - 7} L40 ${ly - 9} M${rx + 14} ${ry - 7} L170 ${ry - 10}`, 3, '#2A1A10')}</g>` +
        line(`M${lx + 13} ${ly - 6} Q96 ${ly - 9} ${rx - 13} ${ry - 6}`, 3, '#2A1A10') +
        lens(lx, ly) +
        lens(rx, ry)
      );
    }
    case 'monoculo':
      return `<path d="M${rx + 8} ${ry + 10} C${rx + 14} ${ry + 30} ${rx + 6} ${ry + 40} ${rx + 22} ${ry + 50}" fill="none" stroke="#E3A21A" stroke-width="1.7" stroke-dasharray="2.4 1.8"/>
        <circle cx="${rx}" cy="${ry}" r="12.5" fill="#fff" fill-opacity=".18" stroke="url(#${p}-gold)" stroke-width="3.6"/>
        ${line(`M${rx - 7} ${ry - 6} Q${rx - 9} ${ry - 2} ${rx - 8} ${ry + 1}`, 1.8, '#fff')}`;
    default:
      return '';
  }
}

function neckwear(look: MascotLook, p: string): string {
  switch (look.neck) {
    case 'corrente': {
      const P0: Pt = [50, 108];
      const P1: Pt = [97, 160];
      const P2: Pt = [150, 106];
      const n = 19;
      let out = '';
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = (1 - t) ** 2 * P0[0] + 2 * t * (1 - t) * P1[0] + t * t * P2[0];
        const y = (1 - t) ** 2 * P0[1] + 2 * t * (1 - t) * P1[1] + t * t * P2[1];
        const dx = 2 * (1 - t) * (P1[0] - P0[0]) + 2 * t * (P2[0] - P1[0]);
        const dy = 2 * (1 - t) * (P1[1] - P0[1]) + 2 * t * (P2[1] - P1[1]);
        const a = f((Math.atan2(dy, dx) * 180) / Math.PI);
        out +=
          i % 2 === 0
            ? `<ellipse cx="${f(x)}" cy="${f(y)}" rx="4.6" ry="2.9" transform="rotate(${a} ${f(x)} ${f(y)})" fill="none" stroke="url(#${p}-gold)" stroke-width="2.3"/>`
            : `<ellipse cx="${f(x)}" cy="${f(y)}" rx="3.8" ry="1.5" transform="rotate(${a} ${f(x)} ${f(y)})" fill="#D39612" stroke="#FFE07A" stroke-width=".8"/>`;
      }
      return `<g filter="url(#${p}-soft)" opacity=".25"><path d="M${pt(P0)} Q${pt(P1)} ${pt(P2)}" fill="none" stroke="#7A4A08" stroke-width="5" transform="translate(1 3)"/></g>${out}`;
    }
    case 'cachecol': {
      const knit = Array.from({ length: 9 }, (_, i) => {
        const t = (i + 1) / 10;
        const x = 44 + t * 120;
        const sag = Math.sin(Math.PI * t) * 19;
        return `<path d="M${f(x)} ${f(107 + sag)} L${f(x + 3)} ${f(127 + sag)}" stroke="#4E2F1A" stroke-width="1.5" opacity=".28" stroke-linecap="round"/>`;
      }).join('');
      const fringe = [133, 137, 141, 145]
        .map((x) => line(`M${x} 176 L${x + 0.6} 184`, 2, '#93603C'))
        .join('');
      return `<path d="M44 112 C66 136 130 136 164 108 L166 128 C132 156 66 156 46 134 Z" fill="#3A2010" opacity=".18" filter="url(#${p}-soft)" transform="translate(0 3)"/>
        <path d="M42 108 C66 132 130 132 162 104 L165 124 C132 152 66 152 45 130 Z" fill="url(#${p}-brown)"/>${knit}
        <path d="M43 109 C66 133 130 133 162 105" fill="none" stroke="#D2A07A" stroke-width="1.8" opacity=".55"/>
        ${fringe}<path d="M124 134 L132 178 L148 175 L141 130 Z" fill="url(#${p}-brown)"/>
        <path d="M128 150 L144 147 M130 162 L146 159" stroke="#4E2F1A" stroke-width="1.6" opacity=".3"/>`;
    }
    case 'gravata':
      return `<path d="M82 120 L95 125 L88 134 Z M110 120 L97 125 L104 134 Z" fill="#FFFDF6" stroke="#D9CDB6" stroke-width="1" stroke-linejoin="round"/>
        <path d="M91 124 L101 124 L99.5 132 L92.5 132 Z" fill="#6A3F22"/>
        <path d="M92.5 132 L99.5 132 L106 160 L96 170 L86 160 Z" fill="url(#${p}-brown)"/>
        <path d="M89 148 L104 141 M88 158 L105 150" stroke="#D2A07A" stroke-width="2" opacity=".6"/>`;
    case 'borboleta':
      return `<path d="M96 128 L79 119 Q74 128 79 137 Z" fill="url(#${p}-red)"/><path d="M96 128 L113 119 Q118 128 113 137 Z" fill="url(#${p}-red)"/>
        <ellipse cx="96" cy="128" rx="4.4" ry="5" fill="#9C3424"/>
        <circle cx="84" cy="125" r="1.3" fill="#FFF3E0"/><circle cx="83" cy="132" r="1.3" fill="#FFF3E0"/><circle cx="108" cy="125" r="1.3" fill="#FFF3E0"/><circle cx="109" cy="132" r="1.3" fill="#FFF3E0"/>`;
    case 'medalha':
      return `<path d="M80 112 L93 140 L101 140 L90 112 Z" fill="#E0533F"/><path d="M114 112 L101 140 L93 140 L104 112 Z" fill="#3D6FD8"/>
        <circle cx="97" cy="149" r="11" fill="url(#${p}-gold)"/><circle cx="97" cy="149" r="7.6" fill="none" stroke="#C98A0B" stroke-width="1.2" opacity=".7"/>
        <path transform="translate(97 149)" d="${starPath(5.8, 2.5)}" fill="#FFF6D0"/>`;
    default:
      return '';
  }
}

type HeldKind = 'maleta' | 'sacola' | 'cafe' | 'celular';

/** Item segurado pela alça em (x, y). Devolve o desenho e quanto ele desce abaixo da mão. */
function held(kind: HeldKind, x: number, y: number, p: string): { svg: string; below: number } {
  switch (kind) {
    case 'maleta':
      return {
        below: 28,
        svg: `<path d="M${x - 6} ${y + 5} V${y - 1} Q${x} ${y - 7} ${x + 6} ${y - 1} V${y + 5}" fill="none" stroke="#4A2C18" stroke-width="3" stroke-linecap="round"/>
          <rect x="${x - 17}" y="${y + 4}" width="34" height="24" rx="5" fill="url(#${p}-brown)"/>
          <path d="M${x - 17} ${y + 12} H${x + 17}" stroke="#3A2010" stroke-width="1.6" opacity=".45"/>
          <rect x="${x - 3.5}" y="${y + 9.5}" width="7" height="5.5" rx="1.4" fill="url(#${p}-gold)"/>`,
      };
    case 'sacola':
      return {
        below: 34,
        svg: `<path d="M${x - 7} ${y + 6} Q${x} ${y - 9} ${x + 7} ${y + 6}" fill="none" stroke="#9C6E36" stroke-width="2.6" stroke-linecap="round"/>
          <path d="M${x - 15} ${y + 5} L${x + 15} ${y + 5} L${x + 17} ${y + 34} L${x - 17} ${y + 34} Z" fill="url(#${p}-kraft)"/>
          <path d="M${x - 15} ${y + 5} H${x + 15} L${x + 15.3} ${y + 9} H${x - 15.3} Z" fill="#D9AE6C"/>
          <text x="${x}" y="${y + 29}" text-anchor="middle" font-family="${FONT}" font-weight="800" font-size="16" fill="#7A4A2A">C</text>`,
      };
    case 'cafe':
      return {
        below: 14,
        svg: `<g class="rise">${line(`M${x - 2} ${y - 22} q-3 -4 0 -8 q3 -4 0 -8`, 2, '#D8CDBB')}</g>
          <path d="M${x - 9} ${y - 12} L${x + 9} ${y - 12} L${x + 7} ${y + 14} L${x - 7} ${y + 14} Z" fill="url(#${p}-cream)"/>
          <path d="M${x - 8.6} ${y - 5} L${x + 8.6} ${y - 5} L${x + 8} ${y + 6} L${x - 8} ${y + 6} Z" fill="#B07A4E"/>
          <rect x="${x - 10.5}" y="${y - 17}" width="21" height="6" rx="2.6" fill="#6E4226"/>`,
      };
    case 'celular':
      return {
        below: 14,
        svg: `<rect x="${x - 9}" y="${y - 18}" width="18" height="32" rx="4" fill="url(#${p}-phone)"/>
          <rect x="${x - 6.5}" y="${y - 15.5}" width="8.5" height="9.5" rx="2.6" fill="#2E362A"/>
          <circle cx="${x - 4}" cy="${y - 13}" r="1.6" fill="#11160F"/><circle cx="${x - 0.6}" cy="${y - 9}" r="1.6" fill="#11160F"/>
          <path d="M${x + 5} ${y - 15} V${y + 8}" stroke="#fff" stroke-width="1.4" opacity=".25" stroke-linecap="round"/>`,
      };
  }
}

function watch([x, y]: Pt, angle: number, p: string): string {
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(angle)})">
    <rect x="-3.4" y="-6.8" width="6.8" height="13.6" rx="2.4" fill="#5C3820"/>
    <circle r="5.2" fill="url(#${p}-gold)"/><circle r="3.6" fill="#FFFDF6"/>
    <path d="M0 0 V-2.4 M0 0 H1.8" stroke="${INK}" stroke-width=".9" stroke-linecap="round"/>
  </g>`;
}

function confetti(): string {
  const bits: [number, number, string, number][] = [
    [30, 40, '#FF7F72', 20],
    [168, 30, '#5B8DEF', -25],
    [22, 112, '#58C98B', 35],
    [182, 108, '#F59E4C', -15],
    [62, 14, '#A68BF0', 10],
    [140, 8, '#FF8FB8', -30],
    [186, 62, '#FFC83A', 40],
  ];
  return bits
    .map(
      ([x, y, c, r], i) =>
        `<g transform="translate(${x} ${y}) rotate(${r})"><rect class="twinkle" style="animation-delay:${i * 0.18}s" x="-4.5" y="-2" width="9" height="4" rx="1.2" fill="${c}"/></g>`,
    )
    .join('');
}

// ---------- Montagem ----------

export interface MascotOptions {
  /** Sem animação (ícones, favicon). */
  still?: boolean;
  /** 'head' mostra só a moeda e o rosto (ícones pequenos). */
  crop?: 'full' | 'head';
  /** Fundo opcional (cor) atrás do mascote, ocupando o quadro todo. */
  background?: string;
  label?: string;
}

const MOOD_LABEL: Record<MascotMood, string> = {
  radiante: 'radiante',
  feliz: 'feliz',
  tranquilo: 'tranquilo',
  confuso: 'confuso',
  esqueceu: 'cochilando',
  apreensivo: 'apreensivo',
  bravo: 'bravo',
  triste: 'triste',
};

export function mascotSvg(mood: MascotMood, look: MascotLook, opts: MascotOptions = {}): string {
  const p = `md${++seq}`;
  const headOnly = opts.crop === 'head';
  const m = METALS[look.metal] ?? METALS.ouro;
  const shoes = SHOES[look.feet] ?? SHOES.creme;
  const pose = POSES[mood] ?? POSES.tranquilo;
  const sit = !headOnly && !!pose.sit;
  const hat = headwear(look, p, m);
  const heldKind = (['maleta', 'sacola', 'cafe', 'celular'] as const).find((k) => k === look.extra);

  let back = hat.back;
  if (!headOnly && look.extra === 'confete') back = confetti() + back;
  if (!headOnly && look.extra === 'mochila') {
    back += `<path d="M30 100 C26 98 21 104 21 112 L23 140 C23 146 29 148 35 148 L60 148 L60 98 Z" fill="url(#${p}-brown)"/>
      <path d="M23 109 C23 99 33 96 45 96 L57 96 L57 112 Z" fill="#7A4A2A"/>
      <rect x="25" y="121" width="22" height="18" rx="5" fill="#A06A44"/><path d="M25 128 H47" stroke="#4E2F1A" stroke-width="1.4" opacity=".4"/>
      <rect x="36" y="107" width="6" height="5" rx="1.2" fill="url(#${p}-gold)"/>`;
  }

  const arms: string[] = [];
  const backArms: string[] = [];
  let floor = '';
  if (!headOnly) {
    const order: ('l' | 'r')[] = pose.first === 'r' ? ['r', 'l'] : ['l', 'r'];
    for (const side of order) {
      const a = pose[side];
      const group = (svg: string) =>
        `<g class="arm${side.toUpperCase()}" style="transform-origin:${a.s[0]}px ${a.s[1]}px">${svg}</g>`;
      const t = tube(`M${pt(a.s)} Q${pt(a.c)} ${pt(a.h)}`, 12, m);
      let extra = '';
      if (heldKind && pose.hold === side) extra += held(heldKind, a.h[0], a.h[1], p).svg;
      let after = '';
      if (side === 'l' && look.extra === 'relogio') {
        const dx = a.h[0] - a.c[0];
        const dy = a.h[1] - a.c[1];
        const len = Math.hypot(dx, dy) || 1;
        const w: Pt = [a.h[0] - (dx / len) * 10.5, a.h[1] - (dy / len) * 10.5];
        after = watch(w, (Math.atan2(dy, dx) * 180) / Math.PI, p);
      }
      const h = hand(a.h, side === 'l' ? 1 : -1, p, m);
      if (a.front) arms.push(group(t + extra + h + after));
      else {
        backArms.push(group(t));
        arms.push(group(extra + after + h));
      }
    }
    if (heldKind && !pose.hold) {
      const item = held(heldKind, FLOOR_X, 0, p);
      floor = `<g transform="translate(0 ${GROUND - item.below})">${item.svg}</g>`;
    }
  }

  const strap =
    !headOnly && look.extra === 'mochila'
      ? `<path d="M55 70 C63 92 63 120 57 142" fill="none" stroke="#6E4226" stroke-width="6" stroke-linecap="round"/><path d="M55 70 C63 92 63 120 57 142" fill="none" stroke="#B07A4E" stroke-width="1.2" stroke-dasharray="2 2" transform="translate(-1 -1)"/>`
      : '';

  const upper =
    back +
    backArms.join('') +
    coin(p, m) +
    face(mood, p) +
    neckwear(look, p) +
    eyewear(look, p) +
    hat.front +
    strap +
    arms.join('') +
    (headOnly ? '' : fx(mood));

  const body =
    (headOnly ? '' : legs(p, m, shoes, sit)) +
    (sit ? `<g transform="translate(0 ${SIT})">${upper}</g>` : upper);
  const shadow = headOnly
    ? ''
    : `<ellipse class="shadow" cx="${CX + 5}" cy="${GROUND + 3}" rx="${sit ? 50 : 42}" ry="6" fill="#6B4A10" opacity=".22" filter="url(#${p}-blur)"/>`;
  const viewBox = headOnly ? '33 18 140 140' : '0 0 200 200';
  const bg = opts.background
    ? `<rect x="-20" y="-20" width="240" height="240" fill="${opts.background}"/>`
    : '';
  const cls = opts.still ? 'moeda' : `moeda anim-${mood}`;
  const label = opts.label ?? `${MASCOT_NAME}, a moedinha do Contaí, ${MOOD_LABEL[mood]}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" class="${cls}" role="img" aria-label="${label}">${defs(p, m, shoes)}${bg}${shadow}${floor}<g class="bodyg">${body}</g></svg>`;
}
