// Painel: ciclos do Pomodoro (1 ciclo = 25 min), selo de sobrecarga vermelho com balão, ordem dos cartões da coluna lateral e grade "solo" sem coluna vazia.
// Teste de regressão da limpeza do site (Fase 1). Roda pelo `node run.js`; veja o README.
const { chromium } = require('playwright');
const { SITE, SAIDA, LAUNCH, CTX, HOJE, vigiar } = require('../lib');
vigiar();
const res = []; const ok = (n, c, x) => res.push([!!c, n, x === undefined ? '' : String(x)]);
const errs = [];
(async () => {
  const b = await chromium.launch(LAUNCH);
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', locale: CTX.locale, timezoneId: CTX.timezoneId });
  await ctx.clock.install({ time: HOJE });
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => errs.push(e.message));
  await pg.route(/firestore|googleapis\.com\/(?!css)|script\.google|gstatic.*firebase/, (r) => r.abort());
  await pg.goto(SITE, { waitUntil: 'load' });
  await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
  await pg.evaluate(() => { loadSample(); });
  await pg.waitForTimeout(800);
  const go = async (t) => { await pg.evaluate((t) => { ACT['tab-go']({ dataset: { v: t } }); }, t); await pg.waitForTimeout(350); };
  const txt = (s) => pg.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, s);

  // 1) ciclos do Pomodoro hoje
  await pg.evaluate(() => { const p = pmGet(); p.log.push({ d: todayISO(), at: Date.now(), min: 25, title: 'x', kind: 'focus' }); save(); });
  await go('painel');
  ok('Pomodoro: 1 ciclo hoje | 25 min', (await txt('.pmc .phead .muted')) === '1 ciclo hoje | 25 min', await txt('.pmc .phead .muted'));
  await pg.evaluate(() => { const p = pmGet(); p.log.push({ d: todayISO(), at: Date.now(), min: 25, title: 'y', kind: 'focus' }); save(); });
  await go('semana'); await go('painel');
  ok('Pomodoro: 2 ciclos hoje | 50 min', (await txt('.pmc .phead .muted')) === '2 ciclos hoje | 50 min', await txt('.pmc .phead .muted'));

  // 2) sobrecarga: capacidade mínima de 1 h com mais de 1 h de eventos hoje
  await pg.evaluate(() => { S.prefs.capH = 1; save(); });
  await go('painel');
  const over = await pg.evaluate(() => { const c = document.querySelector('.painelhead .capchip'); return c ? [c.className, c.textContent.trim(), getComputedStyle(c).color] : null; });
  ok('Selo: vermelho e com "sobrecarga" quando passa da capacidade', over && /over/.test(over[0]) && /sobrecarga/.test(over[1]), JSON.stringify(over));
  await pg.click('.painelhead .capchip'); await pg.waitForTimeout(200);
  ok('Selo: balão avisa a sobrecarga', /Sobrecarga de/.test(await txt('.hintpop') || ''), await txt('.hintpop'));
  await pg.keyboard.press('Escape');
  await pg.evaluate(() => { S.prefs.capH = 8; save(); });

  // 3) revisões pendentes entram na coluna lateral, antes da Mochila
  const rv = await pg.evaluate(() => {
    const T = todayISO();
    const l = reviewList(addISO(T, -6), T).filter((r) => !r.done && r.kind === 'rv');
    return l.length;
  });
  await go('painel');
  const side = await pg.evaluate(() => [...document.querySelectorAll('.pmside > *')].map((e) => (e.querySelector('h3') ? e.querySelector('h3').textContent.replace(/\s+/g, ' ').trim() : e.className)));
  ok('Coluna lateral: ordem Revisões (se houver) > Mochila > Contas', side.length >= 2 && (rv ? /Revisões de hoje/.test(side[0]) : /Mochila/.test(side[0])), JSON.stringify(side) + ' rv=' + rv);

  // 4) sem Mochila e sem Contas e sem revisões: o Pomodoro fica sozinho e centralizado (sem buraco ao lado)
  await pg.evaluate(() => { S.dates = S.dates || []; });
  const solo = await pg.evaluate(() => {
    // esvazia o que alimenta a coluna lateral
    S.finEvents = S.finEvents || []; 
    const orig = { rv: window.rvWidgetHTML, pack: window.packHTML, fe: window.finEvents };
    window.rvWidgetHTML = () => ''; window.packHTML = () => ''; window.finEvents = () => [];
    renderMain();
    const g = document.querySelector('.pmgrid');
    const r = [g.className, document.querySelectorAll('.pmgrid > .pmside').length, Math.round(document.querySelector('.pmc').getBoundingClientRect().width)];
    window.rvWidgetHTML = orig.rv; window.packHTML = orig.pack; window.finEvents = orig.fe;
    renderMain();
    return r;
  });
  ok('Sem cartões laterais: grade vira "solo", sem coluna vazia', /solo/.test(solo[0]) && solo[1] === 0 && solo[2] <= 650, JSON.stringify(solo));
  await b.close();
  for (const r of res) console.log((r[0] ? 'ok   ' : 'FALHA') + ' ' + r[1] + (r[2] ? '  [' + r[2] + ']' : ''));
  console.log('\nerros de página: ' + JSON.stringify(errs));
})();
