import { DEFAULT_LOOK, pipoSvg } from './pipo-art';

describe('pipoSvg', () => {
  it('desenha o Pipo com a animação do humor', () => {
    const svg = pipoSvg('feliz', DEFAULT_LOOK);
    expect(svg).toContain('anim-feliz');
    expect(svg.startsWith('<svg')).toBe(true);
  });

  it('cada desenho usa ids próprios para os gradientes', () => {
    const a = pipoSvg('tranquilo', DEFAULT_LOOK).match(/id="([^"]+)-body"/)![1];
    const b = pipoSvg('tranquilo', DEFAULT_LOOK).match(/id="([^"]+)-body"/)![1];
    expect(a).not.toBe(b);
  });

  it('aceita vários acessórios ao mesmo tempo', () => {
    const svg = pipoSvg('feliz', { head: 'coroa', eyes: 'escuros', neck: 'cachecol', extra: 'maleta' });
    expect(svg).toContain('data-acc="coroa"');
    expect(svg).toContain('data-acc="escuros"');
    expect(svg).toContain('data-acc="cachecol"');
    expect(svg).toContain('data-acc="maleta"');
  });

  it('sem acessório não desenha nenhum', () => {
    expect(pipoSvg('tranquilo', DEFAULT_LOOK)).not.toContain('data-acc=');
  });

  it('com saudade aparecem os zzz', () => {
    expect(pipoSvg('esqueceu', DEFAULT_LOOK)).toContain('>z</text>');
  });

  it('versão estática (ícone) não tem animação nem sombra', () => {
    const svg = pipoSvg('feliz', DEFAULT_LOOK, { still: true, crop: 'head' });
    expect(svg).not.toContain('anim-');
    expect(svg).not.toContain('class="shadow"');
  });
});
