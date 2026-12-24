// Menu "⋯" da Semana, de Tarefas e de Finanças (ferramentas fora da barra, teclado e foco) e linha de tarefa enxuta (até ~125 px no computador).
// Teste de regressão da limpeza do site (Fase 1). Roda pelo `node run.js`; veja o README.
const { chromium } = require('playwright');
const { SITE, SAIDA, LAUNCH, CTX, HOJE, vigiar } = require('../lib');
vigiar();
const fs = require('fs');
const out = process.argv[2] || SAIDA + '/f1c';
fs.mkdirSync(out, { recursive: true });
const res = []; const ok = (n, c, x) => res.push([!!c, n, x === undefined ? '' : String(x)]);
const errs = [];

async function boot(browser, vw, vh, mobile) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1, serviceWorkers: 'block', locale: CTX.locale, timezoneId: CTX.timezoneId, isMobile: !!mobile, hasTouch: !!mobile });
  await ctx.clock.install({ time: HOJE });
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => errs.push('[' + vw + '] ' + e.message));
  await pg.route(/firestore|googleapis\.com\/(?!css)|script\.google|gstatic.*firebase/, (r) => r.abort());
  await pg.goto(SITE, { waitUntil: 'load' });
  await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
  await pg.evaluate(() => { loadSample(); });
  await pg.waitForTimeout(800);
  await pg.addStyleTag({ content: '#toast,#sync{display:none!important}' });
  return { ctx, pg };
}
const tab = async (pg, t) => { await pg.evaluate((t) => { ACT['tab-go']({ dataset: { v: t } }); }, t); await pg.waitForTimeout(350); };
const cnt = (pg, sel) => pg.evaluate((s) => document.querySelectorAll(s).length, sel);
const txt = (pg, sel) => pg.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, sel);
const rows = (pg) => pg.evaluate(() => [...document.querySelectorAll('.mnupop .mnu-row')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
const modalOpen = (pg) => pg.evaluate(() => { const m = document.querySelector('#modal'); return !!m && !m.hidden; });
const closeAll = async (pg) => { await pg.evaluate(() => { closeModal(); }); await pg.waitForTimeout(150); };
const popOpen = (pg) => cnt(pg, '.mnupop');
const openMenu = async (pg, sel) => { await pg.click(sel); await pg.waitForTimeout(160); };

(async () => {
  const b = await chromium.launch(LAUNCH);

  // ========================================================== desktop
  {
    const { ctx, pg } = await boot(b, 1280, 800);

    // ---------------- Semana
    await tab(pg, 'semana');
    await pg.evaluate(() => { UI.wkDrawer = false; renderMain(); });
    const wkBtns = await pg.evaluate(() => [...document.querySelectorAll('#main .toolbar .wnav > button.btn:not(.mnub)')].map((b) => b.textContent.replace(/\s+/g, ' ').trim()));
    ok('Semana: só Hoje e Pendentes ficam visíveis', wkBtns.length === 2 && /^Hoje$/.test(wkBtns[0]) && /Pendentes/.test(wkBtns[1]), JSON.stringify(wkBtns));
    ok('Semana: sem Repetir semana / Ferramentas / Blocos soltos na barra', (await cnt(pg, '#main .toolbar [data-a="wk-repeat"], #main .toolbar [data-a="wk-tools"], #main .toolbar [data-a="wk-drawer"]')) === 0);
    const tops = await pg.evaluate(() => [...document.querySelectorAll('#main .toolbar .wnav > button')].map((b) => Math.round(b.getBoundingClientRect().top)));
    ok('Semana: botões da barra numa linha só (1280 px)', Math.max(...tops) - Math.min(...tops) <= 8, JSON.stringify(tops));
    await pg.screenshot({ path: out + '/semana.png', clip: { x: 240, y: 56, width: 1040, height: 200 } });

    await openMenu(pg, '.mnub[data-mk="wk"]');
    let r = await rows(pg);
    ok('Semana: menu abre com as 6 ações', r.length === 6 && /Repetir semana/.test(r[0]) && /Blocos soltos/.test(r[1]) && /Inserção rápida/.test(r[2]) && /Em lote/.test(r[5]), JSON.stringify(r));
    ok('Semana: separador entre as ações da semana e as ferramentas', (await cnt(pg, '.mnupop .mnu-sep')) === 1);
    ok('Semana: botão marcado como aberto (aria-expanded)', (await pg.getAttribute('.mnub[data-mk="wk"]', 'aria-expanded')) === 'true');
    await pg.screenshot({ path: out + '/semana_menu.png', clip: { x: 240, y: 56, width: 1040, height: 420 } });
    await pg.click('.mnub[data-mk="wk"]'); await pg.waitForTimeout(120);
    ok('Semana: tocar de novo no ⋯ fecha o menu', (await popOpen(pg)) === 0);
    await openMenu(pg, '.mnub[data-mk="wk"]');
    await pg.click('#main .toolbar .wlabel b'); await pg.waitForTimeout(120);
    ok('Semana: clique fora fecha o menu', (await popOpen(pg)) === 0);
    await openMenu(pg, '.mnub[data-mk="wk"]');
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(100);
    ok('Semana: Esc fecha e devolve o foco ao ⋯', (await popOpen(pg)) === 0 && (await pg.evaluate(() => document.activeElement && document.activeElement.dataset.mk)) === 'wk');
    // teclado: Enter abre com a 1ª linha em foco; setas percorrem; Esc fecha
    await pg.focus('.mnub[data-mk="wk"]'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(150);
    const f1 = await pg.evaluate(() => document.activeElement.textContent.replace(/\s+/g, ' ').trim());
    await pg.keyboard.press('ArrowDown'); const f2 = await pg.evaluate(() => document.activeElement.textContent.replace(/\s+/g, ' ').trim());
    await pg.keyboard.press('End'); const f3 = await pg.evaluate(() => document.activeElement.textContent.replace(/\s+/g, ' ').trim());
    await pg.keyboard.press('ArrowDown'); const f4 = await pg.evaluate(() => document.activeElement.textContent.replace(/\s+/g, ' ').trim());
    ok('Semana: teclado (Enter abre na 1ª linha, setas, End, volta ao início)', /Repetir/.test(f1) && /Blocos/.test(f2) && /Em lote/.test(f3) && /Repetir/.test(f4), [f1, f2, f3, f4].join(' / '));
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(100);

    // Blocos soltos (alternância com marca)
    await openMenu(pg, '.mnub[data-mk="wk"]');
    await pg.click('.mnupop .mnu-row:has-text("Blocos soltos")'); await pg.waitForTimeout(300);
    ok('Semana: Blocos soltos abre a gaveta e o menu fecha', (await pg.evaluate(() => UI.wkDrawer === true)) && (await popOpen(pg)) === 0);
    await openMenu(pg, '.mnub[data-mk="wk"]');
    ok('Semana: Blocos soltos aparece marcado quando está ligado', (await pg.getAttribute('.mnupop .mnu-row:has-text("Blocos soltos")', 'aria-checked')) === 'true');
    await pg.click('.mnupop .mnu-row:has-text("Blocos soltos")'); await pg.waitForTimeout(250);
    ok('Semana: desliga a gaveta', (await pg.evaluate(() => UI.wkDrawer === false)));
    await openMenu(pg, '.mnub[data-mk="wk"]');
    await pg.click('.mnupop .mnu-row:has-text("Repetir semana")'); await pg.waitForTimeout(300);
    ok('Semana: Repetir semana abre o diálogo (ou avisa que não há o que copiar)', (await modalOpen(pg)) || /Nada para copiar/.test((await txt(pg, '#toast')) || ''), await txt(pg, '#toast'));
    await closeAll(pg);
    await openMenu(pg, '.mnub[data-mk="wk"]');
    await pg.click('.mnupop .mnu-row:has-text("Inserção rápida")'); await pg.waitForTimeout(300);
    ok('Semana: Inserção rápida abre o diálogo', await modalOpen(pg));
    await closeAll(pg);
    await openMenu(pg, '.mnub[data-mk="wk"]');
    await pg.click('.mnupop .mnu-row:has-text("Em lote")'); await pg.waitForTimeout(300);
    ok('Semana: Em lote abre o diálogo', await modalOpen(pg));
    await closeAll(pg);

    // Concluir dia (lista): só o ícone
    await pg.click('[data-a="wk-view-set"][data-v="lista"]'); await pg.waitForTimeout(300);
    const dd = await pg.evaluate(() => { const b = document.querySelector('.daysec h4 .ddb'); return b ? { cls: b.className, text: b.textContent.trim(), label: b.getAttribute('aria-label') } : null; });
    ok('Semana (lista): "Concluir dia" é só o ícone de check', dd && /icon-btn/.test(dd.cls) && dd.text === '' && dd.label === 'Concluir dia', JSON.stringify(dd));
    await pg.click('.daysec h4 .ddb'); await pg.waitForTimeout(300);
    const dd2 = await pg.evaluate(() => { const b = document.querySelector('.daysec h4 .ddb.on'); return b ? b.getAttribute('aria-label') : null; });
    ok('Semana (lista): ao concluir o dia, o ícone fica marcado e vira "Desmarcar dia"', dd2 === 'Desmarcar dia', dd2);
    await pg.click('.daysec h4 .ddb.on'); await pg.waitForTimeout(250);
    ok('Semana (lista): desmarcar volta ao normal', (await cnt(pg, '.daysec h4 .ddb.on')) === 0);
    await pg.screenshot({ path: out + '/semana_lista.png', clip: { x: 240, y: 56, width: 1040, height: 420 } });

    // ---------------- Tarefas
    await tab(pg, 'tarefas');
    const tkBtns = await pg.evaluate(() => [...document.querySelectorAll('#main .toolbar > button')].map((b) => b.textContent.replace(/\s+/g, ' ').trim() || b.getAttribute('aria-label')));
    ok('Tarefas: barra só com o selo, ⋯ e Nova tarefa', tkBtns.length === 3 && /^Hoje: /.test(tkBtns[0]) && /Mais ações/.test(tkBtns[1]) && /Nova tarefa/.test(tkBtns[2]), JSON.stringify(tkBtns));
    ok('Tarefas: sem Colar lista / Compacto / Excluir concluídas na barra', (await cnt(pg, '#main .toolbar [data-a="task-paste"], #main .toolbar [data-a="dens-toggle"], #main .toolbar [data-a="tasks-clear-done"]')) === 0);
    const toolTops = await pg.evaluate(() => { const t = document.querySelector('#main .toolbar'); return [Math.round(t.getBoundingClientRect().height), [...t.children].map((c) => Math.round(c.getBoundingClientRect().top))]; });
    ok('Tarefas: barra numa linha só (1280 px)', toolTops[0] <= 52, JSON.stringify(toolTops));
    await openMenu(pg, '.mnub[data-mk="tk"]');
    r = await rows(pg);
    ok('Tarefas: menu com Colar lista e Modo compacto (sem concluídas, sem Excluir)', r.length === 2 && /Colar lista/.test(r[0]) && /Modo compacto/.test(r[1]), JSON.stringify(r));
    ok('Tarefas: Modo compacto começa desmarcado', (await pg.getAttribute('.mnupop .mnu-row:has-text("Modo compacto")', 'aria-checked')) === 'false');
    await pg.click('.mnupop .mnu-row:has-text("Modo compacto")'); await pg.waitForTimeout(300);
    ok('Tarefas: Modo compacto liga a densidade e fecha o menu', (await pg.evaluate(() => document.body.classList.contains('dens-c'))) && (await popOpen(pg)) === 0);
    const cmp = await pg.evaluate(() => { const r0 = document.querySelector('.trow'); if (!r0) return null; const t = r0.querySelector('.tt1'), tr = t.getBoundingClientRect(), bd = r0.querySelector('.lc-badge'); return { h: Math.round(r0.getBoundingClientRect().height), badgeInTitle: !!bd, tmeta: getComputedStyle(r0.querySelector('.tmeta')).display, tact: getComputedStyle(r0.querySelector('.tact')).display }; });
    ok('Tarefas (compacto): linha baixa, data ao lado do título e sem detalhes', cmp && cmp.h <= 46 && cmp.badgeInTitle && cmp.tmeta === 'none' && cmp.tact === 'none', JSON.stringify(cmp));
    await pg.screenshot({ path: out + '/tarefas_compacto.png', clip: { x: 240, y: 56, width: 1040, height: 360 } });
    await openMenu(pg, '.mnub[data-mk="tk"]');
    ok('Tarefas: Modo compacto aparece marcado', (await pg.getAttribute('.mnupop .mnu-row:has-text("Modo compacto")', 'aria-checked')) === 'true');
    await pg.click('.mnupop .mnu-row:has-text("Modo compacto")'); await pg.waitForTimeout(300);
    ok('Tarefas: desliga o compacto', !(await pg.evaluate(() => document.body.classList.contains('dens-c'))));
    await openMenu(pg, '.mnub[data-mk="tk"]');
    await pg.click('.mnupop .mnu-row:has-text("Colar lista")'); await pg.waitForTimeout(300);
    ok('Tarefas: Colar lista abre o diálogo', await modalOpen(pg));
    await closeAll(pg);

    // linha enxuta
    const lean = await pg.evaluate(() => {
      const rs = [...document.querySelectorAll('#main .trow')].filter((r) => r.querySelector('.ttl[data-a="task-view"]'));
      return {
        n: rs.length,
        trail: document.querySelectorAll('#main .trow .trail').length,
        nDoc: document.querySelectorAll('#main .trow').length - rs.length,
        lcfoot: document.querySelectorAll('#main .trow .lc-foot').length,
        subadd: document.querySelectorAll('#main .trow .tsubchip.add').length,
        concl: [...document.querySelectorAll('#main .trow button')].filter((b) => /^\s*Concluir\s*$/.test(b.textContent)).length,
        adiar: [...document.querySelectorAll('#main .trow button')].filter((b) => /Adiar/.test(b.textContent)).length,
        pendRows: rs.filter((r) => !r.classList.contains('done')).length,
        foco: rs.filter((r) => !r.classList.contains('done') && r.querySelector('.tact .tfoco')).length,
        mnub: rs.filter((r) => r.querySelector('.tact .mnub')).length,
        actBtns: Math.max(...rs.map((r) => r.querySelectorAll('.tact button').length)),
        badgeInTitle: rs.filter((r) => r.querySelector('.tt1 .lc-badge')).length,
        h: rs.slice(0, 4).map((r) => Math.round(r.getBoundingClientRect().height)),
      };
    });
    ok('Tarefas: sem trilha "Estudar › Tarefa", sem Concluir/Adiar/+ subtarefa na linha', lean.trail === 0 && lean.lcfoot === 0 && lean.subadd === 0 && lean.concl === 0 && lean.adiar === 0, JSON.stringify(lean));
    ok('Tarefas: cada linha pendente tem ▶ Foco e ⋯, e só 2 botões à direita', lean.foco === lean.pendRows && lean.mnub === lean.n && lean.actBtns <= 2, JSON.stringify([lean.foco, lean.pendRows, lean.mnub, lean.actBtns]));
    ok('Tarefas: a data fica na linha do título', lean.badgeInTitle >= 1, lean.badgeInTitle);
    ok('Tarefas: linha de até ~125 px no computador (antes 163)', lean.h.every((x) => x <= 125), JSON.stringify(lean.h));
    await pg.screenshot({ path: out + '/tarefas.png', clip: { x: 240, y: 56, width: 1040, height: 520 } });

    // menu da linha
    const tid = await pg.evaluate(() => document.querySelector('#main .trow:not(.done) .mnub').dataset.id);
    await openMenu(pg, '#main .trow:not(.done) .mnub');
    r = await rows(pg);
    ok('Tarefa: menu com as 7 ações (pendente)', r.length === 7 && /Adiar para amanhã/.test(r[0]) && /Agendar/.test(r[2]) && /Duplicar/.test(r[3]) && /Adicionar subtarefa/.test(r[4]) && /Editar/.test(r[5]) && /Excluir/.test(r[6]), JSON.stringify(r));
    ok('Tarefa: Excluir é vermelho', (await pg.evaluate(() => getComputedStyle(document.querySelector('.mnupop .mnu-row.danger')).color)) === 'rgb(198, 47, 47)');
    await pg.screenshot({ path: out + '/tarefa_menu.png', clip: { x: 240, y: 56, width: 1040, height: 620 } });
    // Adiar
    await pg.click('.mnupop .mnu-row:has-text("Adiar para amanhã")'); await pg.waitForTimeout(300);
    const dl = await pg.evaluate((id) => [taskById(id).deadline, addISO(todayISO(), 1)], tid);
    ok('Tarefa: Adiar move o prazo para amanhã', dl[0] === dl[1], JSON.stringify(dl));
    // Adicionar subtarefa
    const tid2 = await pg.evaluate(() => document.querySelector('#main .trow:not(.done) .mnub').dataset.id);
    await openMenu(pg, '#main .trow:not(.done) .mnub');
    await pg.click('.mnupop .mnu-row:has-text("Adicionar subtarefa")'); await pg.waitForTimeout(300);
    const sb = await pg.evaluate((id) => [!!UI.tsubOpen[id], document.activeElement && document.activeElement.id], tid2);
    ok('Tarefa: Adicionar subtarefa abre a caixa e foca o campo', sb[0] === true && sb[1] === 'tsn_' + tid2, JSON.stringify(sb));
    await openMenu(pg, '#main .trow:not(.done) .mnub');
    r = await rows(pg);
    ok('Tarefa: com a caixa aberta, "Adicionar subtarefa" some do menu', !r.some((x) => /Adicionar subtarefa/.test(x)), JSON.stringify(r));
    await pg.keyboard.press('Escape');
    // Editar / Agendar / Duplicar / Documento / Excluir (confirmação)
    for (const [label, name, pat] of [['Editar', 'editar', null], ['Agendar em um horário', 'agendar', null], ['Duplicar em outra data', 'duplicar', null]]) {
      await openMenu(pg, '#main .trow:not(.done) .mnub');
      await pg.click('.mnupop .mnu-row:has-text("' + label + '")'); await pg.waitForTimeout(350);
      ok('Tarefa: ' + label + ' abre o diálogo', await modalOpen(pg));
      if (name === 'editar') ok('Tarefa: Editar abre o formulário da tarefa', (await cnt(pg, '#fTask')) === 1);
      await closeAll(pg);
    }
    await openMenu(pg, '#main .trow:not(.done) .mnub');
    await pg.click('.mnupop .mnu-row:has-text("documento")'); await pg.waitForTimeout(350);
    ok('Tarefa: Criar documento abre o formulário', await modalOpen(pg));
    await closeAll(pg);
    const n0 = await pg.evaluate(() => S.tasks.length);
    await openMenu(pg, '#main .trow:not(.done) .mnub');
    await pg.click('.mnupop .mnu-row.danger'); await pg.waitForTimeout(300);
    const ask = await txt(pg, '#sheet');
    ok('Tarefa: Excluir pede confirmação antes', /Excluir tarefa\?/.test(ask || '') && (await pg.evaluate(() => S.tasks.length)) === n0, ask && ask.slice(0, 60));
    await closeAll(pg);
    // Foco continua um toque só
    const tf = await pg.evaluate(() => document.querySelector('#main .trow:not(.done) .tfoco').dataset.id);
    await pg.click('#main .trow:not(.done) .tfoco'); await pg.waitForTimeout(400);
    const fo = await pg.evaluate((id) => [UI.tab, pmGet().cur.taskId === id, (document.querySelector('.pmfocus') || {}).textContent || ''], tf);
    ok('Tarefa: ▶ Foco leva ao Pomodoro com a tarefa em foco', fo[0] === 'painel' && fo[1] && /Em foco:/.test(fo[2]), JSON.stringify(fo));

    // concluídas: sem Foco e sem Adiar; menu "Excluir concluídas"
    await pg.evaluate(() => { S.tasks.filter((t) => !t.done).slice(0, 2).forEach((t) => { t.done = true; }); save(); });
    await tab(pg, 'tarefas');
    await openMenu(pg, '.mnub[data-mk="tk"]');
    r = await rows(pg);
    ok('Tarefas: com concluídas, o menu ganha "Excluir concluídas (n)" em vermelho', r.length === 3 && /Excluir concluídas \(2\)/.test(r[2]) && (await cnt(pg, '.mnupop .mnu-sep')) === 1, JSON.stringify(r));
    await pg.keyboard.press('Escape');
    await pg.evaluate(() => { UI.taskTab = 'done'; renderMain(); }); await pg.waitForTimeout(250);
    const dn = await pg.evaluate(() => ({ n: document.querySelectorAll('#main .trow.done').length, foco: document.querySelectorAll('#main .trow.done .tfoco').length }));
    ok('Tarefa concluída: sem ▶ Foco', dn.n >= 1 && dn.foco === 0, JSON.stringify(dn));
    await openMenu(pg, '#main .trow.done .mnub');
    r = await rows(pg);
    ok('Tarefa concluída: menu sem "Adiar"', r.length >= 5 && !r.some((x) => /Adiar/.test(x)), JSON.stringify(r));
    await pg.keyboard.press('Escape');

    // ---------------- Finanças
    await tab(pg, 'fin');
    const fb = await pg.evaluate(() => [...document.querySelectorAll('#main .toolbar .cw-tools > *')].map((b) => b.getAttribute('aria-label') || b.textContent.trim()));
    ok('Finanças: só o ? e o ⋯ na barra (sem Importar Nubank / Planejar com o Pingado)', fb.length === 2 && /Como funciona/.test(fb[0]) && /Mais ações/.test(fb[1]), JSON.stringify(fb));
    await openMenu(pg, '.mnub[data-mk="fin"]');
    r = await rows(pg);
    ok('Finanças: menu com Importar Nubank e Planejar com o Pingado', r.length === 2 && /Importar Nubank/.test(r[0]) && /Planejar com o Pingado/.test(r[1]), JSON.stringify(r));
    await pg.screenshot({ path: out + '/fin_menu.png', clip: { x: 240, y: 56, width: 1040, height: 300 } });
    await pg.click('.mnupop .mnu-row:has-text("Importar Nubank")'); await pg.waitForTimeout(350);
    ok('Finanças: Importar Nubank abre o diálogo', await modalOpen(pg));
    await closeAll(pg);
    await pg.evaluate(() => { window.__pg = []; window.__pgOrig = window.pgDelegate; window.pgDelegate = (t, o) => { window.__pg.push([t, o && o.id]); }; });
    await openMenu(pg, '.mnub[data-mk="fin"]');
    await pg.click('.mnupop .mnu-row:has-text("Planejar com o Pingado")'); await pg.waitForTimeout(250);
    ok('Finanças: Planejar com o Pingado chama a tarefa fin_plano', (await pg.evaluate(() => JSON.stringify(window.__pg))) === '[["fin_plano",null]]' || (await pg.evaluate(() => window.__pg[0] && window.__pg[0][0])) === 'fin_plano', await pg.evaluate(() => JSON.stringify(window.__pg)));
    await pg.evaluate(() => { window.pgDelegate = window.__pgOrig; });

    // ---------------- Revisões
    await tab(pg, 'revisoes');
    const rb = await pg.evaluate(() => [...document.querySelectorAll('#main .rvhead > button')].map((b) => b.getAttribute('aria-label') || b.textContent.replace(/\s+/g, ' ').trim()));
    ok('Revisões: ⋯ e Revisão ativa no cabeçalho (sem Prazos / Pingado soltos)', rb.length === 2 && /Mais ações/.test(rb[0]) && /Revisão ativa/.test(rb[1]), JSON.stringify(rb));
    await openMenu(pg, '.mnub[data-mk="rv"]');
    r = await rows(pg);
    ok('Revisões: menu com Prazos e Organizar com o Pingado', r.length === 2 && /Prazos/.test(r[0]) && /Organizar com o Pingado/.test(r[1]), JSON.stringify(r));
    await pg.click('.mnupop .mnu-row:has-text("Prazos")'); await pg.waitForTimeout(350);
    ok('Revisões: Prazos abre o diálogo', await modalOpen(pg));
    await closeAll(pg);
    await pg.screenshot({ path: out + '/revisoes.png', clip: { x: 240, y: 56, width: 1040, height: 260 } });

    // ---------------- Artigos
    await tab(pg, 'artigos');
    const ab = await pg.evaluate(() => [...document.querySelectorAll('#main .toolbar > button')].map((b) => b.getAttribute('aria-label') || b.textContent.replace(/\s+/g, ' ').trim()));
    ok('Artigos: Projetos, ⋯ e Novo artigo', ab.length === 3 && /Projetos/.test(ab[0]) && /Mais ações/.test(ab[1]) && /Novo artigo/.test(ab[2]), JSON.stringify(ab));
    await openMenu(pg, '.mnub[data-mk="art"]');
    r = await rows(pg);
    ok('Artigos: menu com Pingado e Exportar', r.length === 2 && /Pingado/.test(r[0]) && /Exportar/.test(r[1]), JSON.stringify(r));
    await pg.click('.mnupop .mnu-row:has-text("Pingado")'); await pg.waitForTimeout(350);
    ok('Artigos: Pingado e os artigos abre o diálogo', await modalOpen(pg) && /Pingado e os artigos/.test((await txt(pg, '#sheet')) || ''));
    await closeAll(pg);

    // trocar de aba fecha o menu
    await tab(pg, 'tarefas');
    await openMenu(pg, '.mnub[data-mk="tk"]');
    await tab(pg, 'semana');
    ok('Menu: trocar de aba fecha o balão', (await popOpen(pg)) === 0);
    await ctx.close();
  }

  // ========================================================== escuro
  {
    const { ctx, pg } = await boot(b, 1280, 800);
    await tab(pg, 'tarefas');
    await pg.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
    await pg.waitForTimeout(200);
    await openMenu(pg, '#main .trow:not(.done) .mnub');
    const dk = await pg.evaluate(() => { const p = document.querySelector('.mnupop'), rw = p.querySelector('.mnu-row'); return [getComputedStyle(p).backgroundColor, getComputedStyle(rw).color]; });
    const lum = (c) => { const m = c.match(/\d+/g).map(Number); return 0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]; };
    ok('Escuro: menu com fundo escuro e texto claro', lum(dk[0]) < 80 && lum(dk[1]) > 150, JSON.stringify(dk));
    await pg.screenshot({ path: out + '/tarefa_menu_escuro.png', clip: { x: 240, y: 56, width: 1040, height: 620 } });
    await ctx.close();
  }

  // ========================================================== celular
  {
    const { ctx, pg } = await boot(b, 390, 844, true);
    await tab(pg, 'tarefas');
    const m = await pg.evaluate(() => {
      const r0 = document.querySelector('#main .trow'), ta = r0.querySelector('.tact'), t1 = r0.querySelector('.tt1');
      const bb = r0.getBoundingClientRect(), tb = ta.getBoundingClientRect(), tt = t1.getBoundingClientRect(), ttl = r0.querySelector('.ttl').getBoundingClientRect();
      return { h0: Math.round(bb.height), pos: getComputedStyle(ta).position, tactRight: Math.round(bb.right - tb.right), tactTopOff: Math.round(tb.top - bb.top), ttlRight: Math.round(ttl.right), tactLeft: Math.round(tb.left), second: Math.round(document.querySelectorAll('#main .trow')[1].getBoundingClientRect().top) };
    });
    ok('Celular: ▶ e ⋯ no canto superior direito, sem cobrir o título', m.pos === 'absolute' && m.ttlRight <= m.tactLeft + 2, JSON.stringify(m));
    ok('Celular: 1ª linha de tarefa bem menor (antes 418 px)', m.h0 <= 260, m.h0);
    await pg.screenshot({ path: out + '/m_tarefas.png' });
    await openMenu(pg, '#main .trow:not(.done) .mnub');
    const pr = await pg.evaluate(() => { const p = document.querySelector('.mnupop').getBoundingClientRect(); return [Math.round(p.left), Math.round(p.right), innerWidth, Math.round(p.top), Math.round(p.bottom), innerHeight]; });
    ok('Celular: menu cabe na tela', pr[0] >= 8 && pr[1] <= pr[2] - 8 && pr[3] >= 8 && pr[4] <= pr[5] - 8, JSON.stringify(pr));
    await pg.screenshot({ path: out + '/m_tarefa_menu.png' });
    await pg.keyboard.press('Escape');
    await tab(pg, 'semana');
    await pg.screenshot({ path: out + '/m_semana.png' });
    await openMenu(pg, '.mnub[data-mk="wk"]');
    const pw = await pg.evaluate(() => { const p = document.querySelector('.mnupop').getBoundingClientRect(); return [Math.round(p.left), Math.round(p.right), innerWidth]; });
    ok('Celular: menu da Semana cabe na largura', pw[0] >= 8 && pw[1] <= pw[2] - 8, JSON.stringify(pw));
    await pg.screenshot({ path: out + '/m_semana_menu.png' });
    await ctx.close();
  }

  await b.close();
  const bad = res.filter((r) => !r[0]);
  for (const r of res) console.log((r[0] ? 'ok   ' : 'FALHA') + ' ' + r[1] + (r[2] ? '  [' + r[2] + ']' : ''));
  console.log('\n' + (res.length - bad.length) + '/' + res.length + ' verificações ok; erros de página: ' + JSON.stringify(errs));
})();
