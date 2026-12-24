// Subtítulos viram "?" (balão de ajuda), contadores sem zeros, estados vazios de uma linha (Habilidades, Hábitos, Revisões, Artigos, Semana), cartão da reunião e Radar recolhido.
// Teste de regressão da limpeza do site (Fase 1). Roda pelo `node run.js`; veja o README.
const { chromium } = require('playwright');
const { SITE, SAIDA, LAUNCH, CTX, HOJE, vigiar } = require('../lib');
vigiar();
const fs = require('fs');
const out = process.argv[2] || SAIDA + '/f1a';
fs.mkdirSync(out, { recursive: true });
const results = [];
const ok = (name, cond, extra) => { results.push([!!cond, name, extra === undefined ? '' : String(extra)]); };
const errs = [];

async function open(b, W, H, mobile, sample, init) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, serviceWorkers: 'block', locale: CTX.locale, timezoneId: CTX.timezoneId, isMobile: mobile, hasTouch: mobile });
  await ctx.clock.install({ time: HOJE });
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => errs.push(W + ' pageerror: ' + e.message));
  pg.on('console', (m) => { if (m.type() === 'error' && !/firestore|net::ERR|Failed to load resource/i.test(m.text())) errs.push(W + ' console: ' + m.text().slice(0, 160)); });
  await pg.route(/firestore|googleapis\.com\/(?!css)|script\.google|gstatic.*firebase/, (r) => r.abort());
  if (init) await pg.addInitScript(init);
  await pg.goto(SITE, { waitUntil: 'load' });
  await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
  if (sample) await pg.evaluate(() => { loadSample(); });
  await pg.waitForTimeout(900);
  await pg.addStyleTag({ content: '#toast,#sync{display:none!important}' });
  return { ctx, pg };
}
const tab = async (pg, t) => { await pg.evaluate((t) => { ACT['tab-go']({ dataset: { v: t } }); }, t); await pg.waitForTimeout(350); };
const txt = (pg, sel) => pg.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, sel);
const cnt = (pg, sel) => pg.evaluate((s) => document.querySelectorAll(s).length, sel);

(async () => {
  const b = await chromium.launch(LAUNCH);

  // ------------------------------------------------ A. dados vazios
  {
    const { ctx, pg } = await open(b, 1280, 800, false, false);
    await tab(pg, 'habilidades');
    ok('Habilidades vazia: uma linha', (await txt(pg, '#main .empty')) === 'Nenhuma habilidade ainda.', await txt(pg, '#main .empty'));
    ok('Habilidades vazia: sem filtros', (await cnt(pg, '#main .lztypes, #main .nfbar')) === 0);
    ok('Habilidades vazia: só um botão Nova habilidade', (await cnt(pg, '#main [data-a="sk-new"]')) === 1);
    ok('Habilidades vazia: sem linha de contadores', (await cnt(pg, '#main .toolbar .muted')) === 0);
    await pg.screenshot({ path: out + '/vazio_habilidades.png', clip: { x: 240, y: 56, width: 1040, height: 260 } });
    await tab(pg, 'habitos');
    ok('Hábitos vazio: uma linha', (await txt(pg, '#main .empty')) === 'Nenhum hábito ainda.', await txt(pg, '#main .empty'));
    ok('Hábitos vazio: só um botão', (await cnt(pg, '#main [data-a="hb-new"]')) === 1);
    ok('Hábitos: "?" no título', (await cnt(pg, '#main .toolbar .hlpb')) === 1);
    ok('Hábitos: subtítulo fixo some', (await cnt(pg, '#main .toolbar .muted')) === 0);
    await tab(pg, 'revisoes');
    ok('Revisões vazia: uma linha', (await txt(pg, '#main .empty')) === 'Nenhuma revisão pendente.', await txt(pg, '#main .empty'));
    ok('Revisões: "?" no título', (await cnt(pg, '#main .rvhead .hlpb')) === 1);
    ok('Revisões vazia: sem linha de contadores', (await cnt(pg, '#main .rvhead .muted')) === 0, await txt(pg, '#main .rvhead'));
    await tab(pg, 'artigos');
    ok('Artigos vazio: sem contadores', (await cnt(pg, '#main .toolbar .muted')) === 0);
    ok('Artigos vazio: sem botão repetido', (await cnt(pg, '#main .empty [data-a="art-new"]')) === 0);
    await tab(pg, 'lazer');
    ok('Lazer vazio: sem contadores', (await cnt(pg, '#main .toolbar .muted')) === 0, await txt(pg, '#main .toolbar'));
    ok('Lazer vazio: sem botão repetido', (await cnt(pg, '#main .empty [data-a="lz-new"]')) === 0);
    await tab(pg, 'desejos');
    ok('Desejos vazio: sem botão repetido', (await cnt(pg, '#main .empty [data-a="ws-new"]')) === 0);
    await tab(pg, 'semana');
    ok('Semana vazia: sem contadores', (await cnt(pg, '#main .wlabel .muted')) === 0, await txt(pg, '#main .wlabel'));
    await tab(pg, 'links');
    ok('Links: "?" no título', (await cnt(pg, '#main .toolbar .hlpb')) === 1);
    ok('Links: subtítulo fixo some', (await cnt(pg, '#main .toolbar .muted')) === 0);
    await tab(pg, 'datas');
    ok('Datas: "?" no título', (await cnt(pg, '#main .toolbar .hlpb')) === 1);
    await ctx.close();
  }

  // ------------------------------------------------ B. dados de exemplo (desktop)
  {
    const { ctx, pg } = await open(b, 1280, 800, false, true);
    await tab(pg, 'semana');
    const wl = await txt(pg, '#main .wlabel .muted');
    ok('Semana: contadores sem zeros', wl && !/\b0 /.test(wl) && /planejadas/.test(wl) && !/Atividade/.test(wl), wl);
    const gcs = await pg.evaluate(() => [...document.querySelectorAll('.gh .gc')].map((e) => e.textContent.trim()));
    ok('Semana (grade): por dia só horas ou Livre', gcs.length === 7 && gcs.every((t) => /^(\d+(,\d)?h|Livre)$/.test(t)), gcs.join(' / '));
    await pg.screenshot({ path: out + '/semana_grade.png', clip: { x: 240, y: 56, width: 1040, height: 150 } });
    await pg.evaluate(() => { UI.view = 'lista'; renderMain(); });
    await pg.waitForTimeout(300);
    const h4 = await pg.evaluate(() => [...document.querySelectorAll('.daysec h4 .muted')].map((e) => e.textContent.trim()));
    ok('Semana (lista): por dia só horas', h4.length > 0 && h4.every((t) => /^\d+(,\d)?h$/.test(t)), h4.join(' / '));
    ok('Radar começa recolhido', (await cnt(pg, '.radar .radar-row')) === 0 && (await cnt(pg, '.radar .radar-h')) === 1);
    await pg.screenshot({ path: out + '/semana_lista.png', clip: { x: 240, y: 56, width: 1040, height: 420 } });
    await pg.click('.radar-h');
    await pg.waitForTimeout(200);
    ok('Radar abre ao tocar', (await cnt(pg, '.radar .radar-row')) === 1);
    await pg.click('.radar-h');
    await pg.evaluate(() => { UI.view = 'grade'; });

    // "?" nos Links
    await tab(pg, 'links');
    await pg.click('#main .toolbar .hlpb');
    await pg.waitForTimeout(250);
    ok('Links: "?" abre a frase', (await txt(pg, '.hintpop')) === 'Cadastre os que mais usa e cite-os em atividades, tarefas, documentos, objetivos e notas.', await txt(pg, '.hintpop'));
    ok('Links: aria-expanded', (await pg.getAttribute('#main .toolbar .hlpb', 'aria-expanded')) === 'true');
    const box = await pg.evaluate(() => { const r = document.querySelector('.hintpop').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom, innerWidth, innerHeight]; });
    ok('Links: balão dentro da tela', box[0] >= 0 && box[1] >= 0 && box[2] <= box[4] && box[3] <= box[5], box.map(Math.round).join(','));
    await pg.screenshot({ path: out + '/links_ajuda.png', clip: { x: 240, y: 56, width: 700, height: 220 } });
    await pg.mouse.click(900, 600);
    await pg.waitForTimeout(150);
    ok('Clique fora fecha o balão', (await cnt(pg, '.hintpop')) === 0);
    await pg.click('#main .toolbar .hlpb'); await pg.waitForTimeout(150);
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
    ok('Esc fecha o balão', (await cnt(pg, '.hintpop')) === 0);
    await pg.click('#main .toolbar .hlpb'); await pg.waitForTimeout(100);
    await pg.click('#main .toolbar .hlpb'); await pg.waitForTimeout(100);
    ok('Segundo toque no "?" fecha', (await cnt(pg, '.hintpop')) === 0);

    // Revisões: contadores com dados
    await tab(pg, 'revisoes');
    const rs = await txt(pg, '#main .rvhead .muted');
    ok('Revisões (exemplo): linha sem zeros', rs === null || !/\b0 (itens|min)/.test(rs), rs);
    await pg.screenshot({ path: out + '/revisoes.png', clip: { x: 240, y: 56, width: 1040, height: 200 } });

    await ctx.close();
  }

  // ------------------------------------------------ C. "?" dentro do diálogo Fontes (acima do modal)
  {
    const { ctx, pg } = await open(b, 1280, 800, false, true);
    await pg.evaluate(() => { ACT['font-dlg']({ dataset: {} }); });
    await pg.waitForTimeout(400);
    ok('Fontes: dois "?" (site e notas)', (await cnt(pg, '#fontdlg .hlpb')) === 2, await cnt(pg, '#fontdlg .hlpb'));
    ok('Fontes: descrições fixas somem', (await cnt(pg, '#fontdlg .fsd')) === 0);
    await pg.click('#fontdlg .hlpb >> nth=0');
    await pg.waitForTimeout(250);
    const top = await pg.evaluate(() => { const p = document.querySelector('.hintpop'); if (!p) return 'sem balão'; const r = p.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e && (e === p || p.contains(e)) ? 'ok' : 'coberto por ' + (e && e.className); });
    ok('Fontes: balão acima do diálogo', top === 'ok', top);
    await pg.screenshot({ path: out + '/fontes_ajuda.png' });
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(200);
    ok('Fontes: Esc fecha só o balão', (await cnt(pg, '.hintpop')) === 0 && (await cnt(pg, '#fontdlg')) === 1);
    await ctx.close();
  }

  // ------------------------------------------------ D. Reunião mensal e migração do Radar
  {
    const { ctx, pg } = await open(b, 1280, 800, false, true);
    await tab(pg, 'metas');
    ok('Reunião: sem texto "Ainda sem dia marcado"', (await cnt(pg, '.rmnone')) === 0);
    ok('Reunião: relógio no cabeçalho', (await cnt(pg, '.rmhero .rmh1 .rmclk')) === 1);
    ok('Reunião: botão fantasma some', (await cnt(pg, '.rmhero > button.ghost')) === 0);
    ok('Reunião: ponto pendente sem dia marcado', (await cnt(pg, '.rmclk.pend')) === 1);
    const hh = await pg.evaluate(() => Math.round(document.querySelector('.rmhero').getBoundingClientRect().height));
    ok('Reunião: cartão mais baixo que 255 px', hh <= 255, hh);
    await pg.screenshot({ path: out + '/reuniao.png', clip: { x: 900, y: 56, width: 380, height: 320 } });
    await pg.click('.rmclk'); await pg.waitForTimeout(300);
    ok('Reunião: relógio abre o ajuste de dia e horário', (await cnt(pg, '#modal [name], #modal select, #modal input')) > 0);
    await pg.keyboard.press('Escape');
    // migração do Radar: quem tinha radarOpen=true (padrão antigo) passa a ver recolhido uma vez
    await pg.evaluate(() => { S.prefs.radarOpen = true; delete S.prefs.radarCol; save(); });
    await pg.waitForTimeout(700);
    await pg.reload({ waitUntil: 'load' });
    await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
    await pg.waitForTimeout(600);
    const m1 = await pg.evaluate(() => [S.prefs.radarOpen, S.prefs.radarCol]);
    ok('Radar: migração recolhe uma vez', m1[0] === false && m1[1] === 1, JSON.stringify(m1));
    await pg.evaluate(() => { S.prefs.radarOpen = true; save(); });
    await pg.waitForTimeout(700);
    await pg.reload({ waitUntil: 'load' });
    await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
    await pg.waitForTimeout(600);
    const m2 = await pg.evaluate(() => [S.prefs.radarOpen, S.prefs.radarCol]);
    ok('Radar: escolha de abrir é respeitada depois', m2[0] === true && m2[1] === 1, JSON.stringify(m2));
    await ctx.close();
  }

  // ------------------------------------------------ E. celular
  {
    const { ctx, pg } = await open(b, 390, 844, true, true);
    await tab(pg, 'semana');
    await pg.evaluate(() => { UI.view = 'lista'; renderMain(); }); await pg.waitForTimeout(300);
    const y = await pg.evaluate(() => { const e = document.querySelector('.daysec'); return e ? Math.round(e.getBoundingClientRect().top) : -1; });
    ok('Celular: 1º dia da lista sobe (Radar recolhido)', y > 0 && y < 520, y);
    await pg.screenshot({ path: out + '/m_semana.png' });
    await tab(pg, 'links');
    await pg.tap('#main .toolbar .hlpb'); await pg.waitForTimeout(250);
    const bx = await pg.evaluate(() => { const p = document.querySelector('.hintpop'); if (!p) return null; const r = p.getBoundingClientRect(); return [r.left, r.right, innerWidth]; });
    ok('Celular: balão cabe na largura', bx && bx[0] >= 0 && bx[1] <= bx[2], JSON.stringify(bx));
    await pg.screenshot({ path: out + '/m_links_ajuda.png' });
    await tab(pg, 'habitos'); await tab(pg, 'revisoes');
    await pg.screenshot({ path: out + '/m_revisoes.png' });
    await ctx.close();
  }

  await b.close();
  const bad = results.filter((r) => !r[0]);
  for (const r of results) console.log((r[0] ? 'ok   ' : 'FALHA') + ' ' + r[1] + (r[2] ? '  [' + r[2] + ']' : ''));
  console.log('\n' + (results.length - bad.length) + '/' + results.length + ' verificações ok; erros de página: ' + JSON.stringify(errs));
})();
