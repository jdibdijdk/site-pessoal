// Painel: mini calendário do mês na coluna da direita, com um ponto nos dias em que há algo (atividade, tarefa pendente, prazo,
// conta a pagar, revisão), como no Google Agenda. Passar o mouse (ou focar com o teclado) mostra o resumo do dia; clicar abre a
// Semana naquele dia; as setas do teclado andam pelos dias. Os dados são os do site; o relógio da página fica em 23/12/2026 (quarta).
'use strict';
const fs = require('fs');
const path = require('path');
const { SITE, SAIDA, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');
const R = resultados('Painel: mini calendário');

const lum = (c) => {
  const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const irPainel = async (pg) => { await pg.evaluate(() => { ACT['tab-go']({ dataset: { v: 'painel' } }); }); await pg.waitForTimeout(400); };
const titulo = (pg) => pg.evaluate(() => document.querySelector('#mcalTit').textContent);
const dica = (pg) => pg.evaluate(() => { const t = document.querySelector('#mcalTip'); return { visivel: !t.hidden, texto: t.textContent.replace(/\s+/g, ' ').trim() }; });
const foco = (pg) => pg.evaluate(() => { const e = document.activeElement; return e && e.classList.contains('mcal-d') ? e.dataset.v : (e ? e.tagName + '.' + e.className : null); });
const dia = (d) => '.mcal-d[data-v="' + d + '"]';

(async () => {
  fs.mkdirSync(path.join(SAIDA, 'pr2'), { recursive: true });
  const nav = await abrirNavegador();

  // ------------------------------------------------ computador, tema claro
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 1440, height: 900 } });
    await abrir(pg, SITE);
    await irPainel(pg);

    const f = await pg.evaluate(() => {
      const c = document.querySelector('#mcal'), dias = [...c.querySelectorAll('.mcal-d')];
      return {
        primeiro: document.querySelector('.pmside').firstElementChild.id, filho: document.querySelector('.pmside').closest('.painel') ? 'painel' : '',
        titulo: c.querySelector('#mcalTit').textContent, n: dias.length, iniciais: [...c.querySelectorAll('.mcal-w')].map((x) => x.textContent).join(''),
        primeiroDia: dias[0].dataset.v, ultimoDia: dias[41].dataset.v, hoje: dias.filter((b) => b.classList.contains('td')).map((b) => b.dataset.v),
        atual: dias.filter((b) => b.getAttribute('aria-current') === 'date').map((b) => b.dataset.v), tab: dias.filter((b) => b.tabIndex === 0).map((b) => b.dataset.v),
        fora: dias.filter((b) => b.classList.contains('out')).length, rotulo: c.querySelector('.mcal-d[data-v="2026-12-23"]').getAttribute('aria-label'), semDados: c.querySelector('.mcal-d[data-v="2026-12-20"]').getAttribute('aria-label'),
        solo: !!document.querySelector('.pmgrid.solo')
      };
    });
    R.ok('o calendário é o primeiro cartão da coluna da direita, ao lado do Pomodoro', f.primeiro === 'mcal' && /painel/.test(f.filho), JSON.stringify([f.primeiro, f.filho]));
    R.ok('mostra o mês de hoje e o ano no cabeçalho', f.titulo === 'Dezembro 2026', f.titulo);
    R.ok('6 semanas de 7 dias, começando no domingo (29/11) e terminando no sábado (09/01)', f.n === 42 && f.primeiroDia === '2026-11-29' && f.ultimoDia === '2027-01-09', JSON.stringify([f.n, f.primeiroDia, f.ultimoDia]));
    R.ok('iniciais dos dias da semana: D S T Q Q S S', f.iniciais === 'DSTQQSS', f.iniciais);
    R.ok('hoje (23/12) é o único dia marcado, com aria-current="date"', f.hoje.length === 1 && f.hoje[0] === '2026-12-23' && f.atual.join() === '2026-12-23', JSON.stringify([f.hoje, f.atual]));
    R.ok('só um dia entra na ordem do Tab (hoje); os outros 41 ficam fora', f.tab.length === 1 && f.tab[0] === '2026-12-23', JSON.stringify(f.tab));
    R.ok('os 11 dias de fora do mês (2 de novembro e 9 de janeiro) aparecem esmaecidos', f.fora === 11, f.fora);
    R.ok('cada dia tem nome falado: dia da semana, dia e mês; avisa quando há atividade', f.rotulo === 'Quarta, 23 de dezembro, com atividade' && f.semDados === 'Domingo, 20 de dezembro', JSON.stringify([f.rotulo, f.semDados]));
    R.ok('a grade antiga "solo" não existe mais: a coluna da direita sempre tem o calendário', f.solo === false);

    // ponto nos dias com algo: os dados de exemplo têm atividades, contas, tarefas e datas entre 21/12 e 08/01
    const pontos = await pg.evaluate(() => {
      const cor = (d) => { const u = document.querySelector('.mcal-d[data-v="' + d + '"] u'); return getComputedStyle(u).backgroundColor; };
      const tem = (d) => document.querySelector('.mcal-d[data-v="' + d + '"]').classList.contains('has');
      return { ativoHoje: cor('2026-12-23'), ativoFuturo: cor('2026-12-25'), passado: cor('2026-12-22'), vazio: cor('2026-12-20'), tem25: tem('2026-12-25'), tem20: tem('2026-12-20'), tem22: tem('2026-12-22'),
        passadoCls: document.querySelector('.mcal-d[data-v="2026-12-22"]').classList.contains('past'), futuroCls: document.querySelector('.mcal-d[data-v="2026-12-25"]').classList.contains('past') };
    });
    R.ok('dia com algo marcado tem ponto laranja; dia vazio, ponto transparente', pontos.tem25 && !pontos.tem20 && pontos.ativoFuturo !== 'rgba(0, 0, 0, 0)' && pontos.vazio === 'rgba(0, 0, 0, 0)', JSON.stringify(pontos));
    R.ok('dia que já passou tem o ponto cinza; hoje e o futuro, laranja', pontos.tem22 && pontos.passadoCls && !pontos.futuroCls && pontos.passado !== pontos.ativoFuturo && pontos.ativoHoje === pontos.ativoFuturo, JSON.stringify(pontos));

    // o que entra no ponto: confere contra os mesmos dados que o site usa
    const coleta = await pg.evaluate(() => {
      const c = mcalColeta('2026-11-29', '2027-01-09');
      const ativ = occurrences('2026-12-25', '2026-12-25').length;
      const bill = finEvents('2026-12-25', '2026-12-25').filter((e) => e.kind === 'out' && !e.paid).length;
      return { c25: c['2026-12-25'], ativ, bill, dias: Object.keys(c).length };
    });
    R.ok('o resumo de 25/12 bate com os dados do site (atividades e contas a pagar)', coleta.c25 && coleta.c25.atividade === coleta.ativ && (coleta.c25.conta || 0) === coleta.bill && coleta.ativ >= 1, JSON.stringify(coleta));

    // ----- resumo do dia ao passar o mouse
    await pg.hover(dia('2026-12-25'));
    await pg.waitForTimeout(150);
    const d1 = await dica(pg);
    const pos = await pg.evaluate(() => { const t = document.querySelector('#mcalTip').getBoundingClientRect(), c = document.querySelector('#mcal').getBoundingClientRect(), b = document.querySelector('.mcal-d[data-v="2026-12-25"]').getBoundingClientRect(); return { dentro: t.left >= c.left && t.right <= c.right, abaixo: t.top >= b.bottom - 1, z: getComputedStyle(document.querySelector('#mcalTip')).zIndex }; });
    R.ok('passar o mouse num dia com atividade mostra o resumo: dia da semana, data e quantidades por tipo', d1.visivel && /^Sexta, 25 Dez/.test(d1.texto) && /\d+ atividades?/.test(d1.texto) && /1 conta\b/.test(d1.texto), d1.texto);
    R.ok('o resumo fica dentro do cartão, logo abaixo do dia, acima dos outros cartões', pos.dentro && pos.abaixo && Number(pos.z) >= 50, JSON.stringify(pos));
    await pg.hover(dia('2026-12-20'));
    await pg.waitForTimeout(150);
    R.ok('dia sem nada não mostra resumo', !(await dica(pg)).visivel);
    await pg.hover(dia('2026-12-24'));
    await pg.mouse.move(5, 5);
    await pg.waitForTimeout(150);
    R.ok('tirar o mouse do dia esconde o resumo', !(await dica(pg)).visivel);
    // toque na tela não tem "passar o mouse": nada de resumo preso depois do toque
    const toque = await pg.evaluate(() => { const b = document.querySelector('.mcal-d[data-v="2026-12-25"]'); b.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'touch' })); return !document.querySelector('#mcalTip').hidden; });
    R.ok('toque na tela não abre o resumo (só o mouse e o teclado)', toque === false);

    // ----- trocar de mês
    await pg.click('#mcal [data-a="mcal-nav"][data-v="1"]');
    const jan = await pg.evaluate(() => ({ t: document.querySelector('#mcalTit').textContent, primeiro: document.querySelector('.mcal-d').dataset.v, tab: [...document.querySelectorAll('.mcal-d')].filter((b) => b.tabIndex === 0).map((b) => b.dataset.v), foco: document.activeElement.dataset.a + ':' + document.activeElement.dataset.v, hoje: document.querySelectorAll('.mcal-d.td').length, jan1: document.querySelector('.mcal-d[data-v="2027-01-01"]').classList.contains('has'), ano: UI.mcalYm }));
    R.ok('"próximo mês" vira o ano: Janeiro 2027, grade começa no domingo 27/12, ponto na prova de 01/01', jan.t === 'Janeiro 2027' && jan.primeiro === '2026-12-27' && jan.jan1 && jan.ano === '2027-01', JSON.stringify(jan));
    R.ok('depois de trocar o mês o foco continua no botão e o dia do Tab passa a ser o dia 1', jan.foco === 'mcal-nav:1' && jan.tab.join() === '2027-01-01', JSON.stringify([jan.foco, jan.tab]));
    R.ok('em Janeiro, que não mostra o dia 23/12, nenhum dia fica com o círculo de hoje', jan.hoje === 0, jan.hoje);
    await pg.click('#mcal [data-a="mcal-nav"][data-v="-1"]');
    await pg.click('#mcal [data-a="mcal-nav"][data-v="-1"]');
    const nov = await pg.evaluate(() => ({ t: document.querySelector('#mcalTit').textContent, primeiro: document.querySelector('.mcal-d').dataset.v }));
    R.ok('"mês anterior" duas vezes volta para Novembro 2026 (começa no domingo 01/11)', nov.t === 'Novembro 2026' && nov.primeiro === '2026-11-01', JSON.stringify(nov));
    await pg.evaluate(() => { renderMain(); });
    R.ok('redesenhar o Painel (marcar uma tarefa, por exemplo) não tira o usuário do mês em que estava', (await titulo(pg)) === 'Novembro 2026');
    await pg.click('#mcal [data-a="mcal-nav"][data-v="0"]');
    const volta = await pg.evaluate(() => ({ t: document.querySelector('#mcalTit').textContent, ym: UI.mcalYm, tab: [...document.querySelectorAll('.mcal-d')].filter((b) => b.tabIndex === 0).map((b) => b.dataset.v) }));
    R.ok('"Hoje" volta para Dezembro 2026 e o Tab volta para o dia de hoje', volta.t === 'Dezembro 2026' && volta.ym === '' && volta.tab.join() === '2026-12-23', JSON.stringify(volta));

    // ----- teclado
    await pg.focus('#mcal [data-a="mcal-nav"][data-v="1"]');
    await pg.keyboard.press('Tab');
    R.ok('Tab depois dos botões do mês cai direto no dia de hoje (um só ponto de parada na grade)', (await foco(pg)) === '2026-12-23', await foco(pg));
    R.ok('focar um dia com o teclado também mostra o resumo', (await dica(pg)).visivel, JSON.stringify(await dica(pg)));
    await pg.keyboard.press('ArrowRight');
    R.ok('seta direita: 24/12', (await foco(pg)) === '2026-12-24', await foco(pg));
    await pg.keyboard.press('ArrowDown');
    R.ok('seta para baixo: uma semana depois (31/12)', (await foco(pg)) === '2026-12-31', await foco(pg));
    await pg.keyboard.press('ArrowLeft');
    await pg.keyboard.press('ArrowUp');
    R.ok('seta esquerda e para cima: 23/12 de novo', (await foco(pg)) === '2026-12-23', await foco(pg));
    const rov = await pg.evaluate(() => [...document.querySelectorAll('.mcal-d')].filter((b) => b.tabIndex === 0).map((b) => b.dataset.v));
    R.ok('o ponto de parada do Tab acompanha o foco', rov.length === 1 && rov[0] === '2026-12-23', JSON.stringify(rov));
    await pg.keyboard.press('Home');
    const home = await foco(pg);
    await pg.keyboard.press('End');
    R.ok('Home vai ao domingo da semana e End, ao sábado', home === '2026-12-20' && (await foco(pg)) === '2026-12-26', home + ' / ' + (await foco(pg)));
    await pg.keyboard.press('Escape');
    R.ok('Esc fecha o resumo', !(await dica(pg)).visivel);
    await pg.keyboard.press('PageDown');
    R.ok('PageDown: mesmo dia do mês seguinte (26/01/2027) e o título troca', (await foco(pg)) === '2027-01-26' && (await titulo(pg)) === 'Janeiro 2027', (await foco(pg)) + ' ' + (await titulo(pg)));
    await pg.keyboard.press('PageUp');
    await pg.keyboard.press('PageUp');
    R.ok('PageUp duas vezes: 26/11/2026', (await foco(pg)) === '2026-11-26' && (await titulo(pg)) === 'Novembro 2026', (await foco(pg)) + ' ' + (await titulo(pg)));
    await pg.keyboard.press('Home');
    await pg.keyboard.press('ArrowUp');
    R.ok('Home e seta para cima: domingo 22/11 e depois 15/11 (dentro da grade, o mês não muda)', (await foco(pg)) === '2026-11-15' && (await titulo(pg)) === 'Novembro 2026', (await foco(pg)) + ' ' + (await titulo(pg)));
    await pg.focus(dia('2026-11-01'));
    await pg.keyboard.press('ArrowUp');
    R.ok('da primeira linha, seta para cima muda para Outubro 2026 e foca 25/10', (await foco(pg)) === '2026-10-25' && (await titulo(pg)) === 'Outubro 2026', (await foco(pg)) + ' ' + (await titulo(pg)));
    await pg.click('#mcal [data-a="mcal-nav"][data-v="0"]');
    // fim de mês curto: 31/01 + PageDown cai em 28/02 (2027 não é bissexto)
    await pg.click('#mcal [data-a="mcal-nav"][data-v="1"]');
    await pg.focus(dia('2027-01-31'));
    await pg.keyboard.press('PageDown');
    R.ok('PageDown em 31/01 cai em 28/02 (mês mais curto)', (await foco(pg)) === '2027-02-28' && (await titulo(pg)) === 'Fevereiro 2027', (await foco(pg)) + ' ' + (await titulo(pg)));
    await pg.click('#mcal [data-a="mcal-nav"][data-v="0"]');

    // ----- abrir a Semana
    await pg.focus(dia('2026-12-29'));
    await pg.keyboard.press('Enter');
    await pg.waitForTimeout(400);
    const sem = await pg.evaluate(() => ({ tab: UI.tab, dia: UI.day, ini: UI.weekStart, titulo: document.querySelector('.wlabel b') ? document.querySelector('.wlabel b').textContent : null }));
    R.ok('Enter (ou clique) num dia abre a Semana naquele dia: semana de 28/12 a 03/01', sem.tab === 'semana' && sem.dia === '2026-12-29' && sem.ini === '2026-12-28' && /28 Dez – 3 Jan 2027/.test(sem.titulo || ''), JSON.stringify(sem));
    await irPainel(pg);
    await pg.click('#mcal .mcal-f [data-a="tab-go"]');
    await pg.waitForTimeout(300);
    R.ok('"Abrir a semana" no rodapé do cartão abre a aba Semana', (await pg.evaluate(() => UI.tab)) === 'semana');
    await irPainel(pg);
    await pg.click(dia('2026-12-26'));
    await pg.waitForTimeout(300);
    R.ok('clicar com o mouse também abre a Semana (26/12)', (await pg.evaluate(() => [UI.tab, UI.day].join())) === 'semana,2026-12-26');

    // ----- os dados mandam: tarefa concluída e conta paga tiram o ponto; prazo novo põe
    await irPainel(pg);
    const dados = await pg.evaluate(() => {
      const por = () => mcalColeta('2026-12-10', '2026-12-10')['2026-12-10'] || {};
      const antes = por();
      S.tasks.push({ id: 'tCal', title: 'Tarefa do calendário', notes: '', deadline: '2026-12-10', deadlineTime: '', catId: '', docId: '', link: '', done: false, activityIds: [], goalIds: [], dateIds: [], moneys: [] });
      S.dates.push({ id: 'dCal', title: 'Prazo do calendário', date: '2026-12-10', time: '', cat: 'Prova', notes: '' });
      const depois = por();
      S.tasks.find((t) => t.id === 'tCal').done = true;
      const feita = por();
      renderMain();
      const dot = document.querySelector('.mcal-d[data-v="2026-12-10"]').classList.contains('has');
      S.dates = S.dates.filter((d) => d.id !== 'dCal');
      renderMain();
      const semNada = document.querySelector('.mcal-d[data-v="2026-12-10"]').classList.contains('has');
      return { antes, depois, feita, dot, semNada };
    });
    R.ok('tarefa pendente com prazo e data marcada (prova) entram no dia: 1 tarefa e 1 prazo', dados.depois.tarefa === 1 && dados.depois.prazo === 1 && !dados.antes.tarefa, JSON.stringify(dados));
    R.ok('tarefa concluída sai da conta; o prazo continua marcando o dia', dados.feita.tarefa === undefined && dados.feita.prazo === 1 && dados.dot === true, JSON.stringify(dados));
    R.ok('sem tarefa pendente e sem prazo, o dia fica sem ponto', dados.semNada === false, JSON.stringify(dados));
    const conta = await pg.evaluate(() => {
      const ev = finEvents('2026-12-25', '2026-12-25').find((e) => e.kind === 'out' && !e.paid);
      const antes = (mcalColeta('2026-12-25', '2026-12-25')['2026-12-25'] || {}).conta || 0;
      S.fin.paid[ev.key] = { on: '2026-12-25', amt: ev.amount, acc: ev.acc, k: 'out' };
      const depois = (mcalColeta('2026-12-25', '2026-12-25')['2026-12-25'] || {}).conta || 0;
      delete S.fin.paid[ev.key];
      return { antes, depois };
    });
    R.ok('conta paga sai do dia (a de 25/12 deixa de contar)', conta.antes === 1 && conta.depois === 0, JSON.stringify(conta));
    R.ok('plural e singular no resumo: "1 conta", "3 atividades"', await pg.evaluate(() => { renderMain(); const b = document.querySelector('.mcal-d[data-v="2026-12-25"]'); mcalTip(b); const t = document.querySelector('#mcalTip').textContent; return /3 atividades/.test(t) && /1 conta/.test(t) && !/1 contas/.test(t); }));
    R.ok('Painel sem erros de página', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------ calendário sem nenhum dado: só o círculo de hoje
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 1440, height: 900 } });
    await abrir(pg, SITE, { amostra: false });
    await irPainel(pg);
    const v = await pg.evaluate(() => ({ n: document.querySelectorAll('.mcal-d').length, com: document.querySelectorAll('.mcal-d.has').length, hoje: document.querySelectorAll('.mcal-d.td').length, lado: document.querySelector('.pmside').children.length }));
    R.ok('sem dados: calendário completo, nenhum ponto, só hoje destacado, e a coluna não fica vazia', v.n === 42 && v.com === 0 && v.hoje === 1 && v.lado >= 1, JSON.stringify(v));
    R.ok('sem dados: sem erros de página', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------ celular (390 px): o cartão desce para baixo do Pomodoro
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await abrir(pg, SITE);
    await irPainel(pg);
    const m = await pg.evaluate(() => {
      const c = document.querySelector('#mcal').getBoundingClientRect(), p = document.querySelector('.pmc').getBoundingClientRect(), b = document.querySelector('.mcal-d').getBoundingClientRect();
      const g = document.querySelector('#mcalGrade').getBoundingClientRect();
      return { abaixo: c.top >= p.bottom - 1, largura: Math.round(c.width), cabe: document.documentElement.scrollWidth <= window.innerWidth + 1, celula: [Math.round(b.width), Math.round(b.height)], grade: [Math.round(g.left), Math.round(g.right)], rodape: document.querySelector('.mcal-f').scrollWidth <= document.querySelector('.mcal-f').clientWidth + 1 };
    });
    R.ok('celular: o calendário vem depois do Pomodoro, sem rolagem lateral', m.abaixo && m.cabe, JSON.stringify(m));
    R.ok('celular: cada dia tem pelo menos 40 × 38 px para o dedo e a grade cabe no cartão', m.celula[0] >= 40 && m.celula[1] >= 38 && m.grade[0] >= 0 && m.grade[1] <= 390 && m.rodape, JSON.stringify(m));
    await pg.tap(dia('2026-12-29'));
    await pg.waitForTimeout(400);
    const t = await pg.evaluate(() => ({ tab: UI.tab, dia: UI.day, vista: UI.view }));
    R.ok('celular: tocar num dia abre a Semana na vista do dia', t.tab === 'semana' && t.dia === '2026-12-29' && t.vista === 'dia', JSON.stringify(t));
    R.ok('celular: sem erros de página', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------ tema escuro
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 1440, height: 900 } });
    await abrir(pg, SITE, { tema: 'dark' });
    await irPainel(pg);
    const e = await pg.evaluate(() => {
      const cs = (s, p) => getComputedStyle(document.querySelector(s))[p];
      return { fundo: cs('#mcal', 'backgroundColor'), hojeBg: cs('.mcal-d.td > i', 'backgroundColor'), hojeTx: cs('.mcal-d.td > i', 'color'), dia: cs('.mcal-d[data-v="2026-12-24"]', 'color'), out: cs('.mcal-d.out', 'color'), ini: cs('.mcal-w', 'color'),
        ponto: cs('.mcal-d[data-v="2026-12-25"] u', 'backgroundColor'), passado: cs('.mcal-d[data-v="2026-12-22"] u', 'backgroundColor'), titulo: cs('#mcalTit', 'color'), tema: document.documentElement.getAttribute('data-theme'), esconde: document.documentElement.scrollWidth <= window.innerWidth };
    });
    R.ok('escuro: tema aplicado e cartão escuro', e.tema === 'dark' && lum(e.fundo) < 0.1, JSON.stringify(e));
    R.ok('escuro: hoje usa o pêssego escuro do site, com contraste ≥ 4,5', contraste(e.hojeTx, e.hojeBg) >= 4.5, contraste(e.hojeTx, e.hojeBg).toFixed(2));
    R.ok('escuro: números e iniciais legíveis sobre o cartão (≥ 4,5); dias de outro mês ≥ 3', contraste(e.dia, e.fundo) >= 4.5 && contraste(e.ini, e.fundo) >= 4.5 && contraste(e.out, e.fundo) >= 3, [contraste(e.dia, e.fundo), contraste(e.ini, e.fundo), contraste(e.out, e.fundo)].map((x) => x.toFixed(2)).join(' / '));
    R.ok('escuro: pontos aparecem (laranja e cinza) sobre o cartão com contraste ≥ 3', contraste(e.ponto, e.fundo) >= 3 && contraste(e.passado, e.fundo) >= 3, [contraste(e.ponto, e.fundo), contraste(e.passado, e.fundo)].map((x) => x.toFixed(2)).join(' / '));
    await pg.hover(dia('2026-12-25'));
    await pg.waitForTimeout(150);
    const tp = await pg.evaluate(() => { const t = document.querySelector('#mcalTip'), s = getComputedStyle(t), l = getComputedStyle(t.querySelector('span')); return { bg: s.backgroundColor, b: getComputedStyle(t.querySelector('b')).color, linha: l.color, fundoCartao: getComputedStyle(document.querySelector('#mcal')).backgroundColor }; });
    R.ok('escuro: resumo do dia escuro e legível (≥ 4,5)', lum(tp.bg) < 0.1 && contraste(tp.b, tp.bg) >= 4.5 && contraste(tp.linha, tp.bg) >= 4.5, [contraste(tp.b, tp.bg), contraste(tp.linha, tp.bg)].map((x) => x.toFixed(2)).join(' / '));
    R.ok('escuro: sem erros de página', erros.length === 0, erros.join(' | '));
    await pg.locator('#mcal').screenshot({ path: path.join(SAIDA, 'pr2', 'calendario-escuro.png') });
    await ctx.close();
  }

  // ------------------------------------------------ tema claro: contraste dos textos do cartão
  {
    const { ctx, pg } = await novaPagina(nav, { viewport: { width: 1440, height: 900 } });
    await abrir(pg, SITE);
    await irPainel(pg);
    const c = await pg.evaluate(() => {
      const cs = (s, p) => getComputedStyle(document.querySelector(s))[p];
      return { fundo: cs('#mcal', 'backgroundColor'), hojeBg: cs('.mcal-d.td > i', 'backgroundColor'), hojeTx: cs('.mcal-d.td > i', 'color'), dia: cs('.mcal-d[data-v="2026-12-24"]', 'color'), ini: cs('.mcal-w', 'color'), rodape: cs('.mcal-f', 'color'), passado: cs('.mcal-d[data-v="2026-12-22"] u', 'backgroundColor'), ponto: cs('.mcal-d[data-v="2026-12-25"] u', 'backgroundColor'), out: cs('.mcal-d.out', 'color') };
    });
    R.ok('claro: o círculo de hoje tem contraste ≥ 4,5 (número branco sobre laranja escuro)', contraste(c.hojeTx, c.hojeBg) >= 4.5, contraste(c.hojeTx, c.hojeBg).toFixed(2));
    R.ok('claro: números, iniciais e rodapé ≥ 4,5 sobre o cartão', contraste(c.dia, c.fundo) >= 4.5 && contraste(c.ini, c.fundo) >= 4.5 && contraste(c.rodape, c.fundo) >= 4.5, [contraste(c.dia, c.fundo), contraste(c.ini, c.fundo), contraste(c.rodape, c.fundo)].map((x) => x.toFixed(2)).join(' / '));
    R.ok('claro: dias de outro mês ≥ 3 e pontos ≥ 3 sobre o cartão', contraste(c.out, c.fundo) >= 3 && contraste(c.ponto, c.fundo) >= 3 && contraste(c.passado, c.fundo) >= 3, [contraste(c.out, c.fundo), contraste(c.ponto, c.fundo), contraste(c.passado, c.fundo)].map((x) => x.toFixed(2)).join(' / '));
    await ctx.close();
  }

  await nav.close();
  process.exitCode = R.resumo() ? 1 : 0;
})().catch((e) => { console.error('ERRO', e); process.exit(1); });
