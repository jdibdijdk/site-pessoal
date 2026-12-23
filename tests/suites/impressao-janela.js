// Janela de impressão alternativa (usada quando window.print() falha): o script embutido nela espera as fontes carregarem,
// com teto de 2,5 s, e depois imprime. O trecho é extraído do index.html e rodado numa página comum, em quatro situações.
'use strict';
const fs = require('fs');
const http = require('http');
const path = require('path');
const { RAIZ, abrirNavegador, resultados } = require('../lib');

const R = resultados('Script da janela de impressão');
const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
const m = html.match(/<script>(window\.onload=function\(\)\{var go=[^<]*?)<\\\/script><\/body><\/html>'\);/);
R.ok('o script da janela de impressão está no index.html', !!m);
if (!m) { R.resumo(); process.exit(1); }
const SNIP = m[1];
const fonte = fs.readFileSync(path.join(RAIZ, 'fonts', 'poppins-400.woff2'));
const pagina = (face, extra) => '<!DOCTYPE html><html><head><meta charset="utf-8"><style>' + face + 'body{font-family:' + (face ? 'F,' : '') + 'serif}</style></head><body><p>Texto de teste 0123456789</p>' +
  '<script>window.print=function(){window.__printAt=Math.round(performance.now())};<\/script>' + (extra || '') + '<script>' + SNIP + '<\/script></body></html>';
// carga de fonte que trava só depois do load (o load já passou, mas document.fonts.ready fica pendente)
const TRAVA = '<script>window.addEventListener("load",function(){var f=new FontFace("Z","url(/nunca.woff2)");document.fonts.add(f);f.load().catch(function(){});});<\/script>';
const conexoes = new Set();
const srv = http.createServer((req, res) => {
  const html200 = (t) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(t); };
  if (req.url === '/sem-fonte.html') return html200(pagina(''));
  if (req.url === '/lenta.html') return html200(pagina('@font-face{font-family:F;src:url(/lenta.woff2)}'));
  if (req.url === '/falha.html') return html200(pagina('@font-face{font-family:F;src:url(/inexistente.woff2)}'));
  if (req.url === '/trava.html') return html200(pagina('', TRAVA));
  if (req.url === '/lenta.woff2') return void setTimeout(() => { res.writeHead(200, { 'content-type': 'font/woff2' }); res.end(fonte); }, 1200);
  if (req.url === '/nunca.woff2') { res.writeHead(200, { 'content-type': 'font/woff2' }); res.write('wOF2'); return; } // nunca termina
  res.writeHead(404); res.end();
});
srv.on('connection', (c) => { conexoes.add(c); c.on('close', () => conexoes.delete(c)); });

(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = 'http://localhost:' + srv.address().port + '/';
  const nav = await abrirNavegador();
  // [descrição, página, mínimo ms, máximo ms]
  for (const [nome, url, min, max] of [
    ['sem fonte da web: imprime logo (400 ms)', 'sem-fonte.html', 350, 1200],
    ['fonte lenta (1,2 s): espera a fonte antes de imprimir', 'lenta.html', 1500, 2500],
    ['fonte que falha (404): imprime logo', 'falha.html', 350, 1500],
    ['carga de fonte que trava depois do load: imprime no teto (2,5 s + 0,4 s)', 'trava.html', 2800, 3800]
  ]) {
    const ctx = await nav.newContext({ serviceWorkers: 'block' });
    const pg = await ctx.newPage();
    await pg.goto(base + url, { waitUntil: 'commit' });
    await pg.waitForFunction(() => window.__printAt > 0, null, { timeout: 12000, polling: 100 }).catch(() => {});
    const t = await pg.evaluate(() => window.__printAt || null);
    R.ok(nome, t !== null && t >= min && t <= max, 'print() em ' + t + ' ms (esperado entre ' + min + ' e ' + max + ')');
    await ctx.close();
  }
  await nav.close();
  for (const c of conexoes) c.destroy();
  await new Promise((r) => srv.close(r));
  R.resumo();
})().catch((e) => { console.error('FALHA o teste parou com erro:', e); process.exit(1); });
