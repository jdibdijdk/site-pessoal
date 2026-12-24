// Finanças sem repetição (sublinha só com a conta, sem "|" solto, nota de rodapé no "?") e barras de busca/filtro só quando há itens suficientes (Finanças, Habilidades, Notas, Artigos).
// Teste de regressão da limpeza do site (Fase 1). Roda pelo `node run.js`; veja o README.
const { chromium } = require('playwright');
const { SITE, SAIDA, LAUNCH, CTX, HOJE, vigiar } = require('../lib');
vigiar();
const fs = require('fs'); fs.mkdirSync(SAIDA + '/f1d', { recursive: true });
const res = []; const ok = (n, c, x) => res.push([!!c, n, x === undefined ? '' : String(x)]);
const errs = [];
(async () => {
  const b = await chromium.launch(LAUNCH);
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', locale: CTX.locale, timezoneId: CTX.timezoneId });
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
  const card = (title) => pg.evaluate((title) => { const c = [...document.querySelectorAll('#main .cw-p')].find((x) => { const b = x.querySelector('.cw-ph b'); return b && b.textContent.trim() === title; }); return c ? c.innerText : null; }, title);

  // ================= Finanças =================
  await go('fin');
  const day = await pg.evaluate(() => { const r = document.querySelector('#main .cw-day .frw'); return r ? { name: r.querySelector('.fn span').textContent, sub: r.querySelector('.fn .small').textContent.trim(), title: r.querySelector('.fn').getAttribute('title') || '' } : null; });
  ok('Linha do dia: sublinha só com a conta', day && day.sub === 'Conta principal', JSON.stringify(day && day.sub));
  ok('O caminho da atividade fica no title da linha', day && /Rodízio/.test(day.title) && !/Rodízio/.test(day.sub), day && day.title.slice(0, 60));
  const noLeg = await pg.evaluate(() => { const w = document.querySelector('#main .cw-wk'); return !!w && !w.parentElement.querySelector('.cw-leg'); });
  ok('Semana sem a legenda "entra / sai / entra e sai"', noLeg);
  const wkHelp = await pg.evaluate(() => { const h = document.querySelector('#main .cw-wk').parentElement.querySelector('.cw-ph .hlpb'); return h ? h.dataset.t : null; });
  ok('Cabeçalho da semana tem "?" com a legenda', wkHelp && /entra dinheiro/.test(wkHelp) && /sai dinheiro/.test(wkHelp) && /mesmo dia/.test(wkHelp), wkHelp);
  const tb = await pg.evaluate(() => { const h = document.querySelector('#main .cwbar .cw-tools .hlpb'); return { help: h ? h.dataset.t : null, foot: /Marque o círculo ao pagar/.test(document.getElementById('main').innerText) }; });
  ok('Nota de rodapé saiu da tela e foi para o "?" da barra', tb.help && /Marque o círculo ao pagar ou receber/.test(tb.help) && tb.foot === false, JSON.stringify(tb.foot));
  const falt = await pg.evaluate(() => (document.getElementById('main').innerText.match(/Faltam\s+R\$\s*34,50/g) || []).length);
  ok('Aviso "Faltam R$ 34,50" aparece uma única vez', falt === 1, falt);
  const prox = await card('Próximos lançamentos');
  ok('Próximos lançamentos não repete o lançamento do dia escolhido', prox && !/Almoço no hospital/.test(prox) && /Impressão do roteiro/.test(prox), prox && prox.replace(/\n+/g, ' / ').slice(0, 120));
  ok('Saldo corrido continua somando o lançamento omitido (−R$ 34,50)', prox && /34,50/.test(prox), prox && (prox.match(/Saldo[^\n]*/) || [''])[0]);
  const subProx = await pg.evaluate(() => { const c = [...document.querySelectorAll('#main .cw-p')].find((x) => /Próximos lançamentos/.test(x.querySelector('.cw-ph b').textContent)); const r = c.querySelector('.frw .fn .small'); return r ? r.textContent.trim() : ''; });
  ok('Próximos lançamentos: sublinha só com a conta', subProx === 'Conta principal', subProx);
  await pg.screenshot({ path: SAIDA + '/f1d/fin_depois.png', fullPage: false });

  // escolher outro dia: o lançamento do dia 23 volta para a lista e o do dia 25 sai
  await pg.evaluate(() => { const d = [...document.querySelectorAll('#main [data-a="fin-day"]')].find((x) => /^\s*Sex/i.test(x.innerText) || /25 Dez/.test(x.getAttribute('aria-label'))); d.click(); });
  await pg.waitForTimeout(300);
  const prox2 = await card('Próximos lançamentos');
  const day2 = await pg.evaluate(() => { const c = document.querySelector('#main .cw-day'); return c ? c.innerText : ''; });
  ok('Trocando o dia escolhido: o outro lançamento passa a ser omitido', prox2 && /Almoço no hospital/.test(prox2) && !/Impressão do roteiro/.test(prox2) && /Impressão do roteiro/.test(day2), prox2 && prox2.replace(/\n+/g, ' / ').slice(0, 110));
  // pagar o do dia 23 deixa só o do dia 25 (que está no dia escolhido): mensagem curta
  await pg.evaluate(() => { const ev = finEvents(todayISO(), todayISO()).find((e) => /Almoço/.test(e.name)); finToggle(ev.key); save(); renderMain(); });
  await pg.waitForTimeout(300);
  const prox3 = await card('Próximos lançamentos');
  ok('Tudo no dia escolhido: mensagem "Nada além do dia escolhido"', prox3 && /Nada além do dia escolhido/.test(prox3), prox3 && prox3.replace(/\n+/g, ' / '));
  await pg.evaluate(() => { const ev = finEvents(todayISO(), todayISO()).find((e) => /Almoço/.test(e.name)); finToggle(ev.key); save(); UI.fDay = ''; renderMain(); });
  await pg.waitForTimeout(250);

  // com meta de guardar dinheiro o valor do plano difere do resumo: o segundo aviso volta
  await pg.evaluate(() => { S.fin.goals.push({ id: 'gTest', name: 'Viagem', ico: 'target', col: 'cs', target: 1200, start: 0, due: addISO(todayISO(), 200), dep: [] }); save(); renderMain(); });
  await pg.waitForTimeout(300);
  const falt2 = await pg.evaluate(() => { const t = document.getElementById('main').innerText; return { n: (t.match(/Faltam\s+R\$/g) || []).length, alloc: /para cobrir o mês/.test(t) }; });
  ok('Valores diferentes (meta de guardar): o aviso do plano continua aparecendo', falt2.n === 2 && falt2.alloc, JSON.stringify(falt2));
  await pg.evaluate(() => { S.fin.goals = []; save(); renderMain(); });

  // Painel: contas que vencem sem o caminho repetido
  await go('painel');
  const pn = await pg.evaluate(() => { const rows = [...document.querySelectorAll('#main .frw')]; return { n: rows.length, subs: rows.map((r) => r.querySelector('.fn .small').textContent.trim()) }; });
  ok('Painel › Contas que vencem: sublinha só com a conta', pn.n >= 1 && pn.subs.every((x) => x === 'Conta principal'), JSON.stringify(pn.subs));
  // aba Lançamentos: tipos curtos continuam (conta mensal, dívida, cartão…) e atrasado só entra sem separador solto
  await go('fin');
  await pg.evaluate(() => { UI.fTab = 'lanc'; UI.fSub = 'pagar'; renderMain(); });
  await pg.waitForTimeout(300);
  const lanc = await pg.evaluate(() => [...document.querySelectorAll('#main .frw .fn .small')].map((x) => x.textContent.trim()));
  ok('Lançamentos › Contas a pagar: sublinhas sem "|" solto no começo nem no fim', lanc.length > 0 && lanc.every((x) => !/^\|/.test(x) && !/\|$/.test(x)), JSON.stringify(lanc.slice(0, 6)));
  // renderização direta dos tipos de linha (sem dados no exemplo): dívida parcelada, atrasada, entrada sem recorrência
  const fr = await pg.evaluate(() => {
    const t = todayISO(), past = addISO(t, -3), acc = S.fin.accounts[0].id;
    const mk = (o) => Object.assign({ key: 'x|1|' + t, kind: 'out', name: 'Teste', amount: 10, date: t, acc: acc, sub: '', paid: null }, o);
    const txt = (e) => { const d = document.createElement('div'); d.innerHTML = finRow(e); return d.querySelector('.fn .small').textContent.trim(); };
    return {
      divida: txt(mk({ key: 'debt|1|3', sub: 'dívida 3/12' })),
      atrasada: txt(mk({ date: past, sub: 'conta mensal' })),
      entradaSemRec: txt(mk({ key: 'inc|1|' + t, kind: 'in', sub: '' })),
      semConta: txt(mk({ acc: '', sub: 'cartão' })),
      atvSemConta: txt(mk({ key: 'mon|9', acc: '', sub: 'Material | Roteiro | Anatomia' })),
      atvComConta: txt(mk({ key: 'mon|9', sub: 'Material | Roteiro | Anatomia' })),
      vazia: txt(mk({ acc: '', sub: '' })),
    };
  });
  ok('Sublinha: dívida mantém "dívida 3/12 | Conta principal"', fr.divida === 'dívida 3/12 | Conta principal', fr.divida);
  ok('Sublinha: atrasada mostra "conta mensal | Conta principal | atrasado"', fr.atrasada === 'conta mensal | Conta principal | atrasado', fr.atrasada);
  ok('Sublinha: entrada sem recorrência não começa com "|" (bug antigo)', fr.entradaSemRec === 'Conta principal', fr.entradaSemRec);
  ok('Sublinha: sem conta mostra só o tipo', fr.semConta === 'cartão', fr.semConta);
  ok('Sublinha: lançamento de atividade sem conta mostra a categoria', fr.atvSemConta === 'Material', fr.atvSemConta);
  ok('Sublinha: lançamento de atividade com conta mostra só a conta', fr.atvComConta === 'Conta principal', fr.atvComConta);
  ok('Sublinha vazia fica vazia (sem "|")', fr.vazia === '', JSON.stringify(fr.vazia));

  // ================= Datas =================
  await go('datas');
  const d0 = await pg.evaluate(() => ({ n: S.dates.length, tipoRow: !![...document.querySelectorAll('#main .frow .fl')].find((x) => x.textContent.trim() === 'Tipo') }));
  ok('Datas com um único tipo (só Prova): sem linha "Tipo"', d0.n === 1 && d0.tipoRow === false, JSON.stringify(d0));
  await pg.evaluate(() => { S.dates.push({ id: 'dTest', title: 'Entrega X', date: addISO(todayISO(), 9), time: '', cat: 'Prazo', catId: '', notes: '' }); renderMain(); });
  await pg.waitForTimeout(250);
  const d1 = await pg.evaluate(() => { const row = [...document.querySelectorAll('#main .frow')].find((r) => (r.querySelector('.fl') || {}).textContent === 'Tipo'); return row ? [...row.querySelectorAll('.chip')].map((c) => c.textContent.trim().replace(/\s+/g, ' ')) : null; });
  ok('Dois tipos: chips Todos, Provas 1 e Prazos 1 (sem Feriados/Marcadores/Pessoal/Outras com 0)', d1 && d1.length === 3 && /Todos/.test(d1[0]) && /Provas 1/.test(d1[1]) && /Prazos 1/.test(d1[2]), JSON.stringify(d1));
  await pg.screenshot({ path: SAIDA + '/f1d/datas_depois.png', clip: { x: 240, y: 56, width: 1040, height: 360 } });
  // filtro ligado e depois a última data do tipo apagada: a linha continua para dar para desligar
  await pg.evaluate(() => { UI.dtipo = 'Prova'; S.dates = S.dates.filter((d) => d.cat !== 'Prova'); renderMain(); });
  await pg.waitForTimeout(250);
  const d2 = await pg.evaluate(() => { const row = [...document.querySelectorAll('#main .frow')].find((r) => (r.querySelector('.fl') || {}).textContent === 'Tipo'); return row ? [...row.querySelectorAll('.chip')].map((c) => c.textContent.trim().replace(/\s+/g, ' ') + (c.classList.contains('on') ? '*' : '')) : null; });
  ok('Filtro de tipo ligado sem itens: a linha continua e o chip ligado aparece', d2 && d2.some((x) => /Provas 0\*/.test(x)), JSON.stringify(d2));
  await pg.evaluate(() => { UI.dtipo = ''; renderMain(); });
  await pg.waitForTimeout(200);
  const d3 = await pg.evaluate(() => !![...document.querySelectorAll('#main .frow .fl')].find((x) => x.textContent.trim() === 'Tipo'));
  ok('Voltando para "Todos" com um tipo só: a linha some de novo', d3 === false);

  // ================= Habilidades =================
  await go('habilidades');
  const mk = (i, cat, st) => `normSk({id:'sk${i}',name:'Hab ${i}',cat:'${cat}',status:'${st}',level:1,target:3})`;
  const setSk = (list) => pg.evaluate((list) => { S.skills = list.map((x, i) => normSk({ id: 'sk' + i, name: 'Hab ' + i, cat: x[0], status: x[1], level: 1, target: 3 })); UI.skCat = ''; UI.skSt = ''; UI.skQ = ''; renderMain(); }, list);
  const skState = () => pg.evaluate(() => ({ q: !!document.getElementById('skq'), sort: !!document.getElementById('sksort'), types: !!document.querySelector('#main .lztypes'), cats: [...document.querySelectorAll('#main .lztypes .lzchip')].map((c) => c.textContent.trim().replace(/\s+/g, ' ')), sits: [...document.querySelectorAll('#main .tfbar .chip')].map((c) => c.textContent.trim()) }));
  await setSk([['medica', 'pratica'], ['medica', 'pratica'], ['manual', 'aprender']]);
  await pg.waitForTimeout(250);
  const k1 = await skState();
  ok('Habilidades (3): sem categorias, situação, busca nem ordenação', !k1.q && !k1.sort && !k1.types && k1.sits.length === 0, JSON.stringify(k1));
  await pg.screenshot({ path: SAIDA + '/f1d/habilidades_poucas.png', clip: { x: 240, y: 56, width: 1040, height: 400 } });
  await setSk([['medica', 'pratica'], ['medica', 'pratica'], ['manual', 'aprender'], ['medica', 'pausada'], ['tec', 'pratica'], ['tec', 'dominada']]);
  await pg.waitForTimeout(250);
  const k2 = await skState();
  ok('Habilidades (6): categorias só com itens (Todas, Médica, Manual, Tecnologia)', k2.cats.length === 4 && /Todas ?6/.test(k2.cats[0]) && k2.cats.some((c) => /Médica ?3/.test(c)) && k2.cats.some((c) => /Manual e artesanato ?1/.test(c)) && k2.cats.some((c) => /Tecnologia e dados ?2/.test(c)) && !k2.cats.some((c) => /Pessoal|Outra/.test(c)), JSON.stringify(k2.cats));
  ok('Habilidades (6): situações só com itens (Todas, Praticando, Quero aprender, Pausada, Dominada)', k2.sits.length === 5 && k2.sits.join('|') === 'Todas|Praticando|Quero aprender|Pausada|Dominada', JSON.stringify(k2.sits));
  ok('Habilidades (6): busca e ordenação aparecem', k2.q && k2.sort);
  await pg.screenshot({ path: SAIDA + '/f1d/habilidades_seis.png', clip: { x: 240, y: 56, width: 1040, height: 400 } });
  // filtro ligado com poucas: a barra continua para dar para limpar
  await setSk([['medica', 'pratica'], ['medica', 'pratica']]);
  await pg.evaluate(() => { UI.skCat = 'manual'; renderMain(); });
  await pg.waitForTimeout(250);
  const k3 = await skState();
  ok('Habilidades (2) com categoria ligada: a barra continua (dá para limpar)', k3.q && k3.types && k3.cats.some((c) => /Manual e artesanato ?0/.test(c)), JSON.stringify(k3.cats));
  await pg.evaluate(() => { S.skills = []; UI.skCat = ''; });

  // ================= Notas =================
  await go('notas');
  const nSt = () => pg.evaluate(() => ({ sel: !!document.getElementById('ntypeSel'), sort: !!document.getElementById('nsortSel'), cat: !!document.getElementById('ncatSel'), view: !!document.querySelector('#main .nfbar .vseg'), selB: !!document.querySelector('#main [data-a="nsel-toggle"]'), bar: !!document.querySelector('#main .nfbar'), inTb: !!document.querySelector('#main .toolbar [data-a="nsel-toggle"]') && !!document.querySelector('#main .toolbar [data-a="ft-toggle"]'), fold: !!document.querySelector('#main [data-a="ft-toggle"]'), flat: !!document.querySelector('#main [data-a="flat-toggle"]'), n: notaItemsAll().length }));
  const n1 = await nSt();
  ok('Notas (1 nota): sem barra de filtros; Selecionar e pastas sobem para a linha da busca', n1.n === 1 && !n1.bar && !n1.sel && !n1.sort && !n1.cat && !n1.view && !n1.flat && n1.inTb, JSON.stringify(n1));
  await pg.screenshot({ path: SAIDA + '/f1d/notas_poucas.png', clip: { x: 240, y: 56, width: 1040, height: 360 } });
  await pg.evaluate(() => { for (let i = 0; i < 6; i++) { const n = JSON.parse(JSON.stringify(S.notes[0])); n.id = 'nt' + i; n.title = 'Nota ' + i; S.notes.push(n); } renderMain(); });
  await pg.waitForTimeout(300);
  const n2 = await nSt();
  ok('Notas (7): filtros, ordenação e modo de exibição aparecem', n2.n >= 6 && n2.sel && n2.sort && n2.cat && n2.view && n2.flat, JSON.stringify(n2));
  await pg.screenshot({ path: SAIDA + '/f1d/notas_varias.png', clip: { x: 240, y: 56, width: 1040, height: 360 } });
  // com filtro ligado e poucas notas a barra continua
  await pg.evaluate(() => { S.notes = S.notes.slice(0, 2); UI.ntype = 'note'; renderMain(); });
  await pg.waitForTimeout(250);
  const n3 = await nSt();
  ok('Notas (2) com tipo ligado: a barra continua (dá para limpar)', n3.sel && n3.sort, JSON.stringify(n3));
  await pg.evaluate(() => { UI.ntype = ''; renderMain(); });
  await pg.waitForTimeout(250);
  const n4 = await nSt();
  ok('Notas: sem filtro e com poucas, a barra de filtros some de novo', !n4.bar && n4.inTb, JSON.stringify(n4));
  // o botão de pastas continua funcionando na barra enxuta
  await pg.click('#main [data-a="ft-toggle"]'); await pg.waitForTimeout(250);
  const off = await pg.evaluate(() => [!!document.querySelector('#main .nlay.nofo'), !!document.querySelector('#main [data-a="ft-toggle"]')]);
  ok('Barra de pastas: esconder funciona e o botão continua para mostrar de novo', off[0] && off[1], JSON.stringify(off));
  await pg.click('#main [data-a="ft-toggle"]'); await pg.waitForTimeout(200);
  // Selecionar continua funcionando na barra enxuta
  await pg.click('#main [data-a="nsel-toggle"]'); await pg.waitForTimeout(250);
  const sl = await nSt();
  ok('Selecionar liga o modo de seleção e mantém a barra completa enquanto estiver ligado', sl.bar && sl.sel && sl.sort, JSON.stringify(sl));


  // ================= Artigos =================
  await go('artigos');
  const aSt = () => pg.evaluate(() => ({ bar: !!document.querySelector('#main .nfbar'), chips: [...document.querySelectorAll('#main .nfbar .frow .chip')].map((c) => c.textContent.trim().replace(/\s+/g, ' ')), sels: [...document.querySelectorAll('#main .nfbar select')].map((x) => x.id), q: !!document.getElementById('arq'), views: !!document.querySelector('#main .nfbar [data-a="art-view"]'), n: (S.arts || []).length }));
  const setArt = (list) => pg.evaluate((list) => { S.arts = list.map((x, i) => { x = Object.assign({ id: 'ar' + i, title: 'Artigo ' + i, status: 'a_ler' }, x); if (x.design === '__first') x.design = ART_DESIGNS[0]; return normArt(x); }); UI.arSt = ''; UI.arFav = false; UI.arJ = ''; UI.arCat = ''; UI.arFoco = ''; UI.arDes = ''; UI.arQ = ''; renderMain(); }, list);
  const a0 = await aSt();
  ok('Artigos (0): sem barra de filtros, busca nem modo de exibição', a0.n === 0 && !a0.bar && !a0.q && !a0.views, JSON.stringify(a0));
  await pg.screenshot({ path: SAIDA + '/f1d/artigos_vazio.png', clip: { x: 240, y: 56, width: 1040, height: 360 } });
  await setArt([{}, {}, {}, {}]);
  await pg.waitForTimeout(250);
  const a4 = await aSt();
  ok('Artigos (4): continua sem barra', !a4.bar && a4.n === 4, JSON.stringify(a4));
  await setArt([{}, {}, {}, {}, {}, { status: 'lendo' }]);
  await pg.waitForTimeout(250);
  const a6 = await aSt();
  ok('Artigos (6): barra aparece com chips Todos (6), A ler (5) e Em leitura (1) — sem Lido nem Favoritos', a6.bar && a6.chips.join('|') === 'Todos (6)|A ler (5)|Em leitura (1)', JSON.stringify(a6.chips));
  ok('Artigos (6): sem Revista nem Tipo de estudo (nada preenchido); busca e exibição presentes', !a6.sels.includes('arj') && !a6.sels.includes('ardes') && a6.q && a6.views, JSON.stringify(a6.sels));
  await setArt([{ fav: true, journal: 'Lancet', design: '__first' }, { status: 'lido' }, {}, {}, {}, {}]);
  await pg.waitForTimeout(250);
  const a6b = await aSt();
  ok('Artigos: com favorito, revista e tipo de estudo preenchidos, os filtros correspondentes aparecem', a6b.chips.some((c) => /Favoritos/.test(c)) && a6b.chips.some((c) => /Lido \(1\)/.test(c)) && a6b.sels.includes('arj') && a6b.sels.includes('ardes'), JSON.stringify([a6b.chips, a6b.sels]));
  await pg.screenshot({ path: SAIDA + '/f1d/artigos_seis.png', clip: { x: 240, y: 56, width: 1040, height: 420 } });
  await setArt([{}, {}]);
  await pg.evaluate(() => { UI.arSt = 'lido'; renderMain(); });
  await pg.waitForTimeout(250);
  const a2f = await aSt();
  ok('Artigos (2) com filtro de leitura ligado: a barra continua e mostra o chip ligado', a2f.bar && a2f.chips.some((c) => /Lido \(0\)/.test(c)), JSON.stringify(a2f.chips));
  await setArt([{}, {}]);
  await pg.evaluate(() => { S.prefs.artview = 'tbl'; try { if (artView() !== 'tbl') ACT['art-view']({ dataset: { v: 'tbl' } }); } catch (e) {} renderMain(); });
  await pg.waitForTimeout(250);
  const aTbl = await pg.evaluate(() => ({ v: artView(), bar: !!document.querySelector('#main .nfbar'), views: !!document.querySelector('#main .nfbar [data-a="art-view"]') }));
  ok('Artigos (2) em modo Tabela: a barra continua (dá para voltar para Cartões)', aTbl.v === 'tbl' && aTbl.bar && aTbl.views, JSON.stringify(aTbl));
  await pg.evaluate(() => { ACT['art-view']({ dataset: { v: 'cards' } }); renderMain(); });
  await pg.waitForTimeout(250);
  const aBack = await aSt();
  ok('Artigos (2): voltando para Cartões a barra some de novo', !aBack.bar, JSON.stringify(aBack));
  await b.close();
  const bad = res.filter((r) => !r[0]);
  for (const r of res) console.log((r[0] ? 'ok   ' : 'FALHA') + ' ' + r[1] + (r[2] ? '  [' + r[2] + ']' : ''));
  console.log('\n' + (res.length - bad.length) + '/' + res.length + ' verificações ok; erros de página: ' + JSON.stringify(errs));
})();
