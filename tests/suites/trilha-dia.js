// Trilha do dia: gaveta à direita com o que fazer hoje, em ordem (revisões que vencem e as questões delas, hábitos, habilidades da semana,
// tarefas e compromissos). Os passos vêm dos dados do site e usam as mesmas ações das outras telas; o círculo da linha marca ou desfaz.
// O relógio da página fica em 23/12/2026 (quarta). Os dados abaixo são montados aqui para as contas serem sempre as mesmas.
'use strict';
const fs = require('fs');
const path = require('path');
const { SITE, SAIDA, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');
const R = resultados('Trilha do dia');

const lum = (c) => {
  const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

// Dados de hoje: 4 revisões pendentes (uma atrasada há 6 dias), 3 hábitos (1 feito), 2 habilidades (1 feita; uma terceira já bateu a meta da semana e uma está
// em pausa: não entram), 3 tarefas (1 feita hoje; uma bloqueada, uma de amanhã e uma de outro dia não entram) e 1 compromisso (o descanso não conta).
const montar = () => {
  const T0 = todayISO();
  const tpl = window.__tplAct || (window.__tplAct = JSON.parse(JSON.stringify(S.acts.find((a) => /Insufici/.test(a.theme || '')) || S.acts[0]))); // modelo de atividade, guardado na 1ª vez
  const cat = (S.cats.find((c) => c.color) || {}).id || tpl.catId;
  S.acts = [];
  const ev = (date, st, en, theme, extra) => {
    const a = JSON.parse(JSON.stringify(tpl));
    Object.assign(a, { id: uid(), slots: [defaultSlot(date, st, en)], done: {}, miss: {}, theme: theme, catId: cat, doWhat: '', where: '', rev: false }, extra || {});
    S.acts.push(a); return a;
  };
  ev('2026-12-22', '19:00', '21:00', 'Insuficiência cardíaca', { rev: true, rvName: 'Insuficiência cardíaca' });
  ev('2026-12-16', '19:00', '21:00', 'Dor torácica: diagnóstico', { rev: true, rvName: 'Dor torácica: diagnóstico' });
  ev('2026-11-23', '19:00', '21:00', 'Anatomia do coração', { rev: true, rvName: 'Anatomia do coração' });
  ev(T0, '08:00', '10:00', 'Aula de Fisiologia', { blockType: 'estudo' });
  ev(T0, '12:00', '13:00', 'Descanso depois do almoço', { blockType: 'livre' });
  const mk = (title, deadline, time, min, extra) => Object.assign({ id: uid(), title, notes: '', obs: '', deadline, deadlineTime: time || '', catId: '', docId: '', link: '', done: false, createdAt: Date.now(), activityIds: [], goalIds: [], linkIds: [], itemIds: [], where: '', plan: {}, dateIds: [], moneys: [], group: '', subs: [], min: min || 0, focoIds: [], deckIds: [], actualMin: 0, repeat: null, blockedBy: '' }, extra || {});
  S.tasks = [];
  const t1 = mk('Entregar o relatório de Morfofuncional', T0, '18:00', 40);
  S.tasks.push(t1, mk('Pagar a inscrição do congresso', addISO(T0, -1), '', 10), mk('Separar o jaleco para o rodízio', addISO(T0, 1), '', 5),
    mk('Imprimir o relatório', T0, '', 5, { blockedBy: t1.id }), mk('Marcar a consulta', T0, '', 5, { done: true, doneAt: Date.now() }));
  S.taskHist = [];
  const lg = (n, fim) => { const o = []; for (let i = fim; i < fim + n; i++) o.push(addISO(T0, -i)); return o; };
  S.habits = [];
  [['Beber 2 L de água', ['Encher a garrafa de manhã'], lg(9, 1)], ['Ler 10 páginas', ['Abrir o livro do dia'], lg(4, 1)], ['Alongar por 5 minutos', ['Levantar e esticar os braços'], [T0].concat(lg(6, 1))]]
    .forEach((h) => S.habits.push(normHabit({ id: uid(), big: h[0], steps: h[1], min: 2, anchor: { kind: 'text', text: 'Pela manhã' }, days: [], reward: '', log: h[2], created: Date.now() - 40 * 864e5 })));
  const pr = (d, min) => ({ id: uid(), date: d, min: min, note: '', at: 1 });
  S.skills = [
    normSk({ id: uid(), name: 'Sutura', weekMin: 120, level: 2, target: 4, practices: [pr(addISO(T0, -2), 25), pr(addISO(T0, -1), 30)] }),
    normSk({ id: uid(), name: 'Violão', weekMin: 90, level: 1, target: 3, practices: [pr(addISO(T0, -1), 30), pr(T0, 30)] }),
    normSk({ id: uid(), name: 'Xadrez', weekMin: 30, level: 1, target: 3, practices: [pr(addISO(T0, -1), 30)] }),
    normSk({ id: uid(), name: 'Pintura', weekMin: 60, level: 1, target: 3, status: 'pausada', practices: [] })
  ];
  S.prefs.rvDone = {}; S.rv = {}; S.rvc = {}; S.revx = {}; delete S.prefs.trl; delete S.prefs.rv;
  S.prefs.pomo = null;
  save(); rerender();
};

// o que está na gaveta: grupos, linhas, progresso e cartão do próximo passo
const ler = (pg) => pg.evaluate(() => {
  const r = document.querySelector('#trl');
  if (!r) return null;
  const grupos = [...r.querySelectorAll('.trl-g')].map((g) => ({
    nome: g.querySelector('.trl-gh').textContent.replace(/\s+/g, ' ').trim(),
    n: g.querySelectorAll('.trl-i').length, contador: g.querySelector('.count').textContent,
    linhas: [...g.querySelectorAll('.trl-i')].map((li) => ({ id: li.dataset.r, t: li.querySelector('b').textContent, s: (li.querySelector('small') || {}).textContent || '', cls: li.className.replace('trl-i', '').trim(), q: ((li.querySelector('.trl-q') || {}).textContent || '').trim() || undefined, botao: (li.querySelector('.trl-a button') || {}).textContent || '', pressed: (li.querySelector('button.trl-n') || {}).ariaPressed || '' }))
  }));
  const p = r.querySelector('.trl-prog'), b = r.querySelector('.trl-bar'), n = r.querySelector('.trl-next');
  return {
    grupos, prog: p ? p.textContent.replace(/\s+/g, ' ').trim() : '', barra: b ? [b.value, b.max] : null,
    prox: n ? { rotulo: n.querySelector('small').textContent, titulo: n.querySelector('b').textContent, sub: (n.querySelector('span') || {}).textContent || '', botao: (n.querySelector('button') || {}).textContent || '' } : null,
    titulo: r.querySelector('h2').textContent, data: r.querySelector('.trl-t small').textContent, rodape: r.querySelector('.trl-ft button').textContent.trim()
  };
});
const linha = (pg, txt) => pg.locator('#trl .trl-i').filter({ hasText: txt });
const aberta = (pg) => pg.evaluate(() => !!document.querySelector('#trl'));
const foco = (pg) => pg.evaluate(() => { const e = document.activeElement; return e ? (e.closest('#trl') ? 'gaveta:' + (e.dataset.a || e.tagName) : e.tagName + '#' + e.id + '.' + e.className) : null; });
const abrirTrilha = async (pg) => { await pg.click('.pillb[data-a="trl-open"]'); await pg.waitForTimeout(350); };

(async () => {
  fs.mkdirSync(path.join(SAIDA, 'pr3'), { recursive: true });
  const nav = await abrirNavegador();

  // ------------------------------------------------ computador, tema claro
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 1440, height: 900 } });
    await abrir(pg, SITE);
    await pg.evaluate(() => { ACT['tab-go']({ dataset: { v: 'painel' } }); });
    await pg.evaluate(montar);
    await pg.waitForTimeout(300);

    const pilula = await pg.evaluate(() => { const b = document.querySelector('.pillb[title="Trilha do dia"]'); return { acao: b.dataset.a, destino: b.dataset.v || '', visivel: getComputedStyle(b).display !== 'none', painel: getComputedStyle(document.querySelector('.trl-pb')).display }; });
    R.ok('o botão "Trilha do dia" do topo abre a gaveta (não leva mais à aba Hábitos) e o atalho do Painel só aparece no celular', pilula.acao === 'trl-open' && !pilula.destino && pilula.visivel && pilula.painel === 'none', JSON.stringify(pilula));
    R.ok('a gaveta começa fechada', !(await aberta(pg)));

    await abrirTrilha(pg);
    const caixa = await pg.evaluate(() => {
      const t = document.querySelector('#trl .trl'), c = t.getBoundingClientRect(), sc = document.querySelector('#trl .trl-sc').getBoundingClientRect(), cs = getComputedStyle(t);
      return { l: Math.round(c.left), w: Math.round(c.width), t: Math.round(c.top), h: Math.round(c.height), z: cs.zIndex, scW: Math.round(sc.width), scH: Math.round(sc.height), modalZ: getComputedStyle(document.querySelector('#modal')).zIndex,
        role: t.getAttribute('role'), modal: t.getAttribute('aria-modal'), nome: document.getElementById(t.getAttribute('aria-labelledby')).textContent, ini: [...document.querySelectorAll('#trl')].length,
        inertApp: document.querySelector('.appcol').inert, inertMenu: document.querySelector('#sb').inert, corpo: document.body.classList.contains('trl-on'), syncZ: getComputedStyle(document.querySelector('#sync')).zIndex };
    });
    R.ok('abre à direita, com 440 px de largura e a altura da tela, sobre um véu que cobre a página', caixa.w === 440 && caixa.l === 1000 && caixa.t === 0 && caixa.h === 900 && caixa.scW === 1440 && caixa.scH === 900, JSON.stringify(caixa));
    R.ok('é uma janela (role="dialog", aria-modal) chamada "Trilha do dia"; fica na camada da gaveta (45), abaixo das janelas (50)', caixa.role === 'dialog' && caixa.modal === 'true' && caixa.nome === 'Trilha do dia' && caixa.z === '45' && caixa.modalZ === '50', JSON.stringify([caixa.role, caixa.modal, caixa.nome, caixa.z, caixa.modalZ]));
    R.ok('o resto da página fica parado enquanto ela está aberta (menu e conteúdo sem foco nem clique) e o ponto de sincronização desce para trás dela', caixa.inertApp && caixa.inertMenu && caixa.corpo && caixa.syncZ === '30', JSON.stringify([caixa.inertApp, caixa.inertMenu, caixa.corpo, caixa.syncZ]));
    R.ok('o foco vai para o botão de fechar', (await foco(pg)) === 'gaveta:trl-close', await foco(pg));

    const e0 = await ler(pg);
    R.ok('cabeçalho: título e o dia por extenso', e0.titulo === 'Trilha do dia' && e0.data === 'Quarta, 23 de dezembro', JSON.stringify([e0.titulo, e0.data]));
    R.ok('progresso: 3 de 13 passos, o que falta de tempo e as questões das revisões; a barra tem 3 de 13', e0.prog === '3 de 13 passos · faltam 2h29 · 40 questões nas revisões' && e0.barra[0] === 3 && e0.barra[1] === 13, JSON.stringify([e0.prog, e0.barra]));
    R.ok('os cinco grupos aparecem na ordem: revisões, hábitos, habilidades, tarefas e compromissos, cada um com sua contagem',
      e0.grupos.map((g) => g.nome.replace(/\d.*$/, '').trim()).join('|') === 'Revisões que vencem|Hábitos|Habilidades|Tarefas|Compromissos de hoje' && e0.grupos.map((g) => g.contador).join() === '4,3,2,3,1', JSON.stringify(e0.grupos.map((g) => [g.nome, g.contador])));
    R.ok('os grupos explicam o que são: hábitos = micro-passos de 2 min; habilidades = meta da semana', /micro-passos de 2 min/.test(e0.grupos[1].nome) && /meta da semana/.test(e0.grupos[2].nome), e0.grupos.map((g) => g.nome).join(' / '));

    // próximo passo: o mais atrasado (a revisão D+1 de "Dor torácica", atrasada há 6 dias)
    R.ok('cartão "Próximo passo": a revisão mais atrasada, com minutos e questões, e o botão Começar', e0.prox && e0.prox.rotulo === 'Próximo passo' && e0.prox.titulo === 'Revisão D+1: Dor torácica: diagnóstico' && e0.prox.sub === '15 min + 5 questões do Foco' && e0.prox.botao === 'Começar', JSON.stringify(e0.prox));
    const rv = e0.grupos[0].linhas;
    R.ok('revisões: as 4 pendentes, a mais atrasada primeiro (is-late is-now, "atrasada há 6 dias"); as de hoje não ficam atrasadas', rv.length === 4 && /is-late/.test(rv[0].cls) && /is-now/.test(rv[0].cls) && /atrasada há 6 dias/.test(rv[0].s) && rv.slice(1).every((x) => !/is-late|is-now/.test(x.cls)), JSON.stringify(rv.map((x) => [x.t, x.s, x.cls])));
    R.ok('cada revisão mostra D+n e os minutos, e o número de questões do Foco (5 na primeira, 15 nas seguintes)',
      rv.map((x) => x.q).join() === '5 questões,5 questões,15 questões,15 questões' && /^D\+1 · 15 min/.test(rv[0].s) && /^D\+7 · 20 min/.test(rv[2].s) && /^D\+30 · 30 min/.test(rv[3].s), JSON.stringify(rv.map((x) => [x.s, x.q])));
    R.ok('só a linha do próximo passo tem o botão em destaque; as outras revisões têm "Revisar" simples', rv.every((x) => x.botao === 'Revisar'), JSON.stringify(rv.map((x) => x.botao)));
    const ouro = await pg.evaluate(() => [...document.querySelectorAll('#trl .trl-a .btn')].map((b) => b.classList.contains('primary')).filter(Boolean).length);
    R.ok('exatamente um botão de linha em destaque (o do próximo passo) além do "Começar" do cartão', ouro === 1, ouro);

    const hb = e0.grupos[1].linhas;
    R.ok('hábitos: os pendentes primeiro, o feito por último (riscado), com o hábito grande e a sequência de dias',
      hb.length === 3 && hb.map((x) => x.t).join('|') === 'Encher a garrafa de manhã|Abrir o livro do dia|Levantar e esticar os braços' && /is-done/.test(hb[2].cls) && hb[2].pressed === 'true' && /^Beber 2 L de água · 9 dias seguidos$/.test(hb[0].s), JSON.stringify(hb.map((x) => [x.t, x.s, x.cls])));
    const sk = e0.grupos[2].linhas;
    R.ok('habilidades: só as que têm meta na semana e ainda faltam (Sutura sugere 15 min hoje); a que já praticou hoje aparece feita; meta batida e em pausa ficam de fora',
      sk.map((x) => x.t).join('|') === 'Sutura|Violão' && /^55 min de 2h na semana · hoje 15 min$/.test(sk[0].s) && sk[0].botao === 'Registrar' && /is-done/.test(sk[1].cls) && /hoje 30 min$/.test(sk[1].s), JSON.stringify(sk.map((x) => [x.t, x.s, x.cls, x.botao])));
    const tk = e0.grupos[3].linhas;
    R.ok('tarefas: a que venceu ontem primeiro ("venceu ontem"), depois a de hoje com a hora; a feita hoje aparece riscada; a bloqueada, a de amanhã não entram',
      tk.map((x) => x.t).join('|') === 'Pagar a inscrição do congresso|Entregar o relatório de Morfofuncional|Marcar a consulta' && /venceu ontem/.test(tk[0].s) && /is-late/.test(tk[0].cls) && /^hoje às 18:00 · 40 min$/.test(tk[1].s) && /is-done/.test(tk[2].cls) && tk[0].botao === 'Concluir', JSON.stringify(tk.map((x) => [x.t, x.s, x.cls])));
    const ev = e0.grupos[4].linhas;
    R.ok('compromissos: só a aula das 08:00 às 10:00; o bloco de descanso (tempo livre) não conta', ev.length === 1 && ev[0].t === 'Estudo Individual | Aula de Fisiologia | Universidade' && ev[0].s === '08:00–10:00' && ev[0].botao === '', JSON.stringify(ev));

    // as contas batem com os dados do site, feitas por outro caminho
    const bate = await pg.evaluate(() => {
      const T = todayISO();
      const rvs = reviewList(addISO(T, -6), T).filter((r) => r.kind === 'rv' && !r.done);
      const tks = S.tasks.filter((t) => !t.done && tDue(t) && tDue(t) <= T && !isBlockedTask(t));
      const hbs = hbToday(T);
      return { rv: rvs.length, minRv: rvs.reduce((a, r) => a + Math.max(0, r.min - (r.spent || 0)), 0), tk: tks.length, minTk: tks.reduce((a, t) => a + (Number(t.min) || 0), 0), hb: hbs.length, hbPend: hbs.filter((x) => x.h.log.indexOf(T) < 0).length };
    });
    R.ok('as quantidades batem com os dados do site: 4 revisões (80 min), 2 tarefas pendentes (50 min), 3 hábitos (2 pendentes)', bate.rv === 4 && bate.minRv === 80 && bate.tk === 2 && bate.minTk === 50 && bate.hb === 3 && bate.hbPend === 2, JSON.stringify(bate));
    await pg.screenshot({ path: path.join(SAIDA, 'pr3', 'trilha-claro.png') });

    // ----- marcar e desfazer um hábito pelo círculo: a gaveta se refaz no lugar, a rolagem e o foco ficam
    await pg.evaluate(() => { document.querySelector('#trl .trl-bd').scrollTop = 120; });
    const rol0 = await pg.evaluate(() => document.querySelector('#trl .trl-bd').scrollTop);
    await linha(pg, 'Encher a garrafa').locator('button.trl-n').click();
    await pg.waitForTimeout(200);
    let e1 = await ler(pg);
    const logHoje = await pg.evaluate(() => S.habits.find((h) => h.big === 'Beber 2 L de água').log.indexOf(todayISO()) >= 0);
    R.ok('marcar o hábito pelo círculo grava no hábito (o mesmo dado da aba Hábitos) e a linha fica feita', logHoje && /is-done/.test(e1.grupos[1].linhas.find((x) => /Encher/.test(x.t)).cls), JSON.stringify(e1.grupos[1].linhas.map((x) => x.cls)));
    R.ok('o progresso e o tempo se atualizam: 4 de 13 passos, faltam 2h27', e1.prog.indexOf('4 de 13 passos · faltam 2h27') === 0 && e1.barra[0] === 4, e1.prog);
    R.ok('a gaveta continua aberta, na mesma rolagem, com o foco no mesmo círculo (agora marcado)', (await aberta(pg)) && (await pg.evaluate(() => document.querySelector('#trl .trl-bd').scrollTop)) === rol0 && (await pg.evaluate(() => { const e = document.activeElement; return e.classList.contains('trl-n') && e.getAttribute('aria-pressed') === 'true' && e.closest('.trl-i').textContent.indexOf('Encher a garrafa') >= 0; })), await foco(pg));
    await linha(pg, 'Encher a garrafa').locator('button.trl-n').click();
    await pg.waitForTimeout(200);
    e1 = await ler(pg);
    R.ok('clicar de novo desfaz: volta a 3 de 13 passos', e1.prog.indexOf('3 de 13 passos') === 0 && !(await pg.evaluate(() => S.habits.find((h) => h.big === 'Beber 2 L de água').log.indexOf(todayISO()) >= 0)));

    // ----- concluir uma tarefa pelo botão da linha
    await linha(pg, 'Pagar a inscrição').getByRole('button', { name: 'Concluir' }).click();
    await pg.waitForTimeout(200);
    e1 = await ler(pg);
    const tarefaFeita = await pg.evaluate(() => { const t = S.tasks.find((x) => x.title === 'Pagar a inscrição do congresso'); return { done: t.done, doneAt: !!t.doneAt }; });
    const riscado = await pg.evaluate(() => getComputedStyle([...document.querySelectorAll('#trl .trl-i')].find((l) => /Pagar a inscrição/.test(l.textContent)).querySelector('b')).textDecorationLine);
    R.ok('"Concluir" marca a tarefa como feita (mesma ação das Tarefas); a linha fica riscada e sem botão', tarefaFeita.done && tarefaFeita.doneAt && riscado === 'line-through' && e1.grupos[3].linhas.find((x) => /Pagar/.test(x.t)).botao === '', JSON.stringify([tarefaFeita, riscado]));
    R.ok('4 de 13 passos e 10 minutos a menos (faltam 2h19)', e1.prog.indexOf('4 de 13 passos · faltam 2h19') === 0, e1.prog);
    await linha(pg, 'Pagar a inscrição').locator('button.trl-n').click();
    await pg.waitForTimeout(200);
    R.ok('o círculo também desfaz a tarefa', !(await pg.evaluate(() => S.tasks.find((x) => x.title === 'Pagar a inscrição do congresso').done)) && (await ler(pg)).prog.indexOf('3 de 13 passos') === 0);

    // ----- revisão: o círculo respeita o checklist; sem checklist, conclui
    await linha(pg, 'Insuficiência cardíaca').locator('button.trl-n').click();
    await pg.waitForTimeout(250);
    const bloq = await pg.evaluate(() => ({ toast: document.querySelector('#toast').textContent, feito: Object.keys(S.prefs.rvDone || {}).length }));
    R.ok('com o checklist ligado (padrão), o círculo da revisão avisa para completar o checklist e não conclui', /checklist/i.test(bloq.toast) && bloq.feito === 0, JSON.stringify(bloq));
    await pg.evaluate(() => { S.prefs.rv = { chk: false, adapt: false }; save(); });
    await linha(pg, 'Insuficiência cardíaca').locator('button.trl-n').click();
    await pg.waitForTimeout(250);
    e1 = await ler(pg);
    const rvf = await pg.evaluate(() => Object.entries(S.prefs.rvDone || {}).map(([k, v]) => [k.split('|')[3], v]));
    R.ok('sem checklist, o círculo conclui a revisão com a data de hoje; ela fica feita e deixa de contar minutos e questões (35 questões)',
      rvf.length === 1 && rvf[0][1] === '2026-12-23' && /is-done/.test(e1.grupos[0].linhas.find((x) => /Insuficiência/.test(x.t)).cls) && /35 questões nas revisões/.test(e1.prog) && e1.prog.indexOf('4 de 13 passos · faltam 2h14') === 0, JSON.stringify([rvf, e1.prog]));
    await linha(pg, 'Insuficiência cardíaca').locator('button.trl-n').click();
    await pg.waitForTimeout(250);
    R.ok('clicar de novo desfaz a revisão', (await pg.evaluate(() => Object.keys(S.prefs.rvDone || {}).filter((k) => S.prefs.rvDone[k]).length)) === 0 && /40 questões nas revisões/.test((await ler(pg)).prog));

    // ----- botões das linhas e do cartão
    await pg.evaluate(() => { window.__q = null; window.rvQDlg = (k) => { window.__q = k; }; });
    await linha(pg, 'Anatomia do coração').locator('.trl-q').click();
    const qk = await pg.evaluate(() => window.__q);
    R.ok('a pílula "15 questões" abre as questões daquela revisão (mesma janela da aba Revisões)', /^rv\|.+\|2026-11-23\|30$/.test(qk || ''), qk);

    // habilidade: o botão abre o registro de prática já com os minutos sugeridos; a gaveta fica por baixo da janela
    await linha(pg, 'Sutura').getByRole('button', { name: 'Registrar' }).click();
    await pg.waitForTimeout(300);
    const jan = await pg.evaluate(() => {
      const m = document.querySelector('#modal'), f = document.querySelector('#fSkL'), c = m.getBoundingClientRect(), centro = document.elementFromPoint(c.left + c.width / 2, c.top + 60);
      return { aberta: !m.hidden, min: f ? f.elements.min.value : null, nome: f ? f.querySelector('b').textContent : '', porCima: !!(centro && centro.closest('#modal')), gaveta: !!document.querySelector('#trl') };
    });
    R.ok('"Registrar" abre o registro da habilidade com 15 min (o que falta da semana dividido pelos dias que sobram), por cima da gaveta, que continua aberta', jan.aberta && jan.min === '15' && jan.nome === 'Sutura' && jan.porCima && jan.gaveta, JSON.stringify(jan));
    await pg.keyboard.press('Escape');
    await pg.waitForTimeout(200);
    R.ok('Esc fecha primeiro só a janela; a gaveta continua aberta', (await aberta(pg)) && (await pg.evaluate(() => document.querySelector('#modal').hidden)));
    await linha(pg, 'Sutura').getByRole('button', { name: 'Registrar' }).click();
    await pg.waitForTimeout(250);
    await pg.fill('#fSkL [name=min]', '20');
    await pg.click('#fSkL button[type=submit], #fSkL .btn.primary');
    await pg.waitForTimeout(300);
    e1 = await ler(pg);
    const sut = e1.grupos[2].linhas.find((x) => /Sutura/.test(x.t));
    R.ok('ao salvar a prática, a gaveta se atualiza sozinha: Sutura fica feita ("hoje 20 min") e o foco não se perde', /is-done/.test(sut.cls) && /hoje 20 min$/.test(sut.s) && (await foco(pg)).indexOf('gaveta:') === 0, JSON.stringify([sut, await foco(pg)]));

    // ----- compromissos e atualizações vindas de fora da gaveta
    await pg.evaluate(() => { const o = occurrences(todayISO(), todayISO()).find((x) => x.act.theme === 'Aula de Fisiologia'); o.act.done[o.key] = Date.now(); commit('rerender'); });
    await pg.waitForTimeout(200);
    e1 = await ler(pg);
    R.ok('o que muda fora da gaveta aparece nela na hora (aula marcada como feita em outra tela)', /is-done/.test(e1.grupos[4].linhas[0].cls), JSON.stringify(e1.grupos[4].linhas));
    await linha(pg, 'Aula de Fisiologia').locator('button.trl-n').click();
    await pg.waitForTimeout(200);
    R.ok('o círculo do compromisso também marca e desfaz (occ-toggle)', !(await pg.evaluate(() => { const o = occurrences(todayISO(), todayISO()).find((x) => x.act.theme === 'Aula de Fisiologia'); return !!o.act.done[o.key]; })));

    // ----- Começar: revisão vai para o Pomodoro (Painel) com a revisão em foco
    await pg.evaluate(() => { document.querySelector('#trl .trl-bd').scrollTop = 0; });
    const proxId = await pg.evaluate(() => trlColeta().prox.id.slice(3));
    await pg.click('#trl .trl-next .btn.primary');
    await pg.waitForTimeout(450);
    const comecou = await pg.evaluate(() => ({ aberta: !!document.querySelector('#trl'), aba: UI.tab, foco: pmGet().cur.rvKey, sel: (document.querySelector('[data-pm=task]') || {}).value, inerte: document.querySelector('.appcol').inert, corpo: document.body.classList.contains('trl-on') }));
    R.ok('"Começar" fecha a gaveta, vai para o Painel e deixa a revisão em foco no Pomodoro', !comecou.aberta && comecou.aba === 'painel' && comecou.foco === proxId && comecou.sel === 'rv:' + proxId && !comecou.inerte && !comecou.corpo, JSON.stringify(comecou));

    // tarefa muito atrasada vira o próximo passo; "Começar" põe a tarefa em foco
    await pg.evaluate(() => { S.tasks.find((t) => t.title === 'Pagar a inscrição do congresso').deadline = addISO(todayISO(), -9); save(); rerender(); });
    await abrirTrilha(pg);
    const e2 = await ler(pg);
    R.ok('uma tarefa atrasada há 9 dias passa na frente das revisões como próximo passo', e2.prox.titulo === 'Pagar a inscrição do congresso' && e2.prox.botao === 'Começar' && /venceu há 9 dias/.test(e2.grupos[3].linhas[0].s), JSON.stringify([e2.prox, e2.grupos[3].linhas[0].s]));
    await pg.click('#trl .trl-next .btn.primary');
    await pg.waitForTimeout(400);
    R.ok('"Começar" numa tarefa fecha a gaveta e a põe em foco no Pomodoro', !(await aberta(pg)) && (await pg.evaluate(() => pmGet().cur.taskId === S.tasks.find((t) => t.title === 'Pagar a inscrição do congresso').id)));
    await pg.evaluate(() => { S.tasks.find((t) => t.title === 'Pagar a inscrição do congresso').deadline = addISO(todayISO(), -1); pmGet().cur.taskId = ''; pmGet().cur.rvKey = ''; save(); rerender(); });

    // ----- editar o que entra na trilha
    await abrirTrilha(pg);
    await pg.click('#trl .trl-ft button');
    await pg.waitForTimeout(250);
    const ed = await pg.evaluate(() => ({ chips: [...document.querySelectorAll('#trl .trl-ed .chip')].map((c) => [c.textContent.trim(), c.getAttribute('aria-pressed'), c.classList.contains('on')]), rodape: document.querySelector('#trl .trl-ft button').textContent.trim(), lista: !!document.querySelector('#trl .trl-g'), prox: !!document.querySelector('#trl .trl-next'), prog: !!document.querySelector('#trl .trl-prog') }));
    R.ok('"Editar o que entra na trilha" mostra um botão ligado/desligado para cada grupo (todos ligados) e o botão passa a "Pronto"', ed.chips.length === 5 && ed.chips.every((c) => c[1] === 'true' && c[2]) && ed.rodape === 'Pronto' && !ed.lista && !ed.prox && !ed.prog, JSON.stringify(ed));
    await pg.click('#trl .trl-ed .chip[data-k="hb"]');
    await pg.waitForTimeout(200);
    const ed2 = await pg.evaluate(() => ({ pref: S.prefs.trl, hb: document.querySelector('#trl .chip[data-k="hb"]').getAttribute('aria-pressed'), foco: document.activeElement.dataset.k }));
    R.ok('desligar "Hábitos" grava a escolha e o foco continua no mesmo botão', ed2.pref && ed2.pref.hb === false && ed2.pref.rv === true && ed2.hb === 'false' && ed2.foco === 'hb', JSON.stringify(ed2));
    await pg.click('#trl .trl-ft button');
    await pg.waitForTimeout(250);
    const e3 = await ler(pg);
    R.ok('ao voltar, os hábitos sumiram da lista e da conta: 10 passos, 4 grupos', e3.grupos.length === 4 && !e3.grupos.some((g) => /Hábitos/.test(g.nome)) && /de 10 passos/.test(e3.prog), JSON.stringify([e3.grupos.map((g) => g.nome), e3.prog]));
    await pg.click('#trl .trl-ft button');
    await pg.click('#trl .trl-ed .chip[data-k="hb"]');
    await pg.click('#trl .trl-ft button');
    await pg.waitForTimeout(200);
    R.ok('ligar de novo traz os hábitos de volta (13 passos)', /de 13 passos/.test((await ler(pg)).prog));

    // ----- fechar: botão, véu, Esc; o foco volta para onde estava
    await pg.click('#trl .trl-t [data-a="trl-close"]');
    await pg.waitForTimeout(250);
    const f1 = await pg.evaluate(() => ({ aberta: !!document.querySelector('#trl'), foco: document.activeElement.className + '|' + document.activeElement.dataset.a, inerte: document.querySelector('.appcol').inert || document.querySelector('#sb').inert, corpo: document.body.classList.contains('trl-on'), syncZ: getComputedStyle(document.querySelector('#sync')).zIndex, ui: UI.trl }));
    R.ok('o X fecha a gaveta, libera a página, devolve o ponto de sincronização à frente e o foco volta ao botão do topo', !f1.aberta && /pillb/.test(f1.foco) && /trl-open/.test(f1.foco) && !f1.inerte && !f1.corpo && f1.syncZ === '60' && f1.ui === false, JSON.stringify(f1));
    await abrirTrilha(pg);
    await pg.mouse.click(300, 450);
    await pg.waitForTimeout(250);
    R.ok('clicar no véu (fora da gaveta) fecha', !(await aberta(pg)));
    await abrirTrilha(pg);
    await pg.keyboard.press('Escape');
    await pg.waitForTimeout(250);
    R.ok('Esc fecha, com o foco de volta no botão do topo', !(await aberta(pg)) && /trl-open/.test(await pg.evaluate(() => document.activeElement.dataset.a || '')));
    await abrirTrilha(pg);
    await pg.evaluate(() => { ACT['tab-go']({ dataset: { v: 'semana' } }); });
    await pg.waitForTimeout(300);
    R.ok('trocar de aba (por exemplo, pela busca Ctrl K) fecha a gaveta e libera a página', !(await aberta(pg)) && !(await pg.evaluate(() => document.querySelector('.appcol').inert || document.querySelector('#sb').inert || document.body.classList.contains('trl-on'))) && (await pg.evaluate(() => UI.tab)) === 'semana');
    await pg.evaluate(() => { ACT['tab-go']({ dataset: { v: 'painel' } }); });
    await pg.waitForTimeout(250);
    await pg.evaluate(() => { ACT['trl-open']({ dataset: {} }); ACT['trl-open']({ dataset: {} }); });
    R.ok('abrir duas vezes não duplica a gaveta', (await pg.evaluate(() => document.querySelectorAll('#trl').length)) === 1);

    // o foco não escapa para a página enquanto a gaveta está aberta
    const fugiu = await (async () => {
      let fora = 0;
      for (let i = 0; i < 40; i++) { await pg.keyboard.press('Tab'); if (await pg.evaluate(() => { const e = document.activeElement; return !!(e && e !== document.body && (e.closest('.appcol') || e.closest('#sb'))); })) fora++; }
      return fora;
    })();
    R.ok('com o Tab, o foco anda só pelos botões da gaveta (40 toques, nenhum na página de trás)', fugiu === 0, fugiu);
    await pg.keyboard.press('Escape');

    // ----- estados vazios
    await pg.evaluate(() => { S.prefs.trl = { rv: false, hb: false, sk: false, tk: false, ev: false }; save(); });
    await abrirTrilha(pg);
    let vz = await pg.evaluate(() => ({ txt: document.querySelector('#trl .trl-bd').textContent.replace(/\s+/g, ' ').trim(), btn: !!document.querySelector('#trl .trl-bd [data-a="trl-edit"]'), prog: !!document.querySelector('#trl .trl-prog') }));
    R.ok('com todos os grupos desligados: "Nenhum bloco ligado na trilha." e um botão para escolher o que entra', /Nenhum bloco ligado na trilha\./.test(vz.txt) && vz.btn && !vz.prog, JSON.stringify(vz));
    await pg.click('#trl .trl-bd [data-a="trl-edit"]');
    await pg.waitForTimeout(200);
    R.ok('o botão do estado vazio abre a edição', (await pg.evaluate(() => document.querySelectorAll('#trl .trl-ed .chip').length)) === 5);
    await pg.keyboard.press('Escape');
    await pg.evaluate(() => { delete S.prefs.trl; S.acts = []; S.tasks = []; S.habits = []; S.skills = []; S.taskHist = []; save(); rerender(); });
    await abrirTrilha(pg);
    vz = await pg.evaluate(() => ({ txt: document.querySelector('#trl .trl-bd').textContent.replace(/\s+/g, ' ').trim(), prox: !!document.querySelector('#trl .trl-next'), prog: !!document.querySelector('#trl .trl-prog') }));
    R.ok('sem nada para hoje: "Nada na trilha de hoje." (sem barra nem cartão de próximo passo)', /Nada na trilha de hoje\./.test(vz.txt) && !vz.prox && !vz.prog, JSON.stringify(vz));
    await pg.keyboard.press('Escape');

    // tudo feito: cartão "Trilha concluída" e barra cheia
    await pg.evaluate(montar);
    await pg.evaluate(() => {
      S.prefs.rv = { chk: false, adapt: false };
      const T = todayISO(); S.prefs.rvDone = S.prefs.rvDone || {};
      reviewList(addISO(T, -6), T).filter((r) => r.kind === 'rv').forEach((r) => { S.prefs.rvDone[r.key] = T; });
      S.habits.forEach((h) => { if (h.log.indexOf(T) < 0) h.log.push(T); });
      S.skills.forEach((s) => { if (!s.practices.some((p) => p.date === T) && s.status === 'pratica' && skWeek(s) < s.weekMin) s.practices.push({ id: uid(), date: T, min: 15, note: '', at: 1 }); });
      S.tasks.filter((t) => !t.done && tDue(t) && tDue(t) <= T && !isBlockedTask(t)).forEach((t) => { t.done = true; t.doneAt = Date.now(); }); // a lista é tirada antes: concluir a primeira libera a bloqueada
      occurrences(T, T).forEach((o) => { o.act.done[o.key] = Date.now(); });
      save(); rerender();
    });
    await abrirTrilha(pg);
    const quase = await ler(pg);
    R.ok('concluir a tarefa que bloqueava outra libera a bloqueada: ela entra na trilha como próximo passo (14 passos, 13 feitos)', /^13 de 14 passos · faltam 5min/.test(quase.prog) && quase.prox.titulo === 'Imprimir o relatório' && quase.prox.botao === 'Começar', JSON.stringify([quase.prog, quase.prox]));
    await linha(pg, 'Imprimir o relatório').getByRole('button', { name: 'Concluir' }).click();
    await pg.waitForTimeout(250);
    const fim = await ler(pg);
    R.ok('com tudo feito: "14 de 14 passos", barra cheia e o cartão vira "Trilha concluída", sem botão', fim.prog === '14 de 14 passos' && fim.barra[0] === 14 && fim.barra[1] === 14 && fim.prox.rotulo === 'Trilha concluída' && fim.prox.titulo === 'Nada pendente por hoje.' && fim.prox.botao === '', JSON.stringify([fim.prog, fim.barra, fim.prox]));
    await pg.screenshot({ path: path.join(SAIDA, 'pr3', 'trilha-concluida.png') });
    // só sobra um compromisso (ele não tem botão de começar): o progresso diz 13 de 14, então o cartão não pode dizer "Trilha concluída"
    await linha(pg, 'Estudo Individual').locator('.trl-n').click();
    await pg.waitForTimeout(250);
    const soEv = await ler(pg);
    R.ok('desmarcar o único compromisso: "13 de 14 passos" e o cartão diz "Só compromissos" (não "Trilha concluída"), sem botão', soEv.prog === '13 de 14 passos' && soEv.barra[0] === 13 && soEv.prox.rotulo === 'Só compromissos' && soEv.prox.titulo === 'Nada a fazer agora. Faltam os compromissos de hoje.' && soEv.prox.botao === '', JSON.stringify([soEv.prog, soEv.barra, soEv.prox]));
    await linha(pg, 'Estudo Individual').locator('.trl-n').click();
    await pg.waitForTimeout(250);
    const fim2 = await ler(pg);
    R.ok('marcar o compromisso de novo: volta a "14 de 14 passos" e a "Trilha concluída"', fim2.prog === '14 de 14 passos' && fim2.prox.rotulo === 'Trilha concluída' && fim2.prox.titulo === 'Nada pendente por hoje.', JSON.stringify([fim2.prog, fim2.prox]));
    R.ok('nenhum erro de script durante o uso', erros.length === 0, JSON.stringify(erros));
    await ctx.close();
  }

  // ------------------------------------------------ tema claro: contraste dos textos
  {
    const { ctx, pg } = await novaPagina(nav, { viewport: { width: 1440, height: 900 } });
    await abrir(pg, SITE);
    await pg.evaluate(montar);
    await abrirTrilha(pg);
    const c = await pg.evaluate(() => {
      const cs = (s, p) => getComputedStyle(document.querySelector(s))[p];
      return { fundo: cs('#trl .trl', 'backgroundColor'), grupo: cs('#trl .trl-gh', 'color'), sub: cs('#trl .trl-b small', 'color'), atr: cs('#trl .trl-b .atr', 'color'), pilulaTx: cs('#trl .trl-q', 'color'), pilulaBg: cs('#trl .trl-q', 'backgroundColor'),
        apoio: cs('#trl .trl-next', 'backgroundColor'), rotulo: cs('#trl .trl-nt small', 'color'), titulo: cs('#trl .trl-nt b', 'color'), feito: cs('#trl .trl-i.is-done .trl-n', 'backgroundColor'), risco: cs('#trl .trl-i.is-done .trl-b b', 'color'), dataTx: cs('#trl .trl-t small', 'color') };
    });
    R.ok('claro: título dos grupos, subtítulos, datas e linhas feitas ≥ 4,5 sobre a gaveta', [c.grupo, c.sub, c.dataTx, c.risco].every((x) => contraste(x, c.fundo) >= 4.5), JSON.stringify([c.grupo, c.sub, c.dataTx, c.risco].map((x) => +contraste(x, c.fundo).toFixed(2))));
    R.ok('claro: "atrasada" em vermelho ≥ 4,5; a pílula de questões ≥ 4,5; o rótulo "Próximo passo" ≥ 4,5 sobre o fundo de apoio', contraste(c.atr, c.fundo) >= 4.5 && contraste(c.pilulaTx, c.pilulaBg) >= 4.5 && contraste(c.rotulo, c.apoio) >= 4.5, JSON.stringify([contraste(c.atr, c.fundo), contraste(c.pilulaTx, c.pilulaBg), contraste(c.rotulo, c.apoio)].map((x) => +x.toFixed(2))));
    R.ok('claro: o círculo de "feito" (verde) tem ≥ 3 contra a gaveta', contraste(c.feito, c.fundo) >= 3, contraste(c.feito, c.fundo).toFixed(2));
    await ctx.close();
  }

  // ------------------------------------------------ tema escuro
  {
    const { ctx, pg } = await novaPagina(nav, { viewport: { width: 1440, height: 900 } });
    await abrir(pg, SITE, { tema: 'dark' });
    await pg.evaluate(montar);
    await abrirTrilha(pg);
    const c = await pg.evaluate(() => {
      const cs = (s, p) => getComputedStyle(document.querySelector(s))[p];
      return { fundo: cs('#trl .trl', 'backgroundColor'), grupo: cs('#trl .trl-gh', 'color'), sub: cs('#trl .trl-b small', 'color'), atr: cs('#trl .trl-b .atr', 'color'), pilulaTx: cs('#trl .trl-q', 'color'), pilulaBg: cs('#trl .trl-q', 'backgroundColor'),
        apoio: cs('#trl .trl-next', 'backgroundColor'), rotulo: cs('#trl .trl-nt small', 'color'), titulo: cs('#trl .trl-nt b', 'color'), feito: cs('#trl .trl-i.is-done .trl-n', 'backgroundColor'), risco: cs('#trl .trl-i.is-done .trl-b b', 'color'), dataTx: cs('#trl .trl-t small', 'color') };
    });
    R.ok('escuro: grupos, subtítulos, datas e linhas feitas ≥ 4,5 sobre a gaveta', [c.grupo, c.sub, c.dataTx, c.risco].every((x) => contraste(x, c.fundo) >= 4.5), JSON.stringify([c.grupo, c.sub, c.dataTx, c.risco].map((x) => +contraste(x, c.fundo).toFixed(2))));
    R.ok('escuro: "atrasada" ≥ 4,5, pílula de questões ≥ 4,5, "Próximo passo" ≥ 4,5 e título do cartão ≥ 4,5', contraste(c.atr, c.fundo) >= 4.5 && contraste(c.pilulaTx, c.pilulaBg) >= 4.5 && contraste(c.rotulo, c.apoio) >= 4.5 && contraste(c.titulo, c.apoio) >= 4.5, JSON.stringify([contraste(c.atr, c.fundo), contraste(c.pilulaTx, c.pilulaBg), contraste(c.rotulo, c.apoio), contraste(c.titulo, c.apoio)].map((x) => +x.toFixed(2))));
    await pg.screenshot({ path: path.join(SAIDA, 'pr3', 'trilha-escuro.png') });
    await ctx.close();
  }

  // ------------------------------------------------ celular: tela cheia, atalho no Painel e no menu "⋯"
  {
    const { ctx, pg } = await novaPagina(nav, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await abrir(pg, SITE);
    await pg.evaluate(() => { ACT['tab-go']({ dataset: { v: 'painel' } }); });
    await pg.evaluate(montar);
    await pg.waitForTimeout(300);
    const at = await pg.evaluate(() => { const b = document.querySelector('.trl-pb'), p = document.querySelector('.pillb[title="Trilha do dia"]'); const r = b.getBoundingClientRect(); return { painel: getComputedStyle(b).display, noTopo: getComputedStyle(p).display, w: Math.round(r.width), h: Math.round(r.height), naLinha: b.closest('.painelhead') !== null }; });
    R.ok('no celular o atalho "Trilha do dia" aparece no cabeçalho do Painel (o botão do topo some)', at.painel !== 'none' && at.noTopo === 'none' && at.naLinha && at.h >= 28, JSON.stringify(at));
    await pg.tap('.trl-pb');
    await pg.waitForTimeout(400);
    const m = await pg.evaluate(() => {
      const t = document.querySelector('#trl .trl').getBoundingClientRect(), n = document.querySelector('#trl .trl-i button.trl-n'), r = n.getBoundingClientRect(), mx = r.left + r.width / 2, my = r.top + r.height / 2;
      const alvo = (dx) => document.elementFromPoint(mx + dx, my);
      const btn = document.querySelector('#trl .trl-a .btn.sm'), br = btn.getBoundingClientRect(), ft = document.querySelector('#trl .trl-ft').getBoundingClientRect();
      return { w: Math.round(t.width), h: Math.round(t.height), esq: Math.round(t.left), noN: alvo(0) === n, perto: alvo(9) === n && alvo(-9) === n, btnH: Math.round(br.height), rodape: Math.round(ft.bottom), rolagemX: document.querySelector('#trl .trl-bd').scrollWidth <= document.querySelector('#trl .trl-bd').clientWidth + 1 };
    });
    R.ok('no celular a gaveta ocupa a tela toda (390 × 844), sem rolagem para os lados', m.w === 390 && m.h === 844 && m.esq === 0 && m.rolagemX, JSON.stringify(m));
    R.ok('o círculo é fácil de tocar (a área passa dos 20 px do desenho) e os botões das linhas têm ≥ 36 px de altura', m.noN && m.perto && m.btnH >= 36, JSON.stringify([m.noN, m.perto, m.btnH]));
    await pg.screenshot({ path: path.join(SAIDA, 'pr3', 'trilha-celular.png') });
    await pg.tap('#trl .trl-t [data-a="trl-close"]');
    await pg.waitForTimeout(250);
    // menu "⋯"
    await pg.tap('#btnMore');
    await pg.waitForTimeout(300);
    const linhaMenu = await pg.evaluate(() => [...document.querySelectorAll('#modal .mm-row')].map((b) => b.textContent.trim()).filter((t) => /Trilha/.test(t)));
    R.ok('o menu "⋯" (Mais opções) tem a linha "Trilha do dia" para qualquer tela', linhaMenu.length === 1, JSON.stringify(linhaMenu));
    await pg.locator('#modal .mm-row').filter({ hasText: 'Trilha do dia' }).tap();
    await pg.waitForTimeout(400);
    R.ok('a linha do menu abre a gaveta', (await aberta(pg)) && (await pg.evaluate(() => document.querySelector('#modal').hidden)));
    await pg.keyboard.press('Escape');
    await pg.waitForTimeout(250);
    R.ok('fechar sem botão de origem leva o foco ao botão "⋯"', !(await aberta(pg)) && (await pg.evaluate(() => document.activeElement.id)) === 'btnMore');
    await ctx.close();
  }

  await nav.close();
  process.exitCode = R.resumo() ? 1 : 0;
})().catch((e) => { console.error('ERRO', e); process.exit(1); });
