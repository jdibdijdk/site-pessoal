// Menu "⋯": fecha ao rolar, redimensionar ou apertar Tab sem roubar o foco; linha alta mantém ▶ e ⋯ no topo; mesma linha enxuta em Painel › Tarefas de hoje e Semana › Dia.
// Teste de regressão da limpeza do site (Fase 1). Roda pelo `node run.js`; veja o README.
const { chromium } = require('playwright');
const { SITE, SAIDA, LAUNCH, CTX, HOJE, vigiar } = require('../lib');
vigiar();
const fs = require('fs'); fs.mkdirSync(SAIDA + '/f1c', { recursive: true });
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
  await pg.addStyleTag({ content: '#toast,#sync{display:none!important}' });
  const go = async (t) => { await pg.evaluate((t) => { ACT['tab-go']({ dataset: { v: t } }); }, t); await pg.waitForTimeout(350); };
  const act = () => pg.evaluate(() => { const a = document.activeElement; return a ? (a.dataset.a || a.tagName) + (a.dataset.mk ? ':' + a.dataset.mk : '') : null; });

  await go('tarefas');
  // 1) rolar a página com o menu aberto fecha o menu sem roubar o foco nem mexer na posição
  await pg.evaluate(() => { document.body.style.minHeight = '3000px'; });
  await pg.click('.mnub[data-mk="tk"]'); await pg.waitForTimeout(150);
  await pg.evaluate(() => document.getElementById('tcatSel').focus());
  await pg.evaluate(() => window.scrollTo(0, 240)); await pg.waitForTimeout(200);
  const sc = await pg.evaluate(() => [scrollY, !!document.querySelector('.mnupop'), document.activeElement && document.activeElement.id]);
  ok('Rolar a página fecha o menu e não rouba o foco nem faz a tela pular', sc[0] === 240 && sc[1] === false && sc[2] === 'tcatSel', JSON.stringify(sc));
  await pg.evaluate(() => window.scrollTo(0, 0));
  // 2) redimensionar com o menu aberto: fecha sem roubar o foco
  await pg.click('.mnub[data-mk="tk"]'); await pg.waitForTimeout(150);
  await pg.evaluate(() => document.getElementById('tcatSel').focus());
  await pg.setViewportSize({ width: 1180, height: 800 }); await pg.waitForTimeout(250);
  const rz = await pg.evaluate(() => [!!document.querySelector('.mnupop'), document.activeElement && document.activeElement.id]);
  ok('Redimensionar a janela fecha o menu sem roubar o foco', rz[0] === false && rz[1] === 'tcatSel', JSON.stringify(rz));
  await pg.setViewportSize({ width: 1280, height: 800 }); await pg.waitForTimeout(200);

  // 3) Tab / Shift+Tab: o foco continua a partir do botão do menu
  await pg.focus('.mnub[data-mk="tk"]'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(150);
  await pg.keyboard.press('Tab'); await pg.waitForTimeout(150);
  const t1 = [await act(), await pg.evaluate(() => !!document.querySelector('.mnupop'))];
  ok('Tab no menu: fecha e o foco segue para o próximo botão (Nova tarefa)', t1[0] === 'task-new' && t1[1] === false, JSON.stringify(t1));
  await pg.focus('.mnub[data-mk="tk"]'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(150);
  await pg.keyboard.press('Shift+Tab'); await pg.waitForTimeout(150);
  const t2 = [await act(), await pg.evaluate(() => !!document.querySelector('.mnupop'))];
  ok('Shift+Tab no menu: fecha e o foco vai para o elemento anterior ao botão', t2[1] === false && t2[0] !== 'menu-toggle' && t2[0] !== 'BODY', JSON.stringify(t2));

  // 4) linha com a caixa de subtarefas aberta: ▶ e ⋯ continuam alinhados ao topo
  const id = await pg.evaluate(() => document.querySelector('#main .trow:not(.done) .mnub').dataset.id);
  await pg.evaluate((id) => { UI.tsubOpen[id] = true; renderMain(); }, id);
  await pg.waitForTimeout(250);
  const al = await pg.evaluate((id) => { const r = document.querySelector('#main .trow:not(.done) .mnub[data-id="' + id + '"]').closest('.trow'), t = r.querySelector('.tact').getBoundingClientRect(), rr = r.getBoundingClientRect(); return { rowH: Math.round(rr.height), off: Math.round(t.top - rr.top) }; }, id);
  ok('Linha alta (caixa de subtarefas aberta): ▶ e ⋯ ficam no topo', al.off <= 14 && al.rowH > 130, JSON.stringify(al));
  await pg.screenshot({ path: SAIDA + '/f1c/tarefa_subs.png', clip: { x: 240, y: 130, width: 1040, height: 330 } });
  await pg.evaluate((id) => { UI.tsubOpen[id] = false; renderMain(); }, id);

  // 5) Painel: tarefas de hoje usam a mesma linha enxuta
  await pg.evaluate(() => { const t = S.tasks.filter((x) => !x.done).slice(0, 2); t.forEach((x) => { x.deadline = todayISO(); x.deadlineTime = ''; }); save(); });
  await go('painel');
  const pn = await pg.evaluate(() => { const rs = [...document.querySelectorAll('.painel .trow')]; return { n: rs.length, foco: rs.filter((r) => r.querySelector('.tfoco')).length, mnub: rs.filter((r) => r.querySelector('.mnub')).length, trail: document.querySelectorAll('.painel .trow .trail').length, h: rs.map((r) => Math.round(r.getBoundingClientRect().height)) }; });
  ok('Painel › Tarefas de hoje: linha enxuta com ▶ Foco e ⋯', pn.n >= 2 && pn.foco === pn.n && pn.mnub === pn.n && pn.trail === 0, JSON.stringify(pn));
  await pg.evaluate(() => { document.querySelector('.painel .trow').scrollIntoView({ block: 'center' }); });
  await pg.waitForTimeout(200);
  await pg.screenshot({ path: SAIDA + '/f1c/painel_tarefas.png' });
  // o menu dentro do Painel funciona (Adiar remove a tarefa da lista de hoje)
  const before = pn.n;
  await pg.click('.painel .trow .mnub'); await pg.waitForTimeout(150);
  await pg.click('.mnupop .mnu-row:has-text("Adiar para amanhã")'); await pg.waitForTimeout(350);
  const after = await pg.evaluate(() => document.querySelectorAll('.painel .trow').length);
  ok('Painel: "Adiar para amanhã" tira a tarefa da lista de hoje', after === before - 1, before + ' → ' + after);

  // 6) Semana › Dia: "Prazos do dia" com a linha enxuta
  await go('semana');
  await pg.click('[data-a="wk-view-set"][data-v="dia"]'); await pg.waitForTimeout(350);
  const dv = await pg.evaluate(() => { const rs = [...document.querySelectorAll('#main .trow')].filter((r) => r.querySelector('.ttl[data-a="task-view"]')); return { n: rs.length, mnub: rs.filter((r) => r.querySelector('.mnub')).length }; });
  ok('Semana › Dia: prazos do dia com ⋯', dv.n >= 1 && dv.mnub === dv.n, JSON.stringify(dv));
  await pg.screenshot({ path: SAIDA + '/f1c/semana_dia.png', clip: { x: 240, y: 56, width: 1040, height: 700 } });

  await b.close();
  const bad = res.filter((r) => !r[0]);
  for (const r of res) console.log((r[0] ? 'ok   ' : 'FALHA') + ' ' + r[1] + (r[2] ? '  [' + r[2] + ']' : ''));
  console.log('\n' + (res.length - bad.length) + '/' + res.length + ' verificações ok; erros de página: ' + JSON.stringify(errs));
})();
