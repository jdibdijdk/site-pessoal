// Ajudantes dos testes do site: servidor local, navegador, relógio fixo e registro de resultados.
// Os testes rodam no GitHub Actions (.github/workflows/testes.yml) e no computador: `node run.js` (veja o README).
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');
// endereço do site: o run.js sobe um servidor e passa o endereço aqui; sozinho, cada teste usa o servidor da porta 8765
const SITE = process.env.SITE_URL || 'http://localhost:8765/';
const SAIDA = process.env.SAIDA || path.join(__dirname, 'saida');
// "hoje" fixo para o resultado não depender do dia em que o teste roda (o relógio continua andando a partir daí)
const HOJE = new Date('2026-12-23T12:00:00-03:00');
// opções de contexto comuns: bloqueia o service worker (cada teste liga quando precisa), idioma e fuso do app
const CTX = { serviceWorkers: 'block', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' };
const LAUNCH = process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {};
// o que não é do site (nuvem do Google/Firebase) é cortado: o teste não depende de internet nem entra na nuvem
const EXTERNO = /firestore|googleapis\.com\/(?!css)|script\.google|gstatic.*firebase/;

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webp': 'image/webp',
  '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon'
};

// Servidor estático (pasta `dir`, em porta livre). `log` guarda os caminhos pedidos; `cair(true)` derruba as conexões
// (simula ficar sem internet de verdade); `fechar()` encerra.
async function servidor(dir) {
  dir = path.resolve(dir || RAIZ);
  const log = [];
  let caido = false;
  const conexoes = new Set();
  const srv = http.createServer((req, res) => {
    if (caido) { req.socket.destroy(); return; }
    let p;
    try { p = decodeURIComponent(req.url.split('?')[0]); } catch (e) { res.writeHead(400); res.end(); return; }
    log.push(p);
    const f = path.join(dir, p.endsWith('/') ? p + 'index.html' : p);
    if (f !== dir && !f.startsWith(dir + path.sep)) { res.writeHead(403); res.end(); return; }
    fs.readFile(f, (e, d) => {
      if (e) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); res.end('não encontrado'); return; }
      res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(d);
    });
  });
  srv.on('connection', (c) => { conexoes.add(c); c.on('close', () => conexoes.delete(c)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const porta = srv.address().port;
  return {
    url: 'http://localhost:' + porta + '/', porta, log,
    cair: (v) => { caido = !!v; },
    fechar: async () => { for (const c of conexoes) c.destroy(); await new Promise((ok) => srv.close(ok)); }
  };
}

async function abrirNavegador() {
  const { chromium } = require('playwright');
  return chromium.launch(LAUNCH);
}

// Estado normal de uma primeira visita: avisos (notificações) ainda não decididos. O Chromium sem tela que o GitHub usa vem com
// 'denied', e o app só mostra o convite para ativar os avisos quando a permissão é 'default'. Use com ctx.addInitScript.
const PERMISSAO_PADRAO = () => { try { Object.defineProperty(Notification, 'permission', { get: () => 'default', configurable: true }); } catch (e) {} };

// Contexto + página com o relógio em HOJE, idioma/fuso fixos, nuvem bloqueada e coleta de erros de página.
async function novaPagina(navegador, opcoes) {
  const ctx = await navegador.newContext(Object.assign({ viewport: { width: 1280, height: 800 } }, CTX, opcoes || {}));
  await ctx.clock.install({ time: HOJE });
  await ctx.addInitScript(PERMISSAO_PADRAO);
  const pg = await ctx.newPage();
  const erros = [];
  pg.on('pageerror', (e) => erros.push('erro de página: ' + e.message));
  pg.on('console', (m) => { if (m.type() === 'error' && !/firestore|net::ERR|Failed to load resource/i.test(m.text())) erros.push('console: ' + m.text().slice(0, 200)); });
  await pg.route(EXTERNO, (r) => r.abort());
  return { ctx, pg, erros };
}

// Abre o site, espera a abertura terminar e (por padrão) carrega os dados de exemplo.
async function abrir(pg, url, opcoes) {
  const o = Object.assign({ amostra: true, tema: null }, opcoes || {});
  await pg.goto(url || SITE, { waitUntil: 'load' });
  await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
  if (o.amostra) { await pg.evaluate(() => { loadSample(); }); await pg.waitForTimeout(800); }
  // o tema vale depois dos dados de exemplo: o app reaplica o tema que está nas preferências a cada carga
  if (o.tema) await pg.evaluate((t) => { S.prefs.theme = t; applyLook(); }, o.tema);
}

// Lista de verificações com resumo no fim: devolve o número de falhas.
function resultados(titulo) {
  const lista = [];
  return {
    ok(nome, cond, detalhe) { lista.push({ ok: !!cond, nome, detalhe: detalhe === undefined ? '' : String(detalhe) }); },
    get total() { return lista.length; },
    resumo() {
      for (const r of lista) console.log((r.ok ? 'ok   ' : 'FALHA') + ' ' + r.nome + (r.detalhe && (!r.ok || process.env.DETALHES) ? '  [' + r.detalhe + ']' : ''));
      const falhas = lista.filter((r) => !r.ok).length;
      console.log('\n' + titulo + ': ' + (lista.length - falhas) + '/' + lista.length + ' verificações ok');
      if (falhas) process.exitCode = 1;
      return falhas;
    }
  };
}

// Para os testes antigos, que só imprimem o resumo no fim: qualquer linha que comece com FALHA, ou "erros de página: [...]"
// com algo dentro, marca o teste como reprovado (código de saída 1).
function vigiar() {
  const original = console.log.bind(console);
  console.log = (...args) => {
    const t = args.map(String).join(' ');
    if (/^\s*FALHA\b/m.test(t) || /erros( de página)?:\s*\[\s*"/.test(t)) process.exitCode = 1;
    original(...args);
  };
}

// Lê as constantes do sw.js (VERSION, SHELL, FONTS, FONT_NOW…) sem rodar o service worker: executa o arquivo numa caixa
// isolada com o mínimo de peças falsas e devolve o que ele declarou no topo.
function lerSw(fonte) {
  const vm = require('vm');
  const src = fonte !== undefined ? fonte : fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8');
  const nada = () => {};
  const caixa = { URL, console, Promise, self: { addEventListener: nada, registration: { scope: 'http://localhost/', active: null }, skipWaiting: nada, clients: { claim: nada } }, location: { origin: 'http://localhost' }, caches: {}, fetch: nada, Response: function () {}, Request: function () {}, setTimeout, clearTimeout };
  // `typeof` porque versões antigas do sw.js não têm tudo (por exemplo FONTS)
  const pega = (n) => 'typeof ' + n + " !== 'undefined' ? " + n + ' : null';
  return vm.runInNewContext(src + '\n;({ ' + ['VERSION', 'CACHE', 'SHELL', 'FONTS', 'FONT_NOW', 'FONT_BASE'].map((n) => n + ': ' + pega(n)).join(', ') + ' })', caixa, { timeout: 2000 });
}

module.exports = { RAIZ, SITE, SAIDA, HOJE, CTX, LAUNCH, EXTERNO, PERMISSAO_PADRAO, servidor, abrirNavegador, novaPagina, abrir, resultados, vigiar, lerSw };
