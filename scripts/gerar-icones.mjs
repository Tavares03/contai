// Gera os ícones do app (public/icons e public/favicon.png): o Pipo espiando, com moedinhas, no fundo da marca.
// Uso: npm run icons   (precisa do Google Chrome instalado; no macOS usa também o `sips`)
//
// O modelo vem de src/app/ui/mascot/pipo3d/engine.ts: mudou o mascote, roda de novo.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const root = resolve(import.meta.dirname, '..');
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const work = mkdtempSync(join(tmpdir(), 'contai-icones-'));

try {
  // Empacota o motor 3D (TypeScript + three.js) para rodar numa página solta.
  const engine = join(work, 'engine.js');
  await build({
    entryPoints: [join(root, 'src/app/ui/mascot/pipo3d/engine.ts')],
    bundle: true,
    format: 'iife',
    globalName: 'PipoEngine',
    platform: 'browser',
    outfile: engine,
    logLevel: 'warning',
  });

  /**
   * Ícone da marca: o Pipo espiando da borda de baixo, surpreso, com as mãozinhas para cima,
   * e uma chuvinha de moedinhas que somem perto da cabeça dele. Fundo marrom-escuro da marca
   * com brilho manteiga. 'any': quadrado arredondado; 'full': fundo inteiro (área segura do Android).
   */
  const page = (kind) => `<!doctype html><html><head><meta charset="utf-8"></head>
<body style="margin:0;background:transparent"><canvas id="out" width="512" height="512"></canvas>
<script>${readFileSync(engine, 'utf8')}</script>
<script>
  const E = PipoEngine, T = E.THREE, full = ${kind === 'full'};
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(1024, 1024, false);
  const { scene, blob, floor } = E.buildScene(r); blob.visible = false; floor.visible = false;
  const cam = new T.PerspectiveCamera(30, 1, 0.1, 100);
  const pipo = new E.Pipo({ faceSize: 1024 }); pipo.reduced = true; scene.add(pipo.root);
  pipo.setMetal(E.metalSpec('ouro')); pipo.setEmotion('surpreso'); pipo.setPose('surprised'); pipo.snap();
  cam.position.set(0, 1.6, 5.6); cam.lookAt(0, 1.5, 0); cam.updateProjectionMatrix();
  r.render(scene, cam);
  const x = document.getElementById('out').getContext('2d');
  x.beginPath(); full ? x.rect(0, 0, 512, 512) : x.roundRect(0, 0, 512, 512, 112); x.clip();
  const g = x.createRadialGradient(256, 200, 10, 256, 256, 380); g.addColorStop(0, '#4A3620'); g.addColorStop(1, '#1F160D'); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  const gl = x.createRadialGradient(256, 330, 10, 256, 330, 260); gl.addColorStop(0, 'rgba(249,220,139,.34)'); gl.addColorStop(1, 'rgba(249,220,139,0)'); x.fillStyle = gl; x.fillRect(0, 0, 512, 512);
  const coin = (cx, cy, rr, t) => { x.save(); x.translate(cx, cy); x.rotate(t);
    x.fillStyle = '#C9952F'; x.beginPath(); x.arc(0, rr * 0.12, rr, 0, 7); x.fill(); x.fillStyle = '#F4C65B'; x.beginPath(); x.arc(0, 0, rr, 0, 7); x.fill();
    x.fillStyle = '#F9DC8B'; x.beginPath(); x.arc(0, 0, rr * 0.72, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.arc(-rr * 0.32, -rr * 0.32, rr * 0.16, 0, 7); x.fill(); x.restore(); };
  // no ícone de tela cheia tudo encolhe um pouco para caber na área segura (círculo do Android)
  const k = full ? 0.84 : 1, ox = 256 * (1 - k), oy = full ? 512 * (1 - k) : 0;
  x.save(); x.translate(ox, oy); x.scale(k, k);
  [[96, 70, 12, -0.3], [182, 120, 9, 0.4], [300, 58, 11, 0.2], [392, 110, 13, -0.5], [446, 46, 8, 0.1], [140, 190, 8, 0.6], [350, 186, 9, -0.2], [252, 150, 7, 0.3], [62, 150, 7, -0.1], [462, 168, 7, 0.5]]
    .forEach(([cx, cy, rr, t]) => { x.globalAlpha = Math.max(0, Math.min(1, 1 - (cy - 30) / 205)) * 0.95; coin(cx, cy, rr, t); });
  x.globalAlpha = 1;
  x.drawImage(r.domElement, -96, 120, 704, 704);
  x.restore();
  document.title = 'pronto';
</script></body></html>`;

  const shot = (kind, out) => {
    const html = join(work, `${kind}.html`);
    writeFileSync(html, page(kind));
    execFileSync(
      chrome,
      [
        '--headless=new',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--hide-scrollbars',
        '--default-background-color=00000000',
        `--user-data-dir=${join(work, 'perfil')}`,
        '--window-size=512,512',
        '--virtual-time-budget=8000',
        `--screenshot=${out}`,
        pathToFileURL(html).href,
      ],
      { stdio: 'ignore' },
    );
  };

  const masters = { any: join(work, 'any.png'), full: join(work, 'full.png') };
  shot('any', masters.any);
  shot('full', masters.full);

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
