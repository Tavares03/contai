import { normalizeLook } from '../../core/models';
import { DEFAULT_LOOK, LOOK_OPTIONS, mascotSvg, type MascotMood } from './mascot-art';

const MOODS: MascotMood[] = [
  'radiante',
  'feliz',
  'tranquilo',
  'confuso',
  'esqueceu',
  'apreensivo',
  'bravo',
  'triste',
];

describe('mascotSvg', () => {
  it('desenha a moedinha com a animação do humor', () => {
    const svg = mascotSvg('feliz', DEFAULT_LOOK);
    expect(svg).toContain('anim-feliz');
    expect(svg.startsWith('<svg')).toBe(true);
  });

  it('cada desenho usa ids próprios para os gradientes', () => {
    const a = mascotSvg('tranquilo', DEFAULT_LOOK).match(/id="([^"]+)-face"/)![1];
    const b = mascotSvg('tranquilo', DEFAULT_LOOK).match(/id="([^"]+)-face"/)![1];
    expect(a).not.toBe(b);
  });

  it('desenha todos os humores com todos os acessórios sem quebrar', () => {
    for (const mood of MOODS) {
      for (const slot of Object.keys(LOOK_OPTIONS) as (keyof typeof LOOK_OPTIONS)[]) {
        for (const o of LOOK_OPTIONS[slot]) {
          const svg = mascotSvg(mood, { ...DEFAULT_LOOK, [slot]: o.id });
          expect(svg).not.toContain('undefined');
          expect(svg).not.toContain('NaN');
        }
      }
    }
  });

  it('sem acessório não desenha nenhum item', () => {
    const svg = mascotSvg('tranquilo', DEFAULT_LOOK);
    for (const used of ['lens', 'gold', 'brown', 'cream', 'red', 'kraft', 'phone']) {
      expect(svg).not.toMatch(new RegExp(`url\\(#[^)]+-${used}\\)`));
    }
  });

  it('sem mão livre, a maleta fica no chão', () => {
    const svg = mascotSvg('bravo', { ...DEFAULT_LOOK, extra: 'maleta' });
    expect(svg).toMatch(/<g transform="translate\(0 160\)">/);
  });

  it('cochilando aparecem os zzz', () => {
    expect(mascotSvg('esqueceu', DEFAULT_LOOK)).toContain('>z</text>');
  });

  it('versão estática (ícone) não tem animação nem sombra', () => {
    const svg = mascotSvg('feliz', DEFAULT_LOOK, { still: true, crop: 'head' });
    expect(svg).not.toContain('anim-');
    expect(svg).not.toContain('class="shadow"');
    expect(svg).not.toContain('armL');
  });

  it('o metal muda a cor da moeda', () => {
    expect(mascotSvg('feliz', { ...DEFAULT_LOOK, metal: 'prata' })).toContain('#DDE2EA');
  });
});

describe('normalizeLook', () => {
  it('troca o que não existe pelo padrão e mantém o resto', () => {
    expect(
      normalizeLook({ head: 'coroa', eyes: 'laser', neck: 'gravata', extra: 'confete' }),
    ).toEqual({
      ...DEFAULT_LOOK,
      head: 'coroa',
      neck: 'gravata',
      extra: 'confete',
    });
  });

  it('sem nada salvo, devolve o padrão', () => {
    expect(normalizeLook(undefined)).toEqual(DEFAULT_LOOK);
  });
});
