// Gera os ícones do app (public/icons e public/favicon.png) a partir do desenho do mascote.
// Uso: npm run icons   (precisa do Google Chrome instalado; no macOS usa também o `sips`)
//
// O desenho vem de src/app/ui/mascot/mascot-art.ts: trocou o mascote, roda de novo.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const root = resolve(import.meta.dirname, '..');
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const work = mkdtempSync(join(tmpdir(), 'contai-icones-'));

try {
  // Compila o desenho (TypeScript) para poder importar aqui.
  const art = join(work, 'art.mjs');
  await build({
    entryPoints: [join(root, 'src/app/ui/mascot/mascot-art.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: art,
    logLevel: 'warning',
  });
  const { mascotSvg, DEFAULT_LOOK } = await import(pathToFileURL(art).href);

  const BG = '#F7E08A';
  const spark = (x, y, s, fill) =>
    `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -10 C1.2 -3 3 -1.2 10 0 C3 1.2 1.2 3 0 10 C-1.2 3 -3 1.2 -10 0 C-3 -1.2 -1.2 -3 0 -10 Z" fill="${fill}"/>`;
  const coin = (x, y, size) =>
    mascotSvg('feliz', DEFAULT_LOOK, { still: true, crop: 'head', label: 'Contaí' }).replace(
      '<svg ',
      `<svg x="${x}" y="${y}" width="${size}" height="${size}" `,
    );

  /** 'any': quadrado arredondado com brilhos; 'full': fundo inteiro e moeda menor (área segura do Android). */
  const icon = (kind) => {
    const full = kind === 'full';
    const bg = full
      ? `<rect width="100" height="100" fill="${BG}"/>`
      : `<rect width="100" height="100" rx="22" fill="${BG}"/>`;
    const sparks = full
      ? spark(22, 24, 0.5, '#FFF8DA') + spark(80, 76, 0.42, '#E8B83A')
      : spark(14, 16, 0.62, '#FFF8DA') +
        spark(87, 14, 0.5, '#E8B83A') +
        spark(88, 86, 0.55, '#FFF8DA') +
        spark(12, 84, 0.4, '#E8B83A');
    const art = full ? coin(17, 17, 66) : coin(7, 9, 86);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="512" height="512">${bg}${sparks}${art}</svg>`;
  };

  const shot = (svg, out) => {
    const html = join(work, 'icon.html');
    writeFileSync(html, `<html><body style="margin:0;background:transparent">${svg}</body></html>`);
    execFileSync(
      chrome,
      [
        '--headless=new',
        '--disable-gpu',
        '--hide-scrollbars',
        '--default-background-color=00000000',
        '--window-size=512,512',
        `--screenshot=${out}`,
        pathToFileURL(html).href,
      ],
      { stdio: 'ignore' },
    );
  };

  const masters = { any: join(work, 'any.png'), full: join(work, 'full.png') };
  shot(icon('any'), masters.any);
  shot(icon('full'), masters.full);

  const targets = [
    ...[72, 96, 128, 144, 152, 192, 384, 512].map((n) => [
      'any',
      n,
      `public/icons/icon-${n}x${n}.png`,
    ]),
    ['full', 192, 'public/icons/maskable-192x192.png'],
    ['full', 512, 'public/icons/maskable-512x512.png'],
    ['full', 180, 'public/icons/apple-touch-icon.png'],
    ['any', 48, 'public/favicon.png'],
  ];
  for (const [kind, n, out] of targets) {
    execFileSync('sips', ['-z', String(n), String(n), masters[kind], '--out', join(root, out)], {
      stdio: 'ignore',
    });
    console.log(`ok  ${out}`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
