// Balão do "?" (Enter abre, Esc fecha, trocar de aba fecha, fundo no tema escuro), contadores sem zeros em Habilidades, Artigos e Lazer e Habilidades com poucos dados sem filtros.
// Teste de regressão da limpeza do site (Fase 1). Roda pelo `node run.js`; veja o README.
const { chromium } = require('playwright');
const { SITE, SAIDA, LAUNCH, CTX, HOJE, vigiar } = require('../lib');
vigiar();
const fs = require('fs'); fs.mkdirSync(SAIDA + '/f1a', { recursive: true });
const res = []; const ok = (n, c, x) => res.push([!!c, n, x === undefined ? '' : String(x)]);
const errs = [];
(async () => {
  const b = await chromium.launch(LAUNCH);
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', locale: CTX.locale, timezoneId: CTX.timezoneId });
  await ctx.clock.install({ time: HOJE });
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await pg.route(/firestore|googleapis\.com\/(?!css)|script\.google|gstatic.*firebase/, (r) => r.abort());
  await pg.goto(SITE, { waitUntil: 'load' });
  await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
  await pg.evaluate(() => { loadSample(); });
  await pg.waitForTimeout(800);
  await pg.addStyleTag({ content: '#toast,#sync{display:none!important}' });
  const tab = async (t) => { await pg.evaluate((t) => { ACT['tab-go']({ dataset: { v: t } }); }, t); await pg.waitForTimeout(350); };
  const txt = (sel) => pg.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, sel);

  await pg.evaluate(() => {
    S.skills.push(normSk({ id: uid(), name: 'Violão', status: 'pratica', practices: [{ id: uid(), date: todayISO(), min: 45 }] }));
    S.skills.push(normSk({ id: uid(), name: 'Desenho', status: 'quero' }));
    S.arts.push(normArt({ id: uid(), title: 'Artigo A', status: 'a_ler' }));
    S.arts.push(normArt({ id: uid(), title: 'Artigo B', status: 'lido', fav: true }));
    S.lazer.push(Object.assign({ id: uid(), title: 'Filme X', type: 'video', status: 'todo' }, {}));
    save();
  });
  await tab('habilidades');
  const sk = await txt('#main .toolbar .muted');
  ok('Habilidades: contadores sem zeros', sk && !/\b0 /.test(sk.replace(/\b0min\b/g, '')) && /2 habilidades/.test(sk), sk);
  ok('Habilidades com poucos dados (2): sem filtros (a regra de 6 itens da fase 1D)', (await pg.evaluate(() => document.querySelectorAll('#main .lztypes').length)) === 0);
  await pg.screenshot({ path: SAIDA + '/f1a/dados_habilidades.png', clip: { x: 240, y: 56, width: 1040, height: 200 } });
  await tab('artigos');
  const ar = await txt('#main .toolbar .muted');
  ok('Artigos: contadores sem zeros', ar === '2 artigos | 1 a ler | 1 lido | 1 favorito', ar);
  await tab('lazer');
  const lz = await txt('#main .toolbar .muted');
  ok('Lazer: contadores sem zeros', lz === '1 na fila', lz);

  // "?" por teclado (foco + Enter) em Hábitos
  await tab('habitos');
  await pg.focus('#main .toolbar .hlpb');
  await pg.keyboard.press('Enter'); await pg.waitForTimeout(200);
  ok('Teclado: Enter abre o balão', (await pg.evaluate(() => document.querySelectorAll('.hintpop').length)) === 1);
  ok('Teclado: texto do balão', (await txt('.hintpop')) === 'Pequenos o bastante para acontecer todo dia', await txt('.hintpop'));
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
  ok('Teclado: Esc fecha', (await pg.evaluate(() => document.querySelectorAll('.hintpop').length)) === 0);
  // fecha sozinho quando a aba muda (mesmo sem clique)
  await pg.click('#main .toolbar .hlpb'); await pg.waitForTimeout(150);
  await tab('links');
  ok('Trocar de aba fecha o balão', (await pg.evaluate(() => document.querySelectorAll('.hintpop').length)) === 0);

  // tema escuro
  await pg.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await pg.click('#main .toolbar .hlpb'); await pg.waitForTimeout(250);
  await pg.screenshot({ path: SAIDA + '/f1a/links_ajuda_escuro.png', clip: { x: 240, y: 56, width: 700, height: 200 } });
  // o fundo do balão é o --cad-apoio do escuro (lido do tema, não um número fixo), e é escuro
  const c = await pg.evaluate(() => { const p = document.querySelector('.hintpop'); const cs = getComputedStyle(p); const t = document.createElement('i'); t.style.background = 'var(--cad-apoio)'; document.body.appendChild(t); const apoio = getComputedStyle(t).backgroundColor; t.remove(); return [cs.backgroundColor, cs.color, apoio]; });
  ok('Escuro: balão com fundo escuro de apoio', c[0] === c[2] && (c[0].match(/\d+/g) || []).slice(0, 3).every((v) => +v < 60), c.join(' / '));
  await b.close();
  for (const r of res) console.log((r[0] ? 'ok   ' : 'FALHA') + ' ' + r[1] + (r[2] ? '  [' + r[2] + ']' : ''));
  console.log('erros de página: ' + JSON.stringify(errs));
})();
