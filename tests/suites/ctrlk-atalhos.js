// Busca geral (Ctrl K) com atalhos de ação rápida: t: tarefa, e: atividade, g: gasto, n: nota rápida e q: pular para uma questão.
// A busca vazia lista os atalhos; cada um mostra uma prévia antes de confirmar (Enter ou o botão). O antigo +t e +e continua valendo.
// O relógio da página fica em 23/12/2026 (quarta). Os dados abaixo são montados aqui para as contas serem sempre as mesmas.
'use strict';
const fs = require('fs');
const path = require('path');
const { SITE, SAIDA, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');
const R = resultados('Ctrl K: atalhos de ação rápida');

const lum = (c) => {
  const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const sem = (t) => String(t || '').replace(/\s+/g, ' ').trim(); // o dinheiro vem com espaço não separável (R$ 45,90)

// Dados de hoje: uma conta a mais, um cartão, dois gastos antigos (o histórico que sugere a categoria), pasta de notas vazia,
// duas tarefas com o mesmo começo (para conferir a seta + Enter), uma nota e quatro questões (uma sem gabarito completo).
const montar = () => {
  const now = Date.now(), T0 = todayISO(), F = S.fin;
  F.accounts = [F.accounts[0], { id: uid(), name: 'Poupança', start: 500 }];
  F.cards = [{ id: uid(), name: 'Nubank', limit: 3000, close: 5, due: 12, acc: F.accounts[0].id }];
  F.spends = [
    { id: uid(), date: addISO(T0, -9), desc: 'Mercado Bom Preço', amount: 132.4, cat: 'Alimentação', pay: 'debit', card: '', acc: F.accounts[0].id, n: 1 },
    { id: uid(), date: addISO(T0, -30), desc: 'Farmácia Pague Menos', amount: 48, cat: 'Saúde', pay: 'credit', card: F.cards[0].id, acc: '', n: 1 }
  ];
  S.prefs.finLast = { pay: 'debit', card: F.cards[0].id, acc: F.accounts[0].id };
  S.folders = [];
  const tk = (title) => ({ id: uid(), title, notes: '', obs: '', deadline: '', deadlineTime: '', catId: '', docId: '', link: '', done: false, createdAt: now, activityIds: [], goalIds: [], linkIds: [], itemIds: [], where: '', plan: {}, dateIds: [], moneys: [], group: '', subs: [], min: 0, focoIds: [], deckIds: [], actualMin: 0, repeat: null, blockedBy: '' });
  S.tasks = [tk('Alfa teste'), tk('Alfa outro')];
  const base = { folderId: '', catId: '', cd: null, deckIds: [], focoIds: [], created: now, updated: now };
  const q = (num, prova, ano, grupo, txt, ok) => normNote(Object.assign({ id: uid(), type: 'questao', title: 'Q' + num + ' | ' + prova + ' ' + ano, html: '<div>' + txt + '</div>', wrong: ok === false ? '' : '<div>B) Conduta errada</div>', right: ok === false ? '' : '<div>A) Conduta correta</div>', just: '<div>Comentário</div>', prova: prova, ano: ano, nivel: 'R1', qgroup: grupo, qs: { n: 0, ok: 0, last: 0, lastOk: false } }, base));
  S.notes = [
    normNote(Object.assign({ id: uid(), type: 'nota', title: 'Insuficiência cardíaca: resumo', html: '<div>Classificação de Framingham</div>' }, base)),
    q(12, 'UEPA', '2023', 'Cardiologia', 'Homem de 62 anos com dor torácica em aperto há 40 minutos, sudorese e ECG com supra de ST em parede inferior. Qual a conduta inicial?'),
    q(112, 'UEPA', '2023', 'Trauma', 'Paciente vítima de colisão automobilística chega ao pronto-socorro com hipotensão e abdome distendido. Qual a conduta?'),
    q(12, 'UEPA', '2022', 'Neonatologia', 'Recém-nascido a termo, 2 horas de vida, apresenta desconforto respiratório com gemência e tiragem. Qual o diagnóstico?'),
    q(7, 'USP', '2023', 'Pediatria', 'Lactente de 8 meses com febre e irritabilidade, sem foco aparente. Qual a melhor conduta?'),
    q(3, 'USP', '2021', 'Clínica', 'Mulher de 30 anos com cefaleia recorrente. Qual o diagnóstico?', false)
  ];
  S.qt = null; UI.qt = null;
  save(); rerender();
};

const abrirBusca = async (pg) => { await pg.keyboard.press('Control+k'); await pg.waitForSelector('#gsq'); await pg.waitForTimeout(250); };
const digitar = async (pg, txt) => { await pg.fill('#gsq', txt); await pg.waitForTimeout(300); };
const fechar = async (pg) => { await pg.evaluate(() => { closeModal(); }); await pg.waitForTimeout(80); };
const toastTxt = (pg) => pg.evaluate(() => document.querySelector('#toast').textContent);
// o cartão de prévia: título, linhas (rótulo, valor), dica, botão e os botões de conta/cartão
const carta = (pg) => pg.evaluate(() => {
  const cap = document.querySelector('#gsList .gs-cap');
  if (!cap) return null;
  const t = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
  return {
    cab: t(cap.querySelector('.gs-cap-h')),
    linhas: [...cap.querySelectorAll('.gs-caprow')].map((r) => [t(r.children[0]), t(r.children[1])]),
    nota: t(cap.querySelector('.gs-caprow small')), dica: t(cap.querySelector('.gs-cap-f span')), botao: t(cap.querySelector('.gs-cap-f .btn')),
    contas: [...cap.querySelectorAll('.gs-po')].map((b) => [t(b), b.classList.contains('on'), b.getAttribute('aria-pressed')]),
    texto: t(cap)
  };
});
const valor = (c, rot) => { const l = (c && c.linhas || []).find((x) => x[0] === rot); return l ? l[1] : undefined; };
const linhas = (pg) => pg.evaluate(() => [...document.querySelectorAll('#gsList .gs-i')].map((b) => ({ t: b.querySelector('b').textContent.trim(), s: (b.querySelector('small') || {}).textContent || '', d: (b.querySelector('.gs-s') || {}).textContent || '', sel: b.classList.contains('sel'), a: b.dataset.a, marks: [...b.querySelectorAll('mark')].map((m) => m.textContent) })));
const ultimoGasto = (pg) => pg.evaluate(() => { const s = S.fin.spends[S.fin.spends.length - 1]; return Object.assign({}, s, { accNome: accName(s.acc), cartao: (S.fin.cards.find((c) => c.id === s.card) || {}).name || '' }); });

(async () => {
  fs.mkdirSync(path.join(SAIDA, 'pr4'), { recursive: true });
  const nav = await abrirNavegador();

  // ------------------------------------------------ computador, tema claro
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 1440, height: 900 } });
    await abrir(pg, SITE);
    await pg.evaluate(() => { ACT['tab-go']({ dataset: { v: 'painel' } }); });
    await pg.evaluate(montar);
    await pg.waitForTimeout(300);

    // ----- busca vazia: os atalhos
    await abrirBusca(pg);
    const foco0 = await pg.evaluate(() => document.activeElement.id);
    R.ok('Ctrl K abre a busca com o cursor no campo (enterkeyhint="go" para o teclado do celular)', foco0 === 'gsq' && (await pg.evaluate(() => document.querySelector('#gsq').getAttribute('enterkeyhint'))) === 'go', foco0);
    const chips0 = await pg.evaluate(() => [...document.querySelectorAll('#gsChips .gs-ch')].map((b) => [b.textContent.replace(/\s+/g, ' ').trim(), b.getAttribute('aria-pressed'), b.dataset.k]));
    R.ok('abaixo do campo, 5 botões de atalho: t: tarefa, e: atividade, g: gasto, n: nota, q: questão (nenhum ativo)', JSON.stringify(chips0.map((c) => c[0])) === JSON.stringify(['t: tarefa', 'e: atividade', 'g: gasto', 'n: nota', 'q: questão']) && chips0.every((c) => c[1] === 'false'), JSON.stringify(chips0));
    const ini = await pg.evaluate(() => ({ grupos: [...document.querySelectorAll('#gsList .cite-g')].map((e) => e.textContent.trim()), dica: document.querySelector('#gsList .gs-dica').textContent.trim(), teclas: [...document.querySelectorAll('.gs-keys span')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()), sel: document.querySelectorAll('#gsList .gs-i.sel').length }));
    const l0 = await linhas(pg);
    R.ok('a lista começa por "Atalhos de ação rápida": as 5 ações com o exemplo à direita, nenhuma marcada', JSON.stringify(l0.map((x) => [x.t, x.d])) === JSON.stringify([['Criar tarefa', 't: revisar slides amanhã 19h'], ['Criar atividade na agenda', 'e: tutoria sexta 8h 2h'], ['Lançar gasto em Finanças', 'g: 45,90 mercado ontem'], ['Criar nota rápida', 'n: ideia para o caso clínico'], ['Pular para uma questão', 'q: uepa 2023 12']]) && ini.sel === 0 && ini.grupos[0] === 'Atalhos de ação rápida', JSON.stringify([l0, ini.grupos]));
    R.ok('"Ou digite para procurar em tudo": uma linha curta (sem a lista enorme de antes) com a dica do #', ini.grupos[1] === 'Ou digite para procurar em tudo' && /Use # para marcadores\.$/.test(ini.dica) && !/fluxogramas|baralhos/.test(ini.dica), ini.dica);
    R.ok('rodapé de teclas: ↑↓ escolher, Enter confirmar, Tab completar o atalho, Esc fechar', JSON.stringify(ini.teclas) === JSON.stringify(['↑↓escolher', 'Enter confirmar'.replace(' ', ''), 'Tabcompletar o atalho', 'Escfechar']), JSON.stringify(ini.teclas));
    await pg.keyboard.press('ArrowUp');
    const sobe = (await linhas(pg)).findIndex((x) => x.sel);
    await pg.keyboard.press('ArrowDown');
    const desce = (await linhas(pg)).findIndex((x) => x.sel);
    R.ok('a seta para cima, sem nada marcado, vai à última ação; a seta para baixo dá a volta para a primeira', sobe === 4 && desce === 0, JSON.stringify([sobe, desce]));
    await pg.keyboard.press('Enter');
    await pg.waitForTimeout(250);
    const aposEnter = await pg.evaluate(() => ({ v: document.querySelector('#gsq').value, foco: document.activeElement.id, aberta: !document.querySelector('#modal').hidden, on: [...document.querySelectorAll('#gsChips .gs-ch.on')].map((b) => b.dataset.k + ':' + b.getAttribute('aria-pressed')) }));
    const cT0 = await carta(pg);
    R.ok('Enter numa ação escreve o atalho no campo ("t: "), deixa a busca aberta, marca o botão t: e mostra como usar', aposEnter.v === 't: ' && aposEnter.foco === 'gsq' && aposEnter.aberta && aposEnter.on.join() === 't:true' && /Escreva o título depois de t:\./.test(cT0.texto), JSON.stringify([aposEnter, cT0 && cT0.texto]));
    await pg.click('#gsChips .gs-ch[data-k="g"]');
    await pg.waitForTimeout(200);
    const aposClique = await pg.evaluate(() => ({ v: document.querySelector('#gsq').value, foco: document.activeElement.id, on: [...document.querySelectorAll('#gsChips .gs-ch.on')].map((b) => b.dataset.k) }));
    R.ok('clicar num botão de atalho também escreve "g: " e devolve o foco ao campo', aposClique.v === 'g: ' && aposClique.foco === 'gsq' && aposClique.on.join() === 'g', JSON.stringify(aposClique));
    await digitar(pg, 'n');
    await pg.keyboard.press('Tab');
    await pg.waitForTimeout(200);
    const tabN = await pg.evaluate(() => ({ v: document.querySelector('#gsq').value, foco: document.activeElement.id }));
    R.ok('a letra sozinha + Tab completa o atalho ("n" vira "n: ") e o foco fica no campo', tabN.v === 'n: ' && tabN.foco === 'gsq', JSON.stringify(tabN));
    await digitar(pg, 'insuf');
    await pg.keyboard.press('Tab');
    const tabOutro = await pg.evaluate(() => document.activeElement.id);
    R.ok('com outro texto, o Tab continua andando pelos botões (não é tomado pelo atalho)', tabOutro !== 'gsq', tabOutro);

    // ----- t: tarefa
    await pg.evaluate(montar);
    await abrirBusca(pg);
    await digitar(pg, 't: revisar slides amanhã 19h 30m');
    const cT = await carta(pg);
    R.ok('t: mostra a prévia da tarefa: título, prazo com a hora e a duração estimada', cT && cT.cab === 'Nova tarefa' && valor(cT, 'Título') === 'Revisar slides' && valor(cT, 'Prazo') === 'Quinta, 24 Dez às 19:00' && valor(cT, 'Duração estimada') === '30min', JSON.stringify(cT));
    R.ok('a prévia diz "Enter para criar" e tem o botão "Criar tarefa" (para quem usa o toque)', cT.dica === 'Enter para criar' && cT.botao === 'Criar tarefa', JSON.stringify([cT.dica, cT.botao]));
    const nT = await pg.evaluate(() => S.tasks.length);
    await pg.keyboard.press('Enter');
    await pg.waitForTimeout(300);
    const tNova = await pg.evaluate(() => { const t = S.tasks[S.tasks.length - 1]; return { n: S.tasks.length, t: t.title, d: t.deadline, h: t.deadlineTime, m: t.min, aberta: !document.querySelector('#modal').hidden }; });
    R.ok('Enter cria a tarefa (prazo 24/12 às 19:00, 30 min), fecha a busca e avisa', tNova.n === nT + 1 && tNova.t === 'Revisar slides' && tNova.d === '2026-12-24' && tNova.h === '19:00' && tNova.m === 30 && !tNova.aberta && (await toastTxt(pg)) === 'Tarefa criada para 24 Dez às 19:00.', JSON.stringify([tNova, await toastTxt(pg)]));
    await abrirBusca(pg);
    await digitar(pg, '+t comprar jaleco hoje');
    R.ok('o antigo "+t" continua valendo, com a mesma prévia', (await carta(pg)).cab === 'Nova tarefa' && valor(await carta(pg), 'Título') === 'Comprar jaleco' && (await pg.evaluate(() => document.querySelector('#gsChips .gs-ch.on').dataset.k)) === 't');
    await pg.click('#gsList .gs-cap-f .btn');
    await pg.waitForTimeout(300);
    R.ok('o botão "Criar tarefa" faz o mesmo que o Enter', (await pg.evaluate(() => S.tasks[S.tasks.length - 1].title + '|' + S.tasks[S.tasks.length - 1].deadline)) === 'Comprar jaleco|2026-12-23');
    await abrirBusca(pg);
    await digitar(pg, 't:');
    await pg.keyboard.press('Enter');
    await pg.waitForTimeout(200);
    R.ok('"t:" sem texto, Enter: avisa que falta o título e a busca continua aberta', (await toastTxt(pg)) === 'Escreva o título depois de “t:”.' && (await pg.evaluate(() => !document.querySelector('#modal').hidden && !!document.querySelector('#gsq'))), await toastTxt(pg));
    await fechar(pg);

    // ----- e: atividade
    await pg.evaluate(montar);
    await abrirBusca(pg);
    await digitar(pg, 'e: tutoria sexta 8h 2h');
    const cE = await carta(pg);
    R.ok('e: entende "sexta 8h 2h": tema, dia, horário e duração', cE && cE.cab === 'Nova atividade' && valor(cE, 'Tema') === 'Tutoria' && valor(cE, 'Dia') === 'Sexta, 25 Dez' && valor(cE, 'Horário') === '08:00' && valor(cE, 'Duração') === '2h' && cE.botao === 'Criar atividade' && cE.dica === 'Enter para criar', JSON.stringify(cE));
    const nA = await pg.evaluate(() => S.acts.length);
    await pg.keyboard.press('Enter');
    await pg.waitForTimeout(400);
    const aNova = await pg.evaluate(() => { const a = S.acts.find((x) => x.theme === 'Tutoria'); return { n: S.acts.length, d: a && a.slots[0].date, i: a && a.slots[0].start, f: a && a.slots[0].end, aberta: !document.querySelector('#modal').hidden }; });
    R.ok('Enter cria a atividade direto (25/12, 08:00 às 10:00), sem abrir formulário', aNova.n === nA + 1 && aNova.d === '2026-12-25' && aNova.i === '08:00' && aNova.f === '10:00' && !aNova.aberta && (await toastTxt(pg)) === 'Atividade criada para 25 Dez às 08:00.', JSON.stringify([aNova, await toastTxt(pg)]));
    await abrirBusca(pg);
    await digitar(pg, 'e: estudar anatomia');
    const cE2 = await carta(pg);
    R.ok('sem dia e horário, a prévia avisa que abre o formulário preenchido (botão "Abrir o formulário")', cE2.dica === 'Enter para abrir o formulário preenchido' && cE2.botao === 'Abrir o formulário' && valor(cE2, 'Horário') === 'próximo horário livre', JSON.stringify(cE2));
    await pg.keyboard.press('Enter');
    await pg.waitForTimeout(400);
    const form = await pg.evaluate(() => ({ aberta: !document.querySelector('#modal').hidden, busca: !!document.querySelector('#gsq'), tema: [...document.querySelectorAll('#modal input')].some((i) => i.value === 'Estudar anatomia'), n: S.acts.length }));
    R.ok('Enter abre o formulário da atividade com o tema "Estudar anatomia" (nada criado ainda)', form.aberta && !form.busca && form.tema && form.n === nA + 1, JSON.stringify(form));
    await fechar(pg);

    // ----- g: gasto
    await pg.evaluate(montar);
    await abrirBusca(pg);
    await digitar(pg, 'g: 45,90 mercado ontem');
    const cG = await carta(pg);
    R.ok('g: mostra valor, descrição, categoria sugerida pelo histórico, data e conta',
      cG && cG.cab === 'Lançar gasto' && valor(cG, 'Valor') === 'R$ 45,90' && valor(cG, 'Descrição') === 'Mercado' && /^Alimentação sugerida pelos seus últimos lançamentos$/.test(valor(cG, 'Categoria')) && valor(cG, 'Data') === 'ontem (terça, 22 Dez)' && valor(cG, 'Conta') === 'Conta principal', JSON.stringify(cG));
    R.ok('os botões de conta e cartão aparecem (a conta usada por último vem marcada), com a dica do Tab e o botão "Lançar"',
      JSON.stringify(cG.contas) === JSON.stringify([['Conta principal', true, 'true'], ['Poupança', false, 'false'], ['Nubank (crédito)', false, 'false']]) && cG.dica === 'Enter para lançar · Tab troca a conta' && cG.botao === 'Lançar', JSON.stringify([cG.contas, cG.dica, cG.botao]));
    R.ok('abaixo do cartão, exemplos de outras formas de escrever (data, cartão)', /Também aceito: g: 120 farmácia 15\/12 · no cartão: g: 89,90 livro no nubank/.test(sem(await pg.evaluate(() => document.querySelector('#gsList').textContent))));
    await pg.keyboard.press('Tab');
    await pg.waitForTimeout(200);
    const tab1 = await carta(pg), foco1 = await pg.evaluate(() => document.activeElement.id);
    await pg.keyboard.press('Tab');
    await pg.waitForTimeout(200);
    const tab2 = await carta(pg);
    await pg.keyboard.press('Tab');
    await pg.waitForTimeout(200);
    const tab3 = await carta(pg);
    R.ok('Tab troca a conta ou o cartão em volta: Poupança, depois Nubank (no crédito), depois volta à conta principal; o foco fica no campo',
      valor(tab1, 'Conta') === 'Poupança' && tab1.contas[1][1] === true && valor(tab2, 'Cartão') === 'Nubank' && tab2.contas[2][1] === true && valor(tab3, 'Conta') === 'Conta principal' && foco1 === 'gsq', JSON.stringify([valor(tab1, 'Conta'), valor(tab2, 'Cartão'), valor(tab3, 'Conta'), foco1]));
    await pg.keyboard.press('Tab');
    await pg.waitForTimeout(200);
    await pg.keyboard.press('Enter');
    await pg.waitForTimeout(300);
    const g1 = await ultimoGasto(pg);
    const fl = await pg.evaluate(() => S.prefs.finLast);
    R.ok('Enter lança na conta escolhida (Poupança): valor, data de ontem, categoria, descrição; a busca fecha e avisa',
      g1.amount === 45.9 && g1.date === '2026-12-22' && g1.desc === 'Mercado' && g1.cat === 'Alimentação' && g1.pay === 'debit' && g1.accNome === 'Poupança' && g1.n === 1 && !(await pg.evaluate(() => !document.querySelector('#modal').hidden)) && (await toastTxt(pg)) === 'Saída descontada da conta.', JSON.stringify([g1, await toastTxt(pg)]));
    R.ok('a última forma de pagar fica guardada (o formulário de Finanças já abre nela)', fl.pay === 'debit' && fl.acc === g1.acc, JSON.stringify(fl));
    await abrirBusca(pg);
    await digitar(pg, 'g: 89,90 livro no nubank');
    const cG2 = await carta(pg);
    R.ok('o nome do cartão no texto escolhe o cartão: "livro" vira Educação (pela descrição) e o "no nubank" sai da descrição',
      valor(cG2, 'Cartão') === 'Nubank' && valor(cG2, 'Descrição') === 'Livro' && /^Educação sugerida pela descrição$/.test(valor(cG2, 'Categoria')) && cG2.contas[2][1] === true, JSON.stringify(cG2));
    await pg.keyboard.press('Enter');
    await pg.waitForTimeout(300);
    const g2 = await ultimoGasto(pg);
    R.ok('no cartão, o gasto vai para a fatura (1 parcela) e o aviso diz isso', g2.pay === 'credit' && g2.cartao === 'Nubank' && g2.n === 1 && g2.acc === '' && g2.amount === 89.9 && (await toastTxt(pg)) === 'Saída lançada na fatura do cartão.', JSON.stringify([g2, await toastTxt(pg)]));
    await abrirBusca(pg);
    await digitar(pg, 'g: 300 tênis 3x nubank');
    const cG3 = await carta(pg);
    R.ok('"3x" são as parcelas: o cartão mostra 3x de R$ 100,00', valor(cG3, 'Cartão') === 'Nubank | 3x de R$ 100,00' && valor(cG3, 'Valor') === 'R$ 300,00' && valor(cG3, 'Categoria').indexOf('Vestuário') === 0, JSON.stringify(cG3));
    await pg.keyboard.press('Enter');
    await pg.waitForTimeout(300);
    R.ok('e o gasto é lançado em 3 parcelas', (await ultimoGasto(pg)).n === 3 && (await ultimoGasto(pg)).pay === 'credit');
    await abrirBusca(pg);
    await digitar(pg, 'g: 120 farmácia 15/12');
    const cG4 = await carta(pg);
    R.ok('15/12 é a data; a categoria vem do gasto antigo com "farmácia" (Saúde)', valor(cG4, 'Data') === 'terça, 15 Dez' && /^Saúde sugerida pelos seus últimos lançamentos$/.test(valor(cG4, 'Categoria')), JSON.stringify(cG4.linhas));
    await digitar(pg, 'g: 23 uber sexta');
    const cG5 = await carta(pg);
    R.ok('"sexta" é a última sexta (18/12); "uber" vira Locomoção', valor(cG5, 'Data') === 'sexta, 18 Dez' && valor(cG5, 'Categoria').indexOf('Locomoção') === 0, JSON.stringify(cG5.linhas));
    await digitar(pg, 'g: R$ 1.234,56 notebook');
    R.ok('R$ 1.234,56 é lido como mil duzentos e trinta e quatro reais e cinquenta e seis centavos', valor(await carta(pg), 'Valor') === 'R$ 1.234,56', valor(await carta(pg), 'Valor'));
    await digitar(pg, 'g: 50 cinema crédito');
    R.ok('a palavra "crédito" escolhe o cartão; a palavra não fica na descrição', valor(await carta(pg), 'Cartão') === 'Nubank' && valor(await carta(pg), 'Descrição') === 'Cinema', JSON.stringify((await carta(pg)).linhas));
    await digitar(pg, 'g: 31/02 mercado 20');
    R.ok('data que não existe (31/02) é ignorada: vale hoje', valor(await carta(pg), 'Data').indexOf('hoje') === 0, valor(await carta(pg), 'Data'));
    await digitar(pg, 'g: 30 xyz');
    const cG6 = await carta(pg);
    R.ok('sem categoria que dê para adivinhar, a prévia pede para escolher e o botão vira "Abrir o formulário"', valor(cG6, 'Categoria') === 'escolher ao lançar' && cG6.dica === 'Enter abre o formulário para escolher a categoria' && cG6.botao === 'Abrir o formulário', JSON.stringify([cG6.linhas, cG6.dica, cG6.botao]));
    const nG = await pg.evaluate(() => S.fin.spends.length);
    await pg.keyboard.press('Enter');
    await pg.waitForTimeout(400);
    const fg = await pg.evaluate(() => { const f = document.querySelector('#fSpend'); return f ? { v: f.elements.amount.value, d: f.elements.desc.value, n: S.fin.spends.length, aberta: !document.querySelector('#modal').hidden } : null; });
    R.ok('Enter abre o formulário de saída com o valor 30 e a descrição "Xyz" já preenchidos (nada lançado ainda)', fg && fg.v === '30' && fg.d === 'Xyz' && fg.n === nG, JSON.stringify(fg));
    await fechar(pg);
    await abrirBusca(pg);
    await digitar(pg, 'g: mercado');
    const cG7 = await carta(pg);
    R.ok('sem valor, a prévia explica como escrever; Enter avisa e a busca continua aberta', /Escreva o valor, o que foi/.test(cG7.texto) && (await pg.keyboard.press('Enter'), await pg.waitForTimeout(200), await toastTxt(pg)) === 'Escreva o valor do gasto depois de “g:”.' && (await pg.evaluate(() => !!document.querySelector('#gsq'))));
    await fechar(pg);

    // ----- n: nota rápida
    await pg.evaluate(montar);
    await abrirBusca(pg);
    await digitar(pg, 'n: Ideia: revisar ECG antes da tutoria de sexta #cardiologia');
    const cN = await carta(pg);
    R.ok('n: mostra título (sem o #marcador), pasta "Caixa de entrada" e os marcadores achados no texto',
      cN && cN.cab === 'Nota rápida' && valor(cN, 'Título') === 'Ideia: revisar ECG antes da tutoria de sexta' && valor(cN, 'Onde fica') === 'Notas › Caixa de entrada' && valor(cN, 'Marcadores') === '#cardiologia' && cN.dica === 'Enter para criar e abrir · Ctrl+Enter para criar sem sair daqui' && cN.botao === 'Criar e abrir', JSON.stringify(cN));
    const nN = await pg.evaluate(() => S.notes.length);
    await pg.keyboard.press('Enter');
    await pg.waitForTimeout(500);
    const nota1 = await pg.evaluate(() => { const n = S.notes[S.notes.length - 1], f = S.folders.find((x) => x.id === n.folderId); return { n: S.notes.length, tipo: n.type, titulo: n.title, pasta: f && f.name, pastas: S.folders.length, tags: noteTags(n), aba: UI.tab, aberta: !!(UI.nview && UI.nview.id === n.id && UI.nview.edit), modal: !document.querySelector('#modal').hidden }; });
    R.ok('Enter cria a nota na pasta "Caixa de entrada" (criada na hora), com o marcador, e abre a nota para editar em Notas', nota1.n === nN + 1 && nota1.tipo === 'nota' && nota1.titulo === 'Ideia: revisar ECG antes da tutoria de sexta' && nota1.pasta === 'Caixa de entrada' && nota1.pastas === 1 && nota1.tags.join() === 'cardiologia' && nota1.aba === 'notas' && nota1.aberta && !nota1.modal, JSON.stringify(nota1));
    await pg.evaluate(() => { ACT['tab-go']({ dataset: { v: 'painel' } }); });
    await pg.waitForTimeout(250);
    await abrirBusca(pg);
    await digitar(pg, 'n: comprar caneta para a prova');
    R.ok('sem #marcador, a prévia diz como marcar', /nenhum \(use #cardiologia no texto\)/.test(valor(await carta(pg), 'Marcadores')));
    await pg.keyboard.press('Control+Enter');
    await pg.waitForTimeout(400);
    const nota2 = await pg.evaluate(() => { const n = S.notes[S.notes.length - 1]; return { titulo: n.title, pastas: S.folders.length, pasta: (S.folders.find((x) => x.id === n.folderId) || {}).name, aba: UI.tab, modal: !document.querySelector('#modal').hidden }; });
    R.ok('Ctrl+Enter cria sem sair da tela (continua no Painel), na mesma pasta (nenhuma pasta nova), e avisa', nota2.titulo === 'Comprar caneta para a prova' && nota2.pastas === 1 && nota2.pasta === 'Caixa de entrada' && nota2.aba === 'painel' && !nota2.modal && (await toastTxt(pg)) === 'Nota criada na Caixa de entrada.', JSON.stringify([nota2, await toastTxt(pg)]));
    await abrirBusca(pg);
    await digitar(pg, 'n:');
    await pg.keyboard.press('Enter');
    await pg.waitForTimeout(200);
    R.ok('"n:" sem texto, Enter: avisa que falta o texto e a busca continua aberta', (await toastTxt(pg)) === 'Escreva o texto da nota depois de “n:”.' && (await pg.evaluate(() => !!document.querySelector('#gsq'))));
    const longo = 'ideia ' + 'muito longa '.repeat(14) + '#estudo';
    await digitar(pg, 'n: ' + longo);
    await pg.keyboard.press('Control+Enter');
    await pg.waitForTimeout(400);
    const nota3 = await pg.evaluate(() => { const n = S.notes[S.notes.length - 1]; return { t: n.title.length, fim: n.title.slice(-1), corpo: noteText(n), tags: noteTags(n) }; });
    R.ok('texto longo: o título é cortado em 120 letras (termina com “…”) e o texto inteiro vai para o corpo da nota', nota3.t <= 120 && nota3.fim === '…' && /muito longa muito longa/.test(nota3.corpo) && nota3.corpo.length > 150 && nota3.tags.join() === 'estudo', JSON.stringify(nota3));

    // ----- q: questões
    await pg.evaluate(montar);
    await abrirBusca(pg);
    await digitar(pg, 'q:');
    R.ok('"q:" sozinho explica como escrever (prova, ano e número)', /Escreva a prova, o ano e o número\. Ex\.: q: uepa 2023 12/.test((await carta(pg)).texto));
    await digitar(pg, 'q: uepa 2023 12');
    const lq = await linhas(pg);
    R.ok('q: uepa 2023 12 acha a questão certa primeiro e, abaixo, as parecidas (mesma prova com outro ano, ou outro número com 12)',
      JSON.stringify(lq.map((x) => x.t)) === JSON.stringify(['UEPA 2023 · Questão 12', 'UEPA 2022 · Questão 12', 'UEPA 2023 · Questão 112']) && lq[0].sel && !lq[1].sel, JSON.stringify(lq.map((x) => [x.t, x.sel])));
    R.ok('cada linha traz o começo do enunciado e o assunto à direita; a primeira marca prova, ano e número', /^Homem de 62 anos com dor torácica/.test(lq[0].s) && lq[0].d === 'Cardiologia' && lq[0].marks.join('|') === 'UEPA|2023|12' && lq[2].marks.join('|') === 'UEPA|2023', JSON.stringify([lq[0], lq[2].marks]));
    R.ok('questão de outra prova (USP) não entra', !lq.some((x) => /USP/.test(x.t)));
    R.ok('o rodapé ensina: Enter abre no banco e Shift+Enter responde direto', /Enter abre a questão no banco · Shift\+Enter responde direto, sem sair daqui/.test(sem(await pg.evaluate(() => document.querySelector('#gsList').textContent))));
    await digitar(pg, 'q: 12');
    const l12 = await linhas(pg);
    R.ok('só o número: as duas questões 12 primeiro (de qualquer ano) e a 112 depois (o número inteiro vale mais do que um pedaço)', l12.length === 3 && l12.slice(0, 2).every((x) => /Questão 12$/.test(x.t)) && /Questão 112$/.test(l12[2].t), JSON.stringify(l12.map((x) => x.t)));
    await digitar(pg, 'q: zzz');
    R.ok('sem resultado: "Nenhuma questão encontrada para “zzz”." e Enter não faz nada', /Nenhuma questão encontrada para “zzz”\./.test(await pg.evaluate(() => document.querySelector('#gsList').textContent)) && (await pg.keyboard.press('Enter'), await pg.waitForTimeout(150), await pg.evaluate(() => !!document.querySelector('#gsq'))));
    await digitar(pg, 'q: uepa 2023 12');
    const idQ12 = await pg.evaluate(() => S.notes.find((n) => n.title === 'Q12 | UEPA 2023').id), idQ12b = await pg.evaluate(() => S.notes.find((n) => n.title === 'Q12 | UEPA 2022').id);
    await pg.keyboard.press('Enter');
    await pg.waitForTimeout(500);
    const ab = await pg.evaluate(() => ({ aba: UI.tab, id: UI.nview && UI.nview.id, modal: !document.querySelector('#modal').hidden }));
    R.ok('Enter abre a questão no banco (Notas), com a busca fechada', ab.aba === 'notas' && ab.id === idQ12 && !ab.modal, JSON.stringify(ab));
    await pg.evaluate(() => { ACT['tab-go']({ dataset: { v: 'painel' } }); });
    await abrirBusca(pg);
    await digitar(pg, 'q: uepa 2023 12');
    await pg.keyboard.press('ArrowDown');
    await pg.keyboard.press('Enter');
    await pg.waitForTimeout(500);
    R.ok('seta para baixo + Enter abre a segunda (UEPA 2022), não a primeira', (await pg.evaluate(() => UI.nview && UI.nview.id)) === idQ12b, await pg.evaluate(() => UI.nview && UI.nview.id));
    await pg.evaluate(() => { ACT['tab-go']({ dataset: { v: 'painel' } }); });
    await abrirBusca(pg);
    await digitar(pg, 'q: uepa 2023 12');
    await pg.keyboard.press('Shift+Enter');
    await pg.waitForTimeout(500);
    const tr = await pg.evaluate(() => ({ titulo: (document.querySelector('#modal h2') || {}).textContent, ids: UI.qt && UI.qt.ids, aba: UI.tab, enun: /dor torácica em aperto/.test(document.querySelector('#modal').textContent), busca: !!document.querySelector('#gsq') }));
    R.ok('Shift+Enter responde direto: abre o treino só com essa questão, por cima da tela atual (continua no Painel)', tr.titulo === 'Treino de questões' && tr.ids && tr.ids.length === 1 && tr.ids[0] === idQ12 && tr.aba === 'painel' && tr.enun && !tr.busca, JSON.stringify(tr));
    await fechar(pg);
    await abrirBusca(pg);
    await digitar(pg, 'q: usp 2021');
    await pg.keyboard.press('Shift+Enter');
    await pg.waitForTimeout(250);
    R.ok('Shift+Enter numa questão sem a certa e a errada preenchidas avisa e deixa a busca aberta', (await toastTxt(pg)) === 'Esta questão não tem a alternativa certa e a errada preenchidas.' && (await pg.evaluate(() => !!document.querySelector('#gsq'))), await toastTxt(pg));
    await digitar(pg, 'q: usp');
    await pg.click('#gsList .gs-i[data-a="gs-questao"]');
    await pg.waitForTimeout(500);
    R.ok('clicar numa linha também abre a questão em Notas', (await pg.evaluate(() => UI.tab)) === 'notas');
    await pg.evaluate(() => { ACT['tab-go']({ dataset: { v: 'painel' } }); });

    // ----- a busca de sempre continua igual
    await abrirBusca(pg);
    await digitar(pg, 'insuficiência');
    const ln = await linhas(pg), gr = await pg.evaluate(() => [...document.querySelectorAll('#gsList .cite-g')].map((e) => e.textContent.trim()));
    R.ok('sem prefixo, a busca em tudo funciona como antes: resultados por grupo, o primeiro marcado, nenhum botão de atalho ativo', ln.length >= 1 && ln[0].sel && gr.indexOf('Notas') >= 0 && (await pg.evaluate(() => document.querySelectorAll('#gsChips .gs-ch.on').length)) === 0, JSON.stringify([ln.slice(0, 2), gr]));
    await digitar(pg, 'alfa');
    const la = await linhas(pg);
    R.ok('busca por "alfa": as duas tarefas, a primeira marcada', la.length === 2 && la[0].sel && la[0].t === 'Alfa teste' && la[1].t === 'Alfa outro', JSON.stringify(la));
    await pg.keyboard.press('ArrowDown');
    await pg.keyboard.press('Enter');
    await pg.waitForTimeout(400);
    const abriu = await pg.evaluate(() => document.querySelector('#modal').textContent);
    R.ok('seta para baixo + Enter abre o resultado marcado (a segunda tarefa), não o primeiro', /Alfa outro/.test(abriu) && !/Alfa teste/.test(abriu), sem(abriu).slice(0, 120));
    await fechar(pg);
    await abrirBusca(pg);
    await digitar(pg, '+t teste');
    await digitar(pg, 'alfa');
    R.ok('depois de um atalho, voltar a uma busca comum mostra os resultados (o índice não fica vazio)', (await linhas(pg)).length === 2 && (await pg.evaluate(() => document.querySelectorAll('#gsChips .gs-ch.on').length)) === 0);
    await digitar(pg, 'trilha');
    const lt = await linhas(pg);
    R.ok('a busca acha a ação "Trilha do dia" (grupo Ações)', lt.length >= 1 && lt[0].t === 'Trilha do dia' && (await pg.evaluate(() => [...document.querySelectorAll('#gsList .cite-g')].map((e) => e.textContent)[0])) === 'Ações', JSON.stringify(lt));
    await pg.keyboard.press('Enter');
    await pg.waitForTimeout(500);
    R.ok('Enter na "Trilha do dia" fecha a busca e abre a gaveta da trilha', (await pg.evaluate(() => !!document.querySelector('#trl') && document.querySelector('#modal').hidden)));
    await pg.keyboard.press('Escape');
    await pg.waitForTimeout(250);

    // ----- leitor de tela e teclado
    await abrirBusca(pg);
    const st0 = await pg.evaluate(() => document.querySelector('#gsSt').textContent);
    await digitar(pg, 'g: 45,90 mercado ontem');
    const st1 = await pg.evaluate(() => ({ t: document.querySelector('#gsSt').textContent, papel: document.querySelector('#gsSt').getAttribute('role') }));
    await digitar(pg, 'alfa');
    const st2 = await pg.evaluate(() => document.querySelector('#gsSt').textContent);
    await digitar(pg, 'qqqqq');
    const st3 = await pg.evaluate(() => document.querySelector('#gsSt').textContent);
    R.ok('uma área "status" invisível resume para o leitor de tela: a prévia (Lançar gasto, Valor: R$ 45,90…) ou a contagem de resultados', st0 === '' && st1.papel === 'status' && /^Lançar gasto\. Valor: R\$ 45,90\. Descrição: Mercado\. Categoria: Alimentação/.test(sem(st1.t)) && st2 === '2 resultados' && st3 === 'Nenhum resultado', JSON.stringify([st0, sem(st1.t).slice(0, 90), st2, st3]));
    await digitar(pg, 'g: 10 mercado');
    await pg.click('#gsList .gs-po[data-k^="card:"]');
    await pg.waitForTimeout(200);
    R.ok('escolher o cartão com o mouse muda a prévia e devolve o foco ao campo', valor(await carta(pg), 'Cartão') === 'Nubank' && (await pg.evaluate(() => document.activeElement.id)) === 'gsq');
    await pg.keyboard.press('Escape');
    await pg.waitForTimeout(250);
    R.ok('Esc fecha a busca', await pg.evaluate(() => document.querySelector('#modal').hidden));
    R.ok('nenhum erro de script durante o uso', erros.length === 0, JSON.stringify(erros));
    await abrirBusca(pg);
    await digitar(pg, 'g: 45,90 mercado ontem');
    await pg.screenshot({ path: path.join(SAIDA, 'pr4', 'ctrlk-gasto.png') });
    await ctx.close();
  }

  // ------------------------------------------------ contraste, claro e escuro
  for (const tema of ['light', 'dark']) {
    const { ctx, pg } = await novaPagina(nav, { viewport: { width: 1440, height: 900 } });
    await abrir(pg, SITE, { tema });
    await pg.evaluate(montar);
    await abrirBusca(pg);
    const vazio = await pg.evaluate(() => {
      const cs = (s, p) => getComputedStyle(document.querySelector(s))[p];
      return { fundo: cs('#sheet', 'backgroundColor'), tecla: cs('#gsChips .gs-k', 'color'), teclaBg: cs('#gsChips .gs-k', 'backgroundColor'), dica: cs('#gsList .gs-dica', 'color'), exemplo: cs('#gsList .gs-at .gs-s', 'color'), rodape: cs('.gs-keys', 'color'), grupo: cs('#gsList .cite-g', 'color') };
    });
    await digitar(pg, 'g: 45,90 mercado ontem');
    const gasto = await pg.evaluate(() => {
      const cs = (s, p) => getComputedStyle(document.querySelector(s))[p];
      return { cartao: cs('#gsList .gs-cap', 'backgroundColor'), nota: cs('#gsList .gs-caprow small', 'color'), dica: cs('#gsList .gs-cap-f span', 'color'), rotulo: cs('#gsList .gs-caprow span', 'color'), ligado: cs('#gsList .gs-po.on', 'color'), ligadoBg: cs('#gsList .gs-po.on', 'backgroundColor'), chip: cs('#gsChips .gs-ch.on', 'color'), chipBg: cs('#gsChips .gs-ch.on', 'backgroundColor') };
    });
    R.ok(tema + ': a letra do atalho (t:) sobre o fundo dela, os exemplos, a dica e o rodapé de teclas têm contraste ≥ 4,5', [[vazio.tecla, vazio.teclaBg], [vazio.dica, vazio.fundo], [vazio.exemplo, vazio.fundo], [vazio.rodape, vazio.fundo], [vazio.grupo, vazio.fundo]].every((p) => contraste(p[0], p[1]) >= 4.5),
      JSON.stringify([[vazio.tecla, vazio.teclaBg], [vazio.dica, vazio.fundo], [vazio.exemplo, vazio.fundo], [vazio.rodape, vazio.fundo], [vazio.grupo, vazio.fundo]].map((p) => +contraste(p[0], p[1]).toFixed(2))));
    R.ok(tema + ': na prévia do gasto, o rótulo, a observação "sugerida…", a dica, o botão de conta marcado e o botão de atalho marcado têm contraste ≥ 4,5', [[gasto.nota, gasto.cartao], [gasto.dica, gasto.cartao], [gasto.rotulo, gasto.cartao], [gasto.ligado, gasto.ligadoBg], [gasto.chip, gasto.chipBg]].every((p) => contraste(p[0], p[1]) >= 4.5),
      JSON.stringify([[gasto.nota, gasto.cartao], [gasto.dica, gasto.cartao], [gasto.rotulo, gasto.cartao], [gasto.ligado, gasto.ligadoBg], [gasto.chip, gasto.chipBg]].map((p) => +contraste(p[0], p[1]).toFixed(2))));
    if (tema === 'dark') await pg.screenshot({ path: path.join(SAIDA, 'pr4', 'ctrlk-escuro.png') });
    await ctx.close();
  }

  // ------------------------------------------------ celular: botões em vez de teclas
  {
    const { ctx, pg } = await novaPagina(nav, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await abrir(pg, SITE);
    await pg.evaluate(montar);
    await pg.evaluate(() => openGSearch());
    await pg.waitForTimeout(400);
    const m0 = await pg.evaluate(() => {
      const r = document.querySelector('#gsList').getBoundingClientRect(), sheet = document.querySelector('#sheet');
      return { teclas: getComputedStyle(document.querySelector('.gs-keys')).display, exemplo: getComputedStyle(document.querySelector('#gsList .gs-at .gs-s')).display, chips: document.querySelectorAll('#gsChips .gs-ch').length, largura: sheet.scrollWidth <= sheet.clientWidth + 1, alturaChip: Math.round(document.querySelector('#gsChips .gs-ch').getBoundingClientRect().height) };
    });
    R.ok('no celular: sem o rodapé de teclas e sem os exemplos na lista (cabe o título), 5 botões de atalho, nada passa da largura da tela', m0.teclas === 'none' && m0.exemplo === 'none' && m0.chips === 5 && m0.largura, JSON.stringify(m0));
    await pg.tap('#gsChips .gs-ch[data-k="g"]');
    await pg.waitForTimeout(200);
    await pg.fill('#gsq', 'g: 45,90 mercado ontem');
    await pg.waitForTimeout(300);
    const m1 = await pg.evaluate(() => { const b = document.querySelector('#gsList .gs-cap-f .btn'), r = b.getBoundingClientRect(), sheet = document.querySelector('#sheet'); return { h: Math.round(r.height), dica: getComputedStyle(document.querySelector('#gsList .gs-cap-f span')).display, pay: [...document.querySelectorAll('#gsList .gs-po')].map((x) => Math.round(x.getBoundingClientRect().height)), largura: sheet.scrollWidth <= sheet.clientWidth + 1 }; });
    R.ok('no celular o cartão de prévia tem o botão "Lançar" (toque) em vez da dica do Enter/Tab, e os botões de conta cabem', m1.h >= 30 && m1.dica === 'none' && m1.pay.length === 3 && m1.largura, JSON.stringify(m1));
    await pg.tap('#gsList .gs-po[data-k^="card:"]');
    await pg.waitForTimeout(200);
    await pg.tap('#gsList .gs-cap-f .btn');
    await pg.waitForTimeout(300);
    const g = await ultimoGasto(pg);
    R.ok('tocar em "Lançar" lança o gasto na conta escolhida pelo toque (cartão Nubank)', g.pay === 'credit' && g.cartao === 'Nubank' && g.amount === 45.9 && (await pg.evaluate(() => document.querySelector('#modal').hidden)), JSON.stringify(g));
    await pg.evaluate(() => openGSearch());
    await pg.waitForTimeout(300);
    await pg.tap('#gsList .gs-at[data-k="n"]');
    await pg.waitForTimeout(250);
    await pg.fill('#gsq', 'n: ligar para o laboratório');
    await pg.waitForTimeout(300);
    await pg.screenshot({ path: path.join(SAIDA, 'pr4', 'ctrlk-celular.png') });
    await pg.tap('#gsList .gs-cap-f .btn');
    await pg.waitForTimeout(500);
    R.ok('tocar numa linha da lista ("Criar nota rápida") escreve o atalho e o botão "Criar e abrir" cria a nota', (await pg.evaluate(() => S.notes[S.notes.length - 1].title)) === 'Ligar para o laboratório' && (await pg.evaluate(() => UI.tab)) === 'notas');
    await ctx.close();
  }

  await nav.close();
  process.exitCode = R.resumo() ? 1 : 0;
})().catch((e) => { console.error('ERRO', e); process.exit(1); });
