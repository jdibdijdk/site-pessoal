// Despachantes de evento (ON) e commit() (itens 24 e 27 do plano de limpeza).
// ON: todo ouvinte de click, keydown, input e change do document entra por um despachante por tipo, que chama um depois do outro, na
// ordem do cadastro, com o document como this e o mesmo evento. Um ouvinte que falha não impede os seguintes (o erro continua aparecendo
// como erro da página). Quem entra durante um evento só roda a partir do próximo; quem sai (ON.off) deixa de rodar na hora.
// commit(): salva e redesenha numa chamada só, na ordem de sempre e na hora. 'closeModal' fecha a janela DEPOIS de salvar: fechar
// chama Cloud.flush(), que só aplica dados da nuvem quando não há alteração sua por enviar; se a ordem se invertesse, a nuvem poderia
// passar por cima do que você acabou de editar.
// A leitura do código (nenhum ouvinte solto, nenhum "save(); renderMain();" escrito à mão) está no padroes-js.
'use strict';
const { SITE, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');
const R = resultados('Despachantes de evento e commit()');

(async () => {
  const nav = await abrirNavegador();
  const { ctx, pg, erros } = await novaPagina(nav);
  // conta os ouvintes de bolha ligados direto no document: depois da troca, só os 4 despachantes
  await pg.addInitScript(() => {
    window.__bolha = { click: 0, keydown: 0, input: 0, change: 0 };
    const add = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (tipo, fn, op) {
      if (this === document && tipo in window.__bolha && !(op === true || (op && op.capture))) window.__bolha[tipo]++;
      return add.call(this, tipo, fn, op);
    };
  });
  await abrir(pg, SITE);

  // ------------------------------------------------ o despachante
  const tamanhos = await pg.evaluate(() => ({ click: ON.listas.click.length, keydown: ON.listas.keydown.length, input: ON.listas.input.length, change: ON.listas.change.length }));
  R.ok('ON tem ouvintes dos quatro tipos (' + JSON.stringify(tamanhos) + ')', Object.values(tamanhos).every((n) => n > 5));
  await pg.evaluate(() => { (ACT['tab-go'])({ dataset: { v: 'vinil' } }); });
  await pg.waitForTimeout(500); // a aba Vinil cadastra o seu ouvinte de teclado só quando abre
  const bolha = await pg.evaluate(() => window.__bolha);
  R.ok('no document ficam só os 4 despachantes (um ouvinte de bolha por tipo), mesmo depois de abrir a aba Vinil', JSON.stringify(bolha) === '{"click":1,"keydown":1,"input":1,"change":1}', JSON.stringify(bolha));
  const depois = await pg.evaluate(() => ON.listas.keydown.length);
  R.ok('o ouvinte de teclado do Vinil entrou na fila do ON (+1 depois de abrir a aba)', depois === tamanhos.keydown + 1, tamanhos.keydown + ' -> ' + depois);
  await pg.evaluate(() => { (ACT['tab-go'])({ dataset: { v: 'painel' } }); });
  await pg.waitForTimeout(300);

  // ordem, this, evento e isolamento de erro: três ouvintes novos, o do meio falha
  const antesErros = erros.length;
  const r1 = await pg.evaluate(() => {
    const ordem = [];
    window.__t = { ordem, isDoc: null, tipo: null };
    const a = ON.click(function (e) { ordem.push('a'); window.__t.isDoc = this === document; window.__t.tipo = e.type; });
    const b = ON.click(() => { ordem.push('b'); throw new Error('falha de teste do ON'); });
    const c = ON.click(() => { ordem.push('c'); });
    document.body.click();
    [a, b, c].forEach((fn) => ON.off('click', fn)); // só valem para este teste
    return ordem.slice();
  });
  R.ok('os ouvintes novos rodam na ordem do cadastro (a, b, c) e o que falha não impede o seguinte', JSON.stringify(r1) === '["a","b","c"]', JSON.stringify(r1));
  R.ok('cada ouvinte recebe o evento e o document como this', await pg.evaluate(() => window.__t.isDoc === true && window.__t.tipo === 'click'));
  const novos = erros.slice(antesErros);
  R.ok('o erro do ouvinte que falha continua aparecendo como erro da página (um só)', novos.length === 1 && /falha de teste do ON/.test(novos[0]), novos.join(' | '));
  erros.splice(antesErros); // era de propósito

  // entrar e sair durante um evento
  const r2 = await pg.evaluate(() => {
    const reg = [];
    let tardio = null;
    const sai = () => reg.push('sai');
    const um = ON.keydown(() => { reg.push('um'); ON.off('keydown', sai); if (!tardio) { tardio = () => reg.push('tardio'); ON.keydown(tardio); } });
    ON.keydown(sai);
    const f = () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'F13', bubbles: true })); // como uma tecla de verdade: o alvo é o body, não o document
    f(); const primeira = reg.splice(0);
    f(); const segunda = reg.splice(0);
    ON.off('keydown', tardio);
    f(); const terceira = reg.splice(0);
    ON.off('keydown', um);
    return { primeira, segunda, terceira };
  });
  R.ok('quem sai durante o evento (ON.off) não roda mais, nem naquele mesmo evento', r2.primeira.join() === 'um' && !r2.segunda.includes('sai'), JSON.stringify(r2));
  R.ok('quem entra durante o evento só roda a partir do próximo', !r2.primeira.includes('tardio') && r2.segunda.join() === 'um,tardio', JSON.stringify(r2));
  R.ok('depois de ON.off o ouvinte não roda mais', r2.terceira.join() === 'um', JSON.stringify(r2));

  // eventos de verdade (mouse e teclado do navegador) passam pelos despachantes
  await pg.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<input id="__campoTeste" style="position:fixed;top:0;left:0;z-index:99999">');
    window.__vistos = { keydown: [], input: 0, change: 0, click: 0 };
    ON.keydown((e) => window.__vistos.keydown.push(e.key));
    ON.input((e) => { if (e.target.id === '__campoTeste') window.__vistos.input++; });
    ON.change((e) => { if (e.target.id === '__campoTeste') window.__vistos.change++; });
    ON.click((e) => { if (e.target.id === '__campoTeste') window.__vistos.click++; });
  });
  await pg.click('#__campoTeste');
  await pg.keyboard.type('ab');
  await pg.keyboard.press('Tab'); // sair do campo dispara o change
  const vistos = await pg.evaluate(() => window.__vistos);
  R.ok('o mouse e o teclado de verdade chegam aos ouvintes de click, keydown, input e change', vistos.click === 1 && vistos.keydown.join('') === 'abTab' && vistos.input === 2 && vistos.change === 1, JSON.stringify(vistos));
  await pg.evaluate(() => document.getElementById('__campoTeste').remove());

  // o despachante de cliques do app (ACT) continua respondendo aos botões
  await pg.click('[data-a="tab-go"][data-v="tarefas"]');
  await pg.waitForTimeout(300);
  R.ok('um clique de verdade num botão (data-a) ainda chama a ação do ACT', (await pg.evaluate(() => UI.tab)) === 'tarefas');

  // ------------------------------------------------ commit()
  const formas = await pg.evaluate(() => {
    const real = { save, closeModal, renderMain, rerender, renderTabs };
    const reg = [];
    window.save = () => reg.push('save');
    window.closeModal = () => reg.push('closeModal');
    window.renderMain = () => reg.push('renderMain');
    window.rerender = () => reg.push('rerender');
    const out = {};
    try {
      commit(); out.sem = reg.splice(0);
      commit('rerender'); out.rerender = reg.splice(0);
      commit('closeModal'); out.fecha = reg.splice(0);
      commit('closeModal rerender'); out.fechaRerender = reg.splice(0);
    } finally { Object.assign(window, real); }
    return out;
  });
  R.ok('commit() salva e redesenha o miolo: save, renderMain', formas.sem.join() === 'save,renderMain', formas.sem.join());
  R.ok("commit('rerender') salva e usa o rerender: save, rerender", formas.rerender.join() === 'save,rerender', formas.rerender.join());
  R.ok("commit('closeModal') salva, fecha a janela e redesenha o miolo: save, closeModal, renderMain", formas.fecha.join() === 'save,closeModal,renderMain', formas.fecha.join());
  R.ok("commit('closeModal rerender') salva, fecha a janela e usa o rerender: save, closeModal, rerender", formas.fechaRerender.join() === 'save,closeModal,rerender', formas.fechaRerender.join());

  const ordemNuvem = await pg.evaluate(() => {
    const reg = [], fl = Cloud.flush, sv = window.save;
    Cloud.flush = function () { reg.push('Cloud.flush'); return fl.apply(this, arguments); };
    window.save = function () { reg.push('save'); return sv.apply(this, arguments); };
    try { openModal('<div id="__janelaTeste">x</div>'); commit('closeModal'); } finally { Cloud.flush = fl; window.save = sv; }
    return { reg, fechada: document.getElementById('modal').hidden };
  });
  R.ok('commit(\'closeModal\') salva antes de fechar: o Cloud.flush() do fechamento vem depois do save', ordemNuvem.reg.join() === 'save,Cloud.flush', ordemNuvem.reg.join());
  R.ok('commit(\'closeModal\') fecha mesmo a janela aberta', ordemNuvem.fechada === true);

  const naHora = await pg.evaluate(() => {
    ACT['tab-go']({ dataset: { v: 'tarefas' } });
    const t = (S.tasks || []).find((x) => x.title && document.getElementById('main').textContent.includes(x.title));
    if (!t) return { achou: false };
    const antes = t.title;
    t.title = 'Título trocado no teste do commit';
    commit();
    const mudou = document.getElementById('main').textContent.includes('Título trocado no teste do commit'); // na mesma linha de código: nada adiado
    t.title = antes; commit();
    return { achou: true, mudou, voltou: document.getElementById('main').textContent.includes(antes) };
  });
  R.ok('commit() redesenha na hora: a linha seguinte já enxerga a tela nova', naHora.achou && naHora.mudou && naHora.voltou, JSON.stringify(naHora));

  R.ok('nenhum erro de página nos despachantes', erros.length === 0, erros.join(' | '));
  await ctx.close();
  await nav.close();
  R.resumo();
})().catch((e) => { console.error('FALHA os despachantes pararam com erro:', e); process.exit(1); });
