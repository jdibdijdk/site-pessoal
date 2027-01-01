// Semana › Mês: a quarta visão da Semana (ao lado de Grade, Lista e Dia). O mês inteiro numa grade de segunda a domingo, com o que há em cada dia
// (atividades, datas, prazos e revisões), "+N" quando não cabe, clique no dia para o resumo do dia, setas do teclado para andar pelos dias e
// PageUp/PageDown para trocar de mês. Usa os mesmos filtros da semana. Os dados são os do site; o relógio da página fica em 23/12/2026 (quarta).
'use strict';
const fs = require('fs');
const path = require('path');
const { SITE, SAIDA, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');
const R = resultados('Semana: visão mensal');

const lum = (c) => {
  const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const irSemana = async (pg) => { await pg.evaluate(() => { ACT['tab-go']({ dataset: { v: 'semana' } }); }); await pg.waitForTimeout(350); };
const verMes = async (pg) => { await pg.click('[data-a="wk-view-set"][data-v="mes"]'); await pg.waitForTimeout(350); };
const rotulo = (pg) => pg.evaluate(() => document.querySelector('.wlabel b').textContent);
const estado = (pg) => pg.evaluate(() => ({ view: UI.view, day: UI.day, ws: UI.weekStart, pref: S.prefs.view }));
const grade = (pg) => pg.evaluate(() => {
  const c = [...document.querySelectorAll('.mcel')];
  return { n: c.length, primeiro: c[0] && c[0].dataset.v, ultimo: c[c.length - 1] && c[c.length - 1].dataset.v, fora: c.filter((x) => x.classList.contains('out')).length };
});
const foco = (pg) => pg.evaluate(() => { const e = document.activeElement; return e && e.classList.contains('mday') ? e.dataset.v : (e ? e.tagName + '.' + e.className : null); });
const unicoTab = (pg) => pg.evaluate(() => [...document.querySelectorAll('.mday')].filter((b) => b.tabIndex === 0).map((b) => b.dataset.v));
// uma data de cada categoria em dias vazios do mês: devolve a cor do texto e do fundo de cada linha
const datas = (pg) => pg.evaluate(() => {
  Object.keys(DATE_CATS).forEach((c, i) => { if (!S.dates.some((x) => x.id === 'tdt_' + c)) S.dates.push({ id: 'tdt_' + c, title: 'Teste ' + c, cat: c, date: '2026-12-' + String(8 + i).padStart(2, '0'), time: '' }); });
  renderMain();
  return Object.keys(DATE_CATS).map((c) => { const el = [...document.querySelectorAll('.mev.mv-dt')].find((e) => e.title === c + ': Teste ' + c), cs = getComputedStyle(el); return { cat: c, tx: cs.color, bg: cs.backgroundColor }; });
});
const tecla = async (pg, k) => { await pg.keyboard.press(k); await pg.waitForTimeout(250); };

(async () => {
  fs.mkdirSync(path.join(SAIDA, 'pr12'), { recursive: true });
  const nav = await abrirNavegador();

  // ------------------------------------------------ computador, tema claro
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 1280, height: 800 } });
    await abrir(pg, SITE);
    await irSemana(pg);

    const vs = await pg.evaluate(() => [...document.querySelectorAll('.seg button[data-a="wk-view-set"]')].map((b) => b.textContent.trim() + ':' + b.getAttribute('aria-pressed')));
    R.ok('a Semana ganha "Mês" como quarta visão, depois de Grade, Lista e Dia', vs.join(' ') === 'Grade:true Lista:false Dia:false Mês:false', vs.join(' '));
    await verMes(pg);
    const e1 = await estado(pg);
    R.ok('clicar em Mês mostra o mês, marca o botão e guarda a escolha nas preferências', e1.view === 'mes' && e1.pref === 'mes' && (await pg.$('.mes #mesG')) && (await pg.$eval('[data-v="mes"][data-a="wk-view-set"]', (b) => b.classList.contains('on') && b.getAttribute('aria-pressed') === 'true')), JSON.stringify(e1));
    R.ok('o título é o mês e o ano do dia selecionado', (await rotulo(pg)) === 'Dezembro 2026', await rotulo(pg));

    const g = await grade(pg);
    R.ok('dezembro de 2026 cabe em 5 semanas de segunda a domingo (30/11 a 03/01)', g.n === 35 && g.primeiro === '2026-11-30' && g.ultimo === '2027-01-03', JSON.stringify(g));
    R.ok('os dias de novembro e janeiro que completam as semanas aparecem apagados (4 dias)', g.fora === 4, g.fora);
    const w = await pg.evaluate(() => [...document.querySelectorAll('.mes-w span')].map((s) => s.textContent).join(' '));
    R.ok('os dias da semana começam na segunda: Seg Ter Qua Qui Sex Sáb Dom', w === 'Seg Ter Qua Qui Sex Sáb Dom', w);

    const h = await pg.evaluate(() => {
      const hoje = [...document.querySelectorAll('.mcel.td')].map((c) => c.dataset.v), atual = [...document.querySelectorAll('.mday[aria-current="date"]')].map((b) => b.dataset.v);
      const o = occurrences('2026-12-23', '2026-12-23').filter(passOcc).length, t = document.querySelector('.mday[data-v="2026-12-23"]');
      return { hoje, atual, rotulo: t.getAttribute('aria-label'), o, num: t.querySelector('i').textContent };
    });
    R.ok('hoje (23/12) é o único dia marcado, com aria-current="date"', h.hoje.join() === '2026-12-23' && h.atual.join() === '2026-12-23', JSON.stringify([h.hoje, h.atual]));
    R.ok('o rótulo do dia diz o dia da semana, a data, "hoje" e quantas atividades tem', h.rotulo === 'Quarta, 23 de dezembro (hoje), ' + (h.o === 1 ? '1 atividade' : h.o + ' atividades') && h.o >= 1, h.rotulo);
    R.ok('só um dia fica na ordem do Tab (hoje); as setas andam pelos outros', (await unicoTab(pg)).join() === '2026-12-23', (await unicoTab(pg)).join());

    // uma atividade com revisões automáticas (1, 7, 15… dias depois) põe "N revisão(ões)" nos dias em que elas vencem
    await pg.evaluate(() => { // duas atividades no mesmo dia (15/12) dão "2 revisões" nos dias delas; uma em 8/12 dá "1 revisão"
      [['2026-12-15', '19:00', '21:00', 'A'], ['2026-12-15', '21:00', '22:00', 'B'], ['2026-12-08', '19:00', '21:00', 'C']].forEach((x) => {
        const a = JSON.parse(JSON.stringify(S.acts[0]));
        Object.assign(a, { id: uid(), slots: [defaultSlot(x[0], x[1], x[2])], done: {}, miss: {}, theme: 'Teste de revisão ' + x[3], rev: true, rvName: 'Teste de revisão ' + x[3] }); S.acts.push(a);
      });
      renderMain();
    });
    const rvc = await pg.evaluate(() => {
      const ruins = [], dias = [];
      document.querySelectorAll('.mcel').forEach((c) => {
        const d = c.dataset.v, n = reviewList(d, d).filter((r) => !r.done).length, ch = c.querySelector('.mev.mv-rv');
        if (n) dias.push(d + '=' + n);
        if (!!ch !== !!n) ruins.push(d + ' linha=' + !!ch + ' pendentes=' + n);
        else if (ch && ch.textContent !== n + (n === 1 ? ' revisão' : ' revisões')) ruins.push(d + ' "' + ch.textContent + '"');
      });
      return { ruins, dias };
    });
    R.ok('revisões pendentes viram uma linha "N revisão(ões)" no dia em que vencem, e os outros dias não têm essa linha', rvc.ruins.length === 0 && rvc.dias.some((x) => /=1$/.test(x)) && rvc.dias.some((x) => /=2$/.test(x)), rvc.ruins.join('; ') + ' | ' + rvc.dias.join(' '));

    // tudo o que a semana mostra está no mês: conta o que o site tem em cada dia e compara com o que a grade desenha
    const conf = await pg.evaluate(() => {
      const ruins = [], dias = [...document.querySelectorAll('.mcel')]; let comMais = 0, total = 0;
      dias.forEach((c) => {
        const d = c.dataset.v;
        const esp = occurrences(d, d).filter(passOcc).length + S.dates.filter((x) => x.date === d).length
          + S.tasks.filter((t) => tDue(t) === d && passTask(t) && !(t.activityIds || []).length).length + (reviewList(d, d).some((r) => !r.done) ? 1 : 0);
        const vis = [...c.querySelectorAll('.mev:not(.mv-mais)')].length, mais = c.querySelector('.mv-mais'), n = vis + (mais ? Number(mais.textContent.replace('+', '')) : 0);
        total += esp; if (mais) { comMais++; if (c.querySelectorAll('.mev').length !== MES_MAX) ruins.push(d + ' linhas=' + c.querySelectorAll('.mev').length); }
        if (n !== esp) ruins.push(d + ' esperado ' + esp + ' mostra ' + n);
      });
      return { ruins, comMais, total };
    });
    R.ok('cada dia mostra tudo o que tem (atividades, datas, prazos e revisões): o que aparece mais o "+N" é igual ao que o site guarda', conf.ruins.length === 0 && conf.total >= 15, conf.ruins.join('; ') + ' | total ' + conf.total);
    R.ok('quando não cabe tudo, a última linha vira "+N" e o dia nunca passa das linhas previstas', conf.comMais >= 1, conf.comMais);

    const c1 = await pg.evaluate(() => {
      const ch = document.querySelector('.mev.mv-at'), a = actById(document.querySelector('.mev.mv-at').dataset.aid), o = ch.title;
      return { cor: ch.style.getPropertyValue('--c'), esperada: evColor(a), texto: ch.textContent, dica: o, hora: /^\d\d:\d\d /.test(ch.textContent), pai: ch.parentNode.getAttribute('aria-hidden') };
    });
    R.ok('a atividade leva a cor da categoria, o horário e o título; o texto inteiro fica na dica', c1.cor.toUpperCase() === c1.esperada.toUpperCase() && c1.hora && /\d\d:\d\d–\d\d:\d\d \| /.test(c1.dica), JSON.stringify(c1));
    R.ok('as linhas de item não entram no leitor de tela (o rótulo do dia já resume); o botão do dia é o que se alcança pelo teclado', c1.pai === 'true' && (await pg.$$eval('.mev', (e) => e.every((x) => x.tabIndex < 0))), c1.pai);
    await pg.screenshot({ path: path.join(SAIDA, 'pr12', 'mes-desktop.png') });

    // clicar numa atividade abre a atividade; clicar no dia abre o resumo do dia
    await pg.click('.mcel[data-v="2026-12-22"] .mev.mv-at'); await pg.waitForTimeout(350);
    const ab = await pg.evaluate(() => ({ aberto: !document.querySelector('#modal').hidden, txt: document.querySelector('#modal').textContent.slice(0, 400) }));
    R.ok('clicar numa atividade do mês abre a atividade', ab.aberto && /Visita aos leitos|leitos/i.test(ab.txt), ab.txt.slice(0, 80));
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(250);
    await pg.click('.mcel[data-v="2026-12-26"]', { position: { x: 60, y: 70 } }); await pg.waitForTimeout(350);
    const rp = await pg.evaluate(() => { const m = document.querySelector('#modal .dmodal'); return { modal: !!m, texto: m ? m.textContent.replace(/\s+/g, ' ') : '' }; });
    R.ok('clicar num dia abre o resumo daquele dia (sábado, 26/12) com o prazo que ele tem', rp.modal && /Sábado, 26 Dez/.test(rp.texto) && /Prazos e tarefas/.test(rp.texto) && /Finalizar relatório/.test(rp.texto), rp.texto.slice(0, 100));
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(250);
    await pg.click('.mcel[data-v="2026-12-19"]', { position: { x: 60, y: 70 } }); await pg.waitForTimeout(350);
    const rs = await pg.evaluate(() => { const m = document.querySelector('#modal .dmodal'); return { modal: !!m, texto: m ? m.textContent.replace(/\s+/g, ' ') : '', abrir: !!document.querySelector('#modal [data-a="day-open"][data-v="2026-12-19"]') }; });
    R.ok('um dia vazio (19/12) também abre o resumo, com "Dia livre." e o botão "Abrir o dia"', rs.modal && rs.abrir && /Sábado, 19 Dez/.test(rs.texto) && /Dia livre/.test(rs.texto), rs.texto.slice(0, 100));
    await pg.click('#modal [data-a="day-open"]'); await pg.waitForTimeout(400);
    const e2 = await estado(pg);
    R.ok('"Abrir o dia" leva à visão Dia naquele dia, com a semana certa (14/12)', e2.view === 'dia' && e2.day === '2026-12-19' && e2.ws === '2026-12-14', JSON.stringify(e2));
    await verMes(pg);
    R.ok('voltar ao Mês mostra o mês do dia em que se estava', (await rotulo(pg)) === 'Dezembro 2026' && (await estado(pg)).day === '2026-12-19', await rotulo(pg));

    // navegação por mês
    const bt = await pg.evaluate(() => [...document.querySelectorAll('[data-a="wk-shift"]')].map((b) => b.getAttribute('aria-label')));
    R.ok('as setas do topo passam a ser "Mês anterior" e "Próximo mês"', bt.join() === 'Mês anterior,Próximo mês', bt.join());
    await pg.click('[data-a="wk-shift"][data-v="1"]'); await pg.waitForTimeout(300);
    const j = await grade(pg), ej = await estado(pg);
    R.ok('próximo mês: janeiro de 2027, 5 semanas de 28/12 a 31/01, com o dia 1º selecionado', (await rotulo(pg)) === 'Janeiro 2027' && j.n === 35 && j.primeiro === '2026-12-28' && j.ultimo === '2027-01-31' && ej.day === '2027-01-01' && ej.ws === '2026-12-28', JSON.stringify([j, ej]));
    await pg.click('[data-a="wk-shift"][data-v="1"]'); await pg.waitForTimeout(300);
    const f = await grade(pg);
    R.ok('fevereiro de 2027 começa numa segunda e tem 28 dias: exatamente 4 semanas, nenhum dia apagado', f.n === 28 && f.primeiro === '2027-02-01' && f.ultimo === '2027-02-28' && f.fora === 0, JSON.stringify(f));
    await pg.click('[data-a="wk-shift"][data-v="-1"]'); await pg.click('[data-a="wk-shift"][data-v="-1"]'); await pg.click('[data-a="wk-shift"][data-v="-1"]'); await pg.waitForTimeout(300);
    const nv = await grade(pg);
    R.ok('novembro de 2026 começa num domingo: 6 semanas (26/10 a 06/12)', (await rotulo(pg)) === 'Novembro 2026' && nv.n === 42 && nv.primeiro === '2026-10-26' && nv.ultimo === '2026-12-06', JSON.stringify(nv));
    await pg.click('[data-a="wk-today"]'); await pg.waitForTimeout(300);
    const hj = await estado(pg);
    R.ok('"Hoje" volta a dezembro com o dia 23 selecionado', (await rotulo(pg)) === 'Dezembro 2026' && hj.day === '2026-12-23' && hj.ws === '2026-12-21', JSON.stringify(hj));

    // a semana e o mês andam juntos
    await pg.click('[data-a="wk-shift"][data-v="1"]'); await pg.waitForTimeout(250);
    await pg.click('[data-a="wk-view-set"][data-v="grade"]'); await pg.waitForTimeout(350);
    const gr = await pg.evaluate(() => ({ rot: document.querySelector('.wlabel b').textContent, ant: document.querySelector('[data-a="wk-shift"][data-v="-1"]').getAttribute('aria-label'), mes: !!document.querySelector('.mes') }));
    R.ok('voltar à Grade depois de ir a janeiro mostra a semana de 28/12 a 03/01, e as setas voltam a ser de semana', gr.rot === '28 Dez – 3 Jan 2027' && gr.ant === 'Semana anterior' && !gr.mes, JSON.stringify(gr));
    await pg.click('[data-a="wk-today"]'); await pg.waitForTimeout(250);
    const mn = await pg.evaluate(() => { UI.view = 'grade'; const g = MENU.wk().filter((x) => x && x.a).map((x) => x.a); UI.view = 'mes'; const m = MENU.wk().filter((x) => x && x.a).map((x) => x.a); return { g, m }; });
    R.ok('no menu ⋯ as ações de uma semana só (Repetir semana, Blocos soltos) saem do Mês e continuam nas outras visões', mn.g.includes('wk-repeat') && mn.g.includes('wk-drawer') && !mn.m.includes('wk-repeat') && !mn.m.includes('wk-drawer') && mn.m.includes('quick-open'), JSON.stringify(mn));
    await verMes(pg);

    // teclado
    await pg.focus('.mday[data-v="2026-12-23"]');
    await tecla(pg, 'ArrowRight');
    R.ok('seta para a direita vai ao dia seguinte (24/12) e só ele fica na ordem do Tab', (await foco(pg)) === '2026-12-24' && (await unicoTab(pg)).join() === '2026-12-24', await foco(pg));
    await tecla(pg, 'ArrowDown');
    R.ok('seta para baixo vai à semana seguinte (31/12)', (await foco(pg)) === '2026-12-31', await foco(pg));
    await tecla(pg, 'ArrowLeft'); await tecla(pg, 'ArrowUp');
    R.ok('seta para a esquerda e para cima voltam (30/12 e 23/12)', (await foco(pg)) === '2026-12-23', await foco(pg));
    await tecla(pg, 'Home');
    const ini = await foco(pg);
    await tecla(pg, 'End');
    R.ok('Home vai à segunda (21/12) e End ao domingo (27/12) da semana', ini === '2026-12-21' && (await foco(pg)) === '2026-12-27', ini + ' / ' + (await foco(pg)));
    await pg.focus('.mday[data-v="2027-01-03"]');
    await tecla(pg, 'ArrowRight');
    const pj = await grade(pg);
    R.ok('passar do último dia visível troca de mês e leva o foco ao dia (04/01, em janeiro)', (await rotulo(pg)) === 'Janeiro 2027' && (await foco(pg)) === '2027-01-04' && pj.primeiro === '2026-12-28', (await rotulo(pg)) + ' ' + (await foco(pg)));
    await tecla(pg, 'PageDown');
    R.ok('PageDown passa para o mês seguinte mantendo o dia do mês (fevereiro, dia 4)', (await rotulo(pg)) === 'Fevereiro 2027' && (await foco(pg)) === '2027-02-04', (await rotulo(pg)) + ' ' + (await foco(pg)));
    await pg.focus('.mday[data-v="2027-02-04"]');
    await pg.evaluate(() => { UI.day = '2027-01-31'; UI.weekStart = mondayOf('2027-01-31'); renderMain(); }); await pg.waitForTimeout(250);
    await pg.focus('.mday[data-v="2027-01-31"]'); await tecla(pg, 'PageDown');
    R.ok('PageDown de 31/01 cai no último dia de fevereiro (28/02), sem pular para março', (await rotulo(pg)) === 'Fevereiro 2027' && (await foco(pg)) === '2027-02-28', (await rotulo(pg)) + ' ' + (await foco(pg)));
    await tecla(pg, 'PageUp');
    R.ok('PageUp volta a janeiro, dia 28', (await rotulo(pg)) === 'Janeiro 2027' && (await foco(pg)) === '2027-01-28', (await rotulo(pg)) + ' ' + (await foco(pg)));
    await pg.evaluate(() => { const t = todayISO(); UI.day = t; UI.weekStart = mondayOf(t); renderMain(); }); await pg.waitForTimeout(250);

    // filtros da semana valem no mês
    const antes = await pg.evaluate(() => document.querySelectorAll('.mev.mv-at').length);
    await pg.evaluate(() => { UI.filters.q = 'descanso'; renderMain(); }); await pg.waitForTimeout(300);
    const depoisF = await pg.evaluate(() => ({ n: document.querySelectorAll('.mev.mv-at').length, todos: [...document.querySelectorAll('.mev.mv-at')].every((c) => /descanso/i.test(c.title)), badge: !!document.querySelector('.factive') }));
    R.ok('a busca da Semana vale no Mês: só aparecem as atividades que combinam', antes > depoisF.n && depoisF.n >= 1 && depoisF.todos && depoisF.badge, antes + ' → ' + JSON.stringify(depoisF));
    await pg.evaluate(() => { UI.filters.q = ''; renderMain(); }); await pg.waitForTimeout(250);

    // mês sem nada (a busca não combina com nenhuma atividade): a grade aparece vazia, sem o aviso de semana vazia
    await pg.evaluate(() => { UI.filters.q = 'zzzz'; UI.day = '2030-06-15'; UI.weekStart = mondayOf('2030-06-15'); renderMain(); }); await pg.waitForTimeout(300);
    const vz = await pg.evaluate(() => ({ n: document.querySelectorAll('.mcel').length, chips: document.querySelectorAll('.mev').length, aviso: /Sua semana está vazia/.test(document.querySelector('#main').textContent), rot: document.querySelector('.wlabel b').textContent }));
    R.ok('um mês sem nada mostra a grade vazia (não o aviso "Sua semana está vazia")', vz.rot === 'Junho 2030' && vz.n === 35 && vz.chips === 0 && !vz.aviso, JSON.stringify(vz));
    await pg.evaluate(() => { UI.filters.q = ''; });
    // conta nova, sem nenhuma atividade, tarefa ou data: o mês continua sendo um calendário
    const vz2 = await pg.evaluate(() => {
      const bk = [S.acts, S.tasks, S.dates]; S.acts = []; S.tasks = []; S.dates = []; renderMain();
      const r = { n: document.querySelectorAll('.mcel').length, aviso: /Sua semana está vazia/.test(document.querySelector('#main').textContent) };
      S.acts = bk[0]; S.tasks = bk[1]; S.dates = bk[2]; return r;
    });
    R.ok('sem nenhum dado no site, o mês continua aparecendo como calendário (35 dias), sem o aviso de semana vazia', vz2.n === 35 && !vz2.aviso, JSON.stringify(vz2));

    // a preferência volta depois de recarregar
    await pg.evaluate(() => { const t = todayISO(); UI.day = t; UI.weekStart = mondayOf(t); renderMain(); });
    await pg.reload({ waitUntil: 'load' });
    await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
    await pg.waitForTimeout(600);
    await irSemana(pg);
    const rec = await pg.evaluate(() => ({ view: UI.view, mes: !!document.querySelector('.mes'), on: (document.querySelector('.seg button.on') || {}).textContent }));
    R.ok('depois de recarregar, a Semana abre no Mês (a escolha fica guardada)', rec.view === 'mes' && rec.mes && /Mês/.test(rec.on), JSON.stringify(rec));
    R.ok('nenhum erro de página no computador', erros.length === 0, erros.join(' | '));

    // contraste (claro)
    const ct = await pg.evaluate(() => {
      const cs = (s, p) => { const e = document.querySelector(s); if (!e) throw new Error('sem elemento: ' + s); return getComputedStyle(e)[p]; };
      return { fundo: cs('.mes', 'backgroundColor'), hojeBg: cs('.mcel.td .mday > i', 'backgroundColor'), hojeTx: cs('.mcel.td .mday > i', 'color'), dia: cs('.mcel:not(.out):not(.td) .mday', 'color'), fora: cs('.mcel.out .mday', 'color'), ini: cs('.mes-w span', 'color'),
        pzBg: cs('.mev.mv-pz', 'backgroundColor'), pzTx: cs('.mev.mv-pz', 'color') };
    });
    R.ok('claro: o número de hoje (branco sobre laranja escuro) e os números dos dias têm contraste ≥ 4,5', contraste(ct.hojeTx, ct.hojeBg) >= 4.5 && contraste(ct.dia, ct.fundo) >= 4.5 && contraste(ct.ini, ct.fundo) >= 4.5, [contraste(ct.hojeTx, ct.hojeBg), contraste(ct.dia, ct.fundo), contraste(ct.ini, ct.fundo)].map((v) => v.toFixed(2)).join(' / '));
    R.ok('claro: as linhas de prazo são legíveis (≥ 4,5)', contraste(ct.pzTx, ct.pzBg) >= 4.5, contraste(ct.pzTx, ct.pzBg).toFixed(2));
    R.ok('claro: as linhas de data das seis categorias (Prova, Prazo, Feriado, Marcador, Pessoal, Outra) são legíveis (≥ 4,5)', (await datas(pg)).every((x) => contraste(x.tx, x.bg) >= 4.5), (await datas(pg)).map((x) => x.cat + ' ' + contraste(x.tx, x.bg).toFixed(2)).join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------ computador, tema escuro
  {
    const { ctx, pg } = await novaPagina(nav, { viewport: { width: 1280, height: 800 } });
    await abrir(pg, SITE, { tema: 'dark' });
    await irSemana(pg);
    await verMes(pg);
    const ct = await pg.evaluate(() => {
      const cs = (s, p) => { const e = document.querySelector(s); if (!e) throw new Error('sem elemento: ' + s); return getComputedStyle(e)[p]; };
      return { fundo: cs('.mes', 'backgroundColor'), hojeBg: cs('.mcel.td .mday > i', 'backgroundColor'), hojeTx: cs('.mcel.td .mday > i', 'color'), dia: cs('.mcel:not(.out):not(.td) .mday', 'color'), ini: cs('.mes-w span', 'color'), pzBg: cs('.mev.mv-pz', 'backgroundColor'), pzTx: cs('.mev.mv-pz', 'color'), tema: document.documentElement.dataset.theme };
    });
    R.ok('escuro: o tema está ativo e o número de hoje, os números dos dias e as linhas de prazo têm contraste ≥ 4,5', ct.tema === 'dark' && contraste(ct.hojeTx, ct.hojeBg) >= 4.5 && contraste(ct.dia, ct.fundo) >= 4.5 && contraste(ct.ini, ct.fundo) >= 4.5 && contraste(ct.pzTx, ct.pzBg) >= 4.5, [contraste(ct.hojeTx, ct.hojeBg), contraste(ct.dia, ct.fundo), contraste(ct.ini, ct.fundo), contraste(ct.pzTx, ct.pzBg)].map((v) => v.toFixed(2)).join(' / '));
    R.ok('escuro: as linhas de data das seis categorias continuam legíveis (≥ 4,5)', (await datas(pg)).every((x) => contraste(x.tx, x.bg) >= 4.5), (await datas(pg)).map((x) => x.cat + ' ' + contraste(x.tx, x.bg).toFixed(2)).join(' | '));
    await pg.screenshot({ path: path.join(SAIDA, 'pr12', 'mes-escuro.png') });
    await ctx.close();
  }

  // ------------------------------------------------ celular: as linhas viram barras de cor e nada passa da largura da tela
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await abrir(pg, SITE);
    await irSemana(pg);
    await verMes(pg);
    const m = await pg.evaluate(() => {
      const c = document.querySelector('.mcel[data-v="2026-12-22"]'), ch = c.querySelector('.mev'), cs = getComputedStyle(ch), mais = document.querySelector('.mv-mais');
      return { larg: document.documentElement.scrollWidth, tela: innerWidth, celL: Math.round(c.getBoundingClientRect().width), altura: Math.round(ch.getBoundingClientRect().height), fonte: cs.fontSize, mais: mais ? getComputedStyle(mais).fontSize : '', mes: document.querySelector('.mday[data-v="2027-01-01"] em') ? getComputedStyle(document.querySelector('.mday[data-v="2027-01-01"] em')).display : '',
        seg: [...document.querySelectorAll('.seg button')].map((b) => Math.round(b.getBoundingClientRect().right)).pop(), desk: GRID_DESK, max: MES_MAX, linhas: [...document.querySelectorAll('.mcel')].reduce((a, x) => Math.max(a, x.querySelectorAll('.mev').length), 0) };
    });
    R.ok('celular: a página não ganha rolagem lateral', m.larg <= m.tela, m.larg + ' / ' + m.tela);
    R.ok('celular: 7 colunas de pelo menos 40 px e as linhas viram barras de 5 px sem texto', m.celL >= 40 && m.altura <= 6 && m.fonte === '0px', JSON.stringify([m.celL, m.altura, m.fonte]));
    R.ok('celular: no máximo 3 linhas por dia ("+N" é uma delas) e o nome do mês some do dia 1', !m.desk && m.max === 3 && m.linhas <= 3 && m.mes === 'none', JSON.stringify([m.max, m.linhas, m.mes]));
    R.ok('celular: as 4 visões cabem na largura da tela', m.seg <= m.tela, m.seg + ' / ' + m.tela);
    await pg.screenshot({ path: path.join(SAIDA, 'pr12', 'mes-celular.png') });
    await pg.tap('.mcel[data-v="2026-12-23"]'); await pg.waitForTimeout(400);
    const tp = await pg.evaluate(() => !!document.querySelector('#modal .dmodal'));
    R.ok('celular: tocar no dia abre o resumo do dia', tp, tp);
    R.ok('nenhum erro de página no celular', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  await nav.close();
  process.exitCode = R.resumo() ? 1 : 0;
})().catch((e) => { console.error('ERRO', e); process.exit(1); });
