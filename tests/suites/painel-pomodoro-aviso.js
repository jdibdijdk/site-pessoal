// Painel: sem a faixa "Carga de hoje", aviso de notificações só uma vez, Pomodoro compacto (campos do foco nos detalhes, linha "Em foco", cronômetro correndo).
// Teste de regressão da limpeza do site (Fase 1). Roda pelo `node run.js`; veja o README.
const { chromium } = require('playwright');
const { SITE, SAIDA, LAUNCH, CTX, HOJE, PERMISSAO_PADRAO, vigiar } = require('../lib');
vigiar();
const fs = require('fs');
const out = process.argv[2] || SAIDA + '/f1b';
fs.mkdirSync(out, { recursive: true });
const res = []; const ok = (n, c, x) => res.push([!!c, n, x === undefined ? '' : String(x)]);
const errs = [];

async function boot(pg, sample) {
  await pg.route(/firestore|googleapis\.com\/(?!css)|script\.google|gstatic.*firebase/, (r) => r.abort());
  await pg.goto(SITE, { waitUntil: 'load' });
  await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
  if (sample) await pg.evaluate(() => { loadSample(); });
  await pg.waitForTimeout(900);
  await pg.addStyleTag({ content: '#toast,#sync{display:none!important}' });
}
const tab = async (pg, t) => { await pg.evaluate((t) => { ACT['tab-go']({ dataset: { v: t } }); }, t); await pg.waitForTimeout(400); };
const txt = (pg, sel) => pg.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, sel);
const cnt = (pg, sel) => pg.evaluate((s) => document.querySelectorAll(s).length, sel);
const hgt = (pg, sel) => pg.evaluate((s) => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().height) : -1; }, sel);

(async () => {
  const b = await chromium.launch(LAUNCH);

  // ------------------------------------------------ desktop
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block', locale: CTX.locale, timezoneId: CTX.timezoneId });
    await ctx.clock.install({ time: HOJE });
    await ctx.addInitScript(PERMISSAO_PADRAO);
    const pg = await ctx.newPage();
    pg.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    await boot(pg, true);
    await tab(pg, 'painel');
    ok('Painel: sem a faixa Carga de hoje', (await cnt(pg, '.capbar')) === 0);
    const chip = await txt(pg, '.painelhead .capchip');
    ok('Painel: selo no título', /^\d+(h\d*|min) de \d+h/.test(chip || ''), chip);
    await pg.click('.painelhead .capchip'); await pg.waitForTimeout(200);
    const tip = await txt(pg, '.hintpop');
    ok('Painel: selo abre a divisão da carga', /eventos .* tarefas .* revisões .* Disponível/.test(tip || ''), tip);
    await pg.keyboard.press('Escape');
    ok('Painel: card de avisos aparece na 1ª visita', (await cnt(pg, '.ncask')) === 1);
    await tab(pg, 'semana'); await tab(pg, 'painel');
    ok('Painel: card de avisos continua na mesma visita', (await cnt(pg, '.ncask')) === 1);
    ok('Painel: sem cartão vazio de revisões', (await cnt(pg, '.gmc')) === 0);
    const pmh = await hgt(pg, '.pmc');
    ok('Pomodoro: altura <= 440 px (antes 601)', pmh > 0 && pmh <= 440, pmh);
    ok('Pomodoro: detalhes recolhidos', (await pg.evaluate(() => document.querySelector('.pmmore').open)) === false);
    ok('Pomodoro: campos do foco dentro dos detalhes', (await cnt(pg, '.pmmore select[data-pm="task"], .pmmore .pmsubs, .pmmore [data-pmc]')) >= 6, await cnt(pg, '.pmmore select[data-pm="task"], .pmmore .pmsubs, .pmmore [data-pmc]'));
    ok('Pomodoro: botões Iniciar/Reiniciar/Pular visíveis', (await cnt(pg, '.pmc .pmbtns > button')) === 3);
    ok('Pomodoro: sem linha Em foco sem tarefa', (await cnt(pg, '.pmfocus')) === 0);
    ok('Painel: coluna lateral ao lado do Pomodoro', (await cnt(pg, '.pmgrid > .pmside')) === 1 || (await cnt(pg, '.pmgrid.solo')) === 1);
    await pg.screenshot({ path: out + '/painel.png', clip: { x: 240, y: 56, width: 1040, height: 640 } });

    // foco numa tarefa: aparece "Em foco"
    const tid = await pg.evaluate(() => S.tasks.find((t) => !t.done).id);
    await pg.evaluate((id) => { ACT['task-focus']({ dataset: { id } }); }, tid);
    await pg.waitForTimeout(400);
    const ft = await txt(pg, '.pmfocus');
    ok('Pomodoro: linha Em foco mostra a tarefa', /^Em foco: .+/.test(ft || ''), ft);
    // abrir os detalhes e mexer não fecha
    await pg.click('.pmmore summary'); await pg.waitForTimeout(150);
    ok('Pomodoro: abre os detalhes', (await pg.evaluate(() => document.querySelector('.pmmore').open)) === true);
    await pg.fill('#pmSubNew', 'Subtarefa de teste'); await pg.click('[data-a="pm-addsub"]'); await pg.waitForTimeout(400);
    ok('Pomodoro: continua aberto depois de adicionar subtarefa', (await pg.evaluate(() => document.querySelector('.pmmore').open)) === true);
    ok('Pomodoro: contador da subtarefa no resumo', /Foco, subtarefas e tempos\s*0\/1/.test(await txt(pg, '.pmmore summary') || ''), await txt(pg, '.pmmore summary'));
    await pg.screenshot({ path: out + '/painel_aberto.png', clip: { x: 240, y: 56, width: 1040, height: 800 } });
    await pg.click('.pmmore summary'); await pg.waitForTimeout(150);

    // iniciar o timer continua funcionando
    await pg.click('[data-a="pm-toggle"]');
    await pg.waitForFunction(() => { const e = document.querySelector('#pmTime'); return e && e.textContent.trim() !== '25:00'; }, null, { timeout: 4000 }).catch(() => {});
    const t1 = await txt(pg, '#pmTime');
    ok('Pomodoro: cronômetro corre', t1 && t1 !== '25:00', t1);
    await pg.click('[data-a="pm-toggle"]');

    // Tarefas
    await tab(pg, 'tarefas');
    ok('Tarefas: sem a faixa Carga de hoje', (await cnt(pg, '.capbar')) === 0);
    const tc = await txt(pg, '#main .toolbar .capchip');
    ok('Tarefas: selo "Hoje: …"', /^Hoje: /.test(tc || ''), tc);
    await pg.screenshot({ path: out + '/tarefas.png', clip: { x: 240, y: 56, width: 1040, height: 220 } });
    await ctx.close();
  }

  // ------------------------------------------------ o convite de avisos aparece uma única vez neste aparelho
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', locale: CTX.locale, timezoneId: CTX.timezoneId });
    await ctx.clock.install({ time: HOJE });
    await ctx.addInitScript(PERMISSAO_PADRAO);
    const pg = await ctx.newPage();
    pg.on('pageerror', (e) => errs.push('pageerror2: ' + e.message));
    await boot(pg, true);
    await tab(pg, 'painel');
    const a1 = await cnt(pg, '.ncask');
    const perm = await pg.evaluate(() => Notification.permission);
    await pg.waitForTimeout(500);
    await pg.reload({ waitUntil: 'load' });
    await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
    await pg.waitForTimeout(700);
    await tab(pg, 'painel');
    const a2 = await cnt(pg, '.ncask');
    ok('Avisos: 1ª visita mostra o convite (permissão=' + perm + ')', a1 === 1, a1);
    ok('Avisos: na visita seguinte some do Painel', a2 === 0, a2);
    await pg.click('#btnBell').catch(() => {});
    await pg.waitForTimeout(400);
    ok('Avisos: continua no sino', (await cnt(pg, '#modal .ncon')) === 1);
    await ctx.close();
  }

  // ------------------------------------------------ celular
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: 'block', locale: CTX.locale, timezoneId: CTX.timezoneId, isMobile: true, hasTouch: true });
    await ctx.clock.install({ time: HOJE });
    await ctx.addInitScript(PERMISSAO_PADRAO);
    const pg = await ctx.newPage();
    pg.on('pageerror', (e) => errs.push('pageerror3: ' + e.message));
    await boot(pg, true);
    await tab(pg, 'painel');
    const r = await pg.evaluate(() => { const e = document.querySelector('#pmTime'); const b = document.querySelector('.pmbtns'); return [Math.round(e.getBoundingClientRect().bottom), Math.round(b.getBoundingClientRect().bottom), innerHeight, Math.round(document.querySelector('.pmc').getBoundingClientRect().bottom)]; });
    ok('Celular: cronômetro e botões na 1ª tela', r[0] < r[2] && r[1] < r[2], JSON.stringify(r));
    ok('Celular: Pomodoro termina antes de y = 760 (antes 979)', r[3] <= 760, r[3]);
    await pg.screenshot({ path: out + '/m_painel.png' });
    await pg.evaluate(() => window.scrollTo(0, 600)); await pg.waitForTimeout(300);
    await pg.screenshot({ path: out + '/m_painel2.png' });
    await tab(pg, 'tarefas');
    await pg.screenshot({ path: out + '/m_tarefas.png' });
    await ctx.close();
  }

  // ------------------------------------------------ escuro
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', locale: CTX.locale, timezoneId: CTX.timezoneId });
    await ctx.clock.install({ time: HOJE });
    await ctx.addInitScript(PERMISSAO_PADRAO);
    const pg = await ctx.newPage();
    pg.on('pageerror', (e) => errs.push('pageerror4: ' + e.message));
    await boot(pg, true);
    await tab(pg, 'painel');
    await pg.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
    await pg.waitForTimeout(250);
    await pg.screenshot({ path: out + '/painel_escuro.png', clip: { x: 240, y: 56, width: 1040, height: 640 } });
    await ctx.close();
  }

  await b.close();
  const bad = res.filter((r) => !r[0]);
  for (const r of res) console.log((r[0] ? 'ok   ' : 'FALHA') + ' ' + r[1] + (r[2] ? '  [' + r[2] + ']' : ''));
  console.log('\n' + (res.length - bad.length) + '/' + res.length + ' verificações ok; erros de página: ' + JSON.stringify(errs));
})();
