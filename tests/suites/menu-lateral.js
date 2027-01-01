// Menu lateral enxuto: 7 módulos fixos (Painel, Semana, Tarefas, Revisões, Notas, Questões, Vinil), "Mais módulos" com o resto
// (painel ao lado do menu, alfinete para fixar) e Ajustes sempre no rodapé. Ajustes › Menu escolhe o que fica fixo.
// O relógio da página fica em 23/12/2026. Os números de "a fazer" nos módulos são trocados aqui para as contas serem sempre as mesmas.
'use strict';
const { SITE, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');
const R = resultados('Menu lateral enxuto');

const lum = (c) => {
  const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

const PADRAO = ['painel', 'semana', 'tarefas', 'revisoes', 'notas', 'questoes', 'vinil'];
const ORDEM = PADRAO.concat(['assuntos', 'artigos', 'docs', 'metas', 'habitos', 'habilidades', 'datas', 'fin', 'cul', 'lazer', 'desejos', 'links']);

const fixos = (pg) => pg.evaluate(() => [...document.querySelectorAll('#sbnav .sbi[data-v]:not(.tmp)')].map((b) => b.dataset.v));
const rotulos = (pg) => pg.evaluate(() => [...document.querySelectorAll('#sbnav .sbi[data-v]')].map((b) => b.querySelector('.lbl').textContent));
const painel = (pg) => pg.evaluate(() => {
  const r = document.querySelector('#sbm');
  if (!r) return null;
  const t = (e) => e.textContent.replace(/\s+/g, ' ').trim();
  return {
    titulo: t(r.querySelector('.sbm-h b')), total: t(r.querySelector('.sbm-h span')),
    grupos: [...r.querySelectorAll('.sbm-t')].map((h) => [t(h), [...h.nextElementSibling.querySelectorAll('.sbm-go')].map((b) => b.dataset.v)]),
    itens: [...r.querySelectorAll('.sbm-go')].map((b) => [b.dataset.v, t(b.querySelector('.sbm-n')), (b.querySelector('.count') || {}).textContent || '']),
    pins: r.querySelectorAll('.sbm-pin').length
  };
});
const botaoMais = (pg) => pg.evaluate(() => { const b = document.querySelector('.sbmais'); return b ? { aberto: b.getAttribute('aria-expanded'), n: (b.querySelector('.count') || {}).textContent || '', quente: b.classList.contains('hot'), popup: b.getAttribute('aria-haspopup'), ctrl: b.getAttribute('aria-controls') } : null; });
const foco = (pg) => pg.evaluate(() => { const a = document.activeElement; return a ? (a.className || a.tagName) + '|' + (a.dataset.v || a.dataset.a || '') : ''; });
const recarregar = async (pg) => { await pg.reload({ waitUntil: 'load' }); await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {}); await pg.waitForTimeout(500); };

(async () => {
  const nav = await abrirNavegador();

  // ------------------------------------------------ computador, tema claro
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 1280, height: 800 } });
    await abrir(pg, SITE);
    await pg.evaluate(() => { ACT['tab-go']({ dataset: { v: 'tarefas' } }); });
    await pg.waitForTimeout(300);

    // ----- o menu fechado
    const r0 = await rotulos(pg);
    const f0 = await fixos(pg);
    R.ok('o menu mostra os 7 módulos de uso diário, nesta ordem: Painel, Semana, Tarefas, Revisões, Notas, Questões, Vinil', JSON.stringify(f0) === JSON.stringify(PADRAO) && r0.join('|') === 'Painel|Semana|Tarefas|Revisões|Notas|Questões|Vinil', JSON.stringify([f0, r0]));
    const m0 = await botaoMais(pg);
    R.ok('depois vem "Mais módulos" com o número de módulos guardados nele (12), e o botão avisa que abre um painel (aria-haspopup, aria-expanded, aria-controls)', m0 && m0.n === '12' && m0.aberto === 'false' && m0.popup === 'true' && m0.ctrl === 'sbm', JSON.stringify(m0));
    const rod = await pg.evaluate(() => { const b = document.querySelector('#sbfoot .sbi'); const sb = document.querySelector('#sb').getBoundingClientRect(), r = b.getBoundingClientRect(); return { v: b.dataset.v, t: b.textContent.trim(), perto: Math.abs(sb.bottom - r.bottom) < 40, linha: getComputedStyle(document.querySelector('#sbfoot')).borderTopWidth }; });
    R.ok('Ajustes fica sempre no rodapé do menu, separado por uma linha', rod.v === 'ajustes' && rod.t === 'Ajustes' && rod.perto && rod.linha === '1px', JSON.stringify(rod));
    const tot = await pg.evaluate(() => ({ botoes: document.querySelectorAll('#sb .sbi').length, titulos: document.querySelectorAll('.sbh, .sbg').length }));
    R.ok('são 9 botões no menu (eram 20) e os títulos de grupo (Execução, Estudo…) saíram', tot.botoes === 9 && tot.titulos === 0, JSON.stringify(tot));
    await pg.setViewportSize({ width: 1280, height: 520 });
    await pg.waitForTimeout(200);
    const cab = await pg.evaluate(() => { const n = document.querySelector('#sbnav'); return { rola: n.scrollHeight > n.clientHeight + 1, ultimo: (() => { const b = document.querySelector('#sbfoot .sbi').getBoundingClientRect(); return b.bottom <= window.innerHeight; })() }; });
    R.ok('mesmo numa tela baixa (520 px) cabe tudo sem rolar o menu, e Ajustes continua à vista', !cab.rola && cab.ultimo, JSON.stringify(cab));
    await pg.setViewportSize({ width: 1280, height: 800 });
    await pg.waitForTimeout(200);

    // ----- abrir "Mais módulos"
    await pg.click('.sbmais');
    await pg.waitForTimeout(250);
    const p1 = await painel(pg);
    R.ok('"Mais módulos" abre um painel com o título e a conta: 12 módulos', p1 && p1.titulo === 'Mais módulos' && p1.total === '12 módulos', JSON.stringify(p1 && [p1.titulo, p1.total]));
    R.ok('o painel agrupa por Estudo, Estratégia, Gestão e Sistema, com cada módulo no lugar',
      JSON.stringify(p1.grupos) === JSON.stringify([['Estudo', ['assuntos', 'artigos', 'docs']], ['Estratégia', ['metas', 'habitos', 'habilidades', 'datas']], ['Gestão', ['fin', 'cul', 'lazer', 'desejos']], ['Sistema', ['links']]]), JSON.stringify(p1.grupos));
    R.ok('os nomes são os mesmos das telas (Assuntos, Artigos, Documentos, Objetivos, Hábitos, Habilidades, Datas, Finanças, Culinária, Lazer, Desejos, Links) e cada um tem o seu alfinete',
      p1.itens.map((x) => x[1]).join('|') === 'Assuntos|Artigos|Documentos|Objetivos|Hábitos|Habilidades|Datas|Finanças|Culinária|Lazer|Desejos|Links' && p1.pins === 12, JSON.stringify(p1.itens.map((x) => x[1])));
    const pos = await pg.evaluate(() => {
      const r = document.querySelector('#sbm').getBoundingClientRect(), s = document.querySelector('#sb').getBoundingClientRect();
      return { esq: Math.round(r.left - s.right), topo: Math.round(r.top), base: Math.round(window.innerHeight - r.bottom), z: getComputedStyle(document.querySelector('#sbm')).zIndex, folga: r.right <= window.innerWidth, aberto: document.querySelector('.sbmais').getAttribute('aria-expanded'), fundo: getComputedStyle(document.querySelector('.sbmais')).backgroundColor };
    });
    R.ok('o painel abre colado ao lado do menu (8 px de folga), inteiro dentro da tela, por cima do resto; o botão fica marcado como aberto', pos.esq === 8 && pos.topo >= 12 && pos.base >= 12 && Number(pos.z) >= 90 && pos.folga && pos.aberto === 'true' && pos.fundo !== 'rgba(0, 0, 0, 0)', JSON.stringify(pos));
    R.ok('o cursor vai para o primeiro módulo do painel', (await foco(pg)) === 'sbm-go|assuntos', await foco(pg));

    // ----- escolher um módulo
    await pg.click('#sbm .sbm-go[data-v="fin"]');
    await pg.waitForTimeout(500);
    const em = await pg.evaluate(() => ({ aba: UI.tab, painel: !!document.querySelector('#sbm'), temp: [...document.querySelectorAll('#sbnav .sbi.tmp')].map((b) => [b.dataset.v, b.classList.contains('on'), b.textContent.trim()]), ordem: [...document.querySelectorAll('#sbnav .sbi')].map((b) => b.dataset.v || 'mais'), n: (document.querySelector('.sbmais .count') || {}).textContent, aberto: document.querySelector('.sbmais').getAttribute('aria-expanded') }));
    R.ok('escolher Finanças abre a tela, fecha o painel e mostra Finanças marcada no menu (entre Vinil e "Mais módulos"), sem mudar a conta de 12', em.aba === 'fin' && !em.painel && JSON.stringify(em.temp) === JSON.stringify([['fin', true, 'Finanças']]) && em.ordem.join() === PADRAO.concat(['fin', 'mais']).join() && em.n === '12' && em.aberto === 'false', JSON.stringify(em));
    await pg.click('#sbnav .sbi[data-v="painel"]');
    await pg.waitForTimeout(400);
    R.ok('ao sair dela, o item provisório some (o menu volta aos 7 fixos)', JSON.stringify(await fixos(pg)) === JSON.stringify(PADRAO) && (await pg.evaluate(() => document.querySelectorAll('#sbnav .sbi.tmp').length)) === 0);

    // ----- fechar o painel
    await pg.click('.sbmais');
    await pg.waitForTimeout(200);
    await pg.keyboard.press('Escape');
    await pg.waitForTimeout(200);
    R.ok('Esc fecha o painel e o cursor volta ao botão "Mais módulos"', !(await painel(pg)) && (await foco(pg)) === 'sbi sbmais|menu-mais' && (await botaoMais(pg)).aberto === 'false', await foco(pg));
    await pg.click('.sbmais');
    await pg.waitForTimeout(200);
    await pg.click('.sb-brand');
    await pg.waitForTimeout(200);
    R.ok('clicar fora do painel fecha', !(await painel(pg)));
    await pg.click('.sbmais');
    await pg.waitForTimeout(200);
    await pg.click('.sbmais');
    await pg.waitForTimeout(200);
    R.ok('clicar de novo no botão também fecha (abre e fecha, sem ficar preso)', !(await painel(pg)) && (await botaoMais(pg)).aberto === 'false');
    await pg.click('.sbmais');
    await pg.waitForTimeout(200);
    await pg.keyboard.press('Shift+Tab');
    await pg.waitForTimeout(200);
    R.ok('Shift+Tab no primeiro item fecha o painel e volta ao botão', !(await painel(pg)) && (await foco(pg)) === 'sbi sbmais|menu-mais', await foco(pg));
    await pg.click('.sbmais');
    await pg.waitForTimeout(200);
    await pg.evaluate(() => { const b = [...document.querySelectorAll('#sbm button')]; b[b.length - 1].focus(); });
    await pg.keyboard.press('Tab');
    await pg.waitForTimeout(200);
    R.ok('Tab no último item (o atalho para Ajustes) fecha o painel e volta ao botão', !(await painel(pg)) && (await foco(pg)) === 'sbi sbmais|menu-mais', await foco(pg));
    await pg.click('.sbmais');
    await pg.waitForTimeout(200);
    await pg.keyboard.press('Control+k');
    await pg.waitForSelector('#gsq');
    await pg.waitForTimeout(200);
    R.ok('abrir a busca (Ctrl K) com o painel aberto fecha o painel', !(await painel(pg)));
    await pg.fill('#gsq', 'finanças');
    await pg.waitForTimeout(300);
    const ck = await pg.evaluate(() => [...document.querySelectorAll('#gsList .gs-i')].map((b) => b.textContent.replace(/\s+/g, ' ').trim()));
    R.ok('o que saiu do menu continua no Ctrl K (Seções): Finanças aparece na busca', ck.some((t) => /^Finanças/.test(t)), JSON.stringify(ck));
    await pg.keyboard.press('Escape');
    await pg.waitForTimeout(250);

    // ----- fixar pelo alfinete
    await pg.click('.sbmais');
    await pg.waitForTimeout(200);
    await pg.hover('#sbm .sbm-i:has(.sbm-go[data-v="fin"])');
    const alf = await pg.evaluate(() => { const b = document.querySelector('#sbm .sbm-pin[data-v="fin"]'); return { op: getComputedStyle(b).opacity, nome: b.getAttribute('aria-label'), titulo: b.title }; });
    R.ok('o alfinete aparece ao passar o mouse, com nome que diz o que faz', alf.op === '1' && alf.nome === 'Fixar Finanças no menu' && alf.titulo === 'Fixar no menu', JSON.stringify(alf));
    await pg.click('#sbm .sbm-pin[data-v="fin"]');
    await pg.waitForTimeout(300);
    const p2 = await painel(pg), f2 = await fixos(pg), m2 = await botaoMais(pg), sv2 = await pg.evaluate(() => S.prefs.sbPins);
    R.ok('fixar Finanças: vai para o menu (depois de Vinil), o painel continua aberto sem ela (11 módulos) e a conta do botão cai para 11',
      JSON.stringify(f2) === JSON.stringify(PADRAO.concat(['fin'])) && p2 && p2.total === '11 módulos' && !p2.itens.some((x) => x[0] === 'fin') && m2.n === '11' && JSON.stringify(sv2) === JSON.stringify(PADRAO.concat(['fin'])), JSON.stringify([f2, p2 && p2.total, m2.n, sv2]));
    R.ok('o cursor fica num alfinete do painel (dá para fixar vários em seguida)', /^sbm-pin\|/.test(await foco(pg)), await foco(pg));
    await pg.click('#sbm .sbm-pin[data-v="assuntos"]');
    await pg.waitForTimeout(300);
    R.ok('fixar Assuntos depois: o menu segue a ordem dos módulos, não a do clique (Assuntos antes de Finanças)', JSON.stringify(await fixos(pg)) === JSON.stringify(PADRAO.concat(['assuntos', 'fin'])), JSON.stringify(await fixos(pg)));
    await pg.keyboard.press('Escape');
    await pg.waitForTimeout(200);
    await recarregar(pg);
    R.ok('a escolha fica guardada: depois de recarregar o site, o menu continua com Assuntos e Finanças fixos', JSON.stringify(await fixos(pg)) === JSON.stringify(PADRAO.concat(['assuntos', 'fin'])) && (await botaoMais(pg)).n === '10', JSON.stringify([await fixos(pg), await botaoMais(pg)]));

    // ----- Ajustes > Menu
    await pg.click('#sbfoot .sbi');
    await pg.waitForTimeout(400);
    await pg.click('[data-a="aj-tab"][data-v="menu"]');
    await pg.waitForTimeout(300);
    const aj = await pg.evaluate(() => ({ ativa: (document.querySelector('.seg button.on') || {}).textContent, linhas: [...document.querySelectorAll('#main .sbl-r')].map((l) => [l.textContent.trim(), l.querySelector('input').checked, l.querySelector('input').dataset.v]), botoes: [...document.querySelectorAll('#sbfoot .sbi.on')].length }));
    R.ok('Ajustes tem a aba "Menu" com os 19 módulos, na ordem do menu, e marca os que estão fixos (9: os 7 mais Assuntos e Finanças)', aj.ativa === 'Menu' && aj.linhas.length === 19 && aj.linhas.map((l) => l[2]).join() === ORDEM.join() && aj.linhas.filter((l) => l[1]).length === 9 && aj.linhas.find((l) => l[2] === 'fin')[1] === true, JSON.stringify(aj.linhas.map((l) => l.join(':'))));
    R.ok('o botão Ajustes do rodapé fica marcado enquanto se está em Ajustes', aj.botoes === 1);
    await pg.click('#main .sbl-r:has(input[data-v="vinil"])');
    await pg.waitForTimeout(300);
    const a2 = await pg.evaluate(() => ({ fixos: [...document.querySelectorAll('#sbnav .sbi[data-v]')].map((b) => b.dataset.v), n: (document.querySelector('.sbmais .count') || {}).textContent, marcado: document.querySelector('#main input[data-v="vinil"]').checked, aba: UI.tab, foco: document.activeElement.dataset.v }));
    R.ok('desmarcar Vinil tira do menu na hora (a tela não recarrega, o cursor fica na caixa) e a conta de "Mais módulos" sobe', a2.fixos.indexOf('vinil') < 0 && a2.fixos.join() === PADRAO.filter((x) => x !== 'vinil').concat(['assuntos', 'fin']).join() && a2.n === '11' && !a2.marcado && a2.aba === 'ajustes' && a2.foco === 'vinil', JSON.stringify(a2));
    await pg.click('#main input[data-v="vinil"]');
    await pg.waitForTimeout(300);
    R.ok('marcar de novo traz o Vinil de volta, no lugar de sempre (depois de Questões)', JSON.stringify(await fixos(pg)) === JSON.stringify(PADRAO.concat(['assuntos', 'fin'])));
    await pg.click('[data-a="menu-restaurar"]');
    await pg.waitForTimeout(400);
    const rs = await pg.evaluate(() => ({ pins: S.prefs.sbPins, marcados: [...document.querySelectorAll('#main .sbl-r input:checked')].length }));
    R.ok('"Restaurar o padrão" volta aos 7 fixos (no menu e na lista de Ajustes) e apaga a escolha guardada', JSON.stringify(await fixos(pg)) === JSON.stringify(PADRAO) && rs.pins === undefined && rs.marcados === 7, JSON.stringify([await fixos(pg), rs]));

    // ----- tudo fixo, nada fixo
    await pg.evaluate(() => { S.prefs.sbPins = SB_ORDEM.slice(); save(); renderTabs(); });
    const t1 = await pg.evaluate(() => ({ botoes: document.querySelectorAll('#sbnav .sbi[data-v]').length, mais: !!document.querySelector('.sbmais') }));
    R.ok('com tudo fixo, o botão "Mais módulos" some (19 módulos no menu)', t1.botoes === 19 && !t1.mais, JSON.stringify(t1));
    await pg.evaluate(() => { S.prefs.sbPins = []; save(); renderTabs(); ACT['tab-go']({ dataset: { v: 'painel' } }); });
    await pg.waitForTimeout(300);
    const t0 = await pg.evaluate(() => ({ fixos: [...document.querySelectorAll('#sbnav .sbi[data-v]')].map((b) => b.dataset.v), n: (document.querySelector('.sbmais .count') || {}).textContent }));
    R.ok('sem nenhum fixo, o menu tem só o item do módulo aberto, "Mais módulos" (19) e Ajustes — ninguém fica trancado fora de um módulo', t0.fixos.join() === 'painel' && t0.n === '19', JSON.stringify(t0));
    await pg.click('.sbmais');
    await pg.waitForTimeout(250);
    const pt = await painel(pg);
    R.ok('e o painel passa a listar todos, com o grupo Execução na frente (Painel, Semana, Tarefas, Vinil)', pt && pt.total === '19 módulos' && JSON.stringify(pt.grupos[0]) === JSON.stringify(['Execução', ['painel', 'semana', 'tarefas', 'vinil']]), JSON.stringify(pt && [pt.total, pt.grupos[0]]));
    await pg.keyboard.press('Escape');
    await pg.waitForTimeout(150);
    await pg.evaluate(() => { S.prefs.sbPins = SB_ORDEM.filter((x) => x !== 'links'); save(); renderTabs(); });
    await pg.click('.sbmais');
    await pg.waitForTimeout(200);
    R.ok('com um só módulo guardado, o painel diz "1 módulo" (no singular)', (await painel(pg)).total === '1 módulo', (await painel(pg)).total);
    await pg.click('#sbm .sbm-pin[data-v="links"]');
    await pg.waitForTimeout(300);
    R.ok('fixar o último que faltava fecha o painel (não sobra nada para mostrar) e tira o botão', !(await painel(pg)) && !(await botaoMais(pg)));
    await pg.evaluate(() => { delete S.prefs.sbPins; save(); renderTabs(); });

    // ----- "Escolher o que fica fixo" leva a Ajustes
    await pg.click('.sbmais');
    await pg.waitForTimeout(200);
    await pg.click('#sbm .sbm-cfg');
    await pg.waitForTimeout(400);
    R.ok('"Escolher o que fica fixo" (no painel) abre Ajustes na aba Menu e fecha o painel', (await pg.evaluate(() => UI.tab + '|' + UI.ajTab)) === 'ajustes|menu' && !(await painel(pg)));

    // ----- números de "a fazer": Revisões e Notas
    await pg.evaluate(() => { window.sbContagens = () => ({ notas: 3, revisoes: 2 }); ACT['tab-go']({ dataset: { v: 'painel' } }); });
    await pg.waitForTimeout(300);
    const c1 = await pg.evaluate(() => ({ rv: (document.querySelector('#sbnav .sbi[data-v="revisoes"] .count') || {}).textContent, nt: (document.querySelector('#sbnav .sbi[data-v="notas"] .count') || {}).textContent, quente: document.querySelector('.sbmais').classList.contains('hot') }));
    R.ok('com os módulos fixos, os números (2 revisões, 3 cards) aparecem neles e o botão "Mais módulos" fica sem ponto', c1.rv === '2' && c1.nt === '3' && !c1.quente, JSON.stringify(c1));
    await pg.evaluate(() => { S.prefs.sbPins = SB_FIXOS.filter((x) => x !== 'revisoes' && x !== 'notas'); save(); renderTabs(); });
    await pg.click('.sbmais');
    await pg.waitForTimeout(250);
    const c2 = await pg.evaluate(() => ({ quente: document.querySelector('.sbmais').classList.contains('hot'), ponto: getComputedStyle(document.querySelector('.sbmais'), '::after').content, painel: [...document.querySelectorAll('#sbm .sbm-go')].filter((b) => b.querySelector('.count')).map((b) => b.dataset.v + ':' + b.querySelector('.count').textContent) }));
    R.ok('se Revisões e Notas saem do menu, o botão ganha um ponto (tem coisa a fazer lá dentro) e os números aparecem ao lado dos módulos no painel', c2.quente && c2.ponto !== 'none' && c2.painel.join() === 'revisoes:2,notas:3', JSON.stringify(c2));
    await pg.keyboard.press('Escape');
    await pg.evaluate(() => { delete S.prefs.sbPins; save(); renderTabs(); });

    // ----- barra recolhida
    await pg.evaluate(() => { S.prefs.sbCollapsed = true; save(); renderTabs(); });
    await pg.waitForTimeout(400);
    const rc = await pg.evaluate(() => { const sb = document.querySelector('#sb').getBoundingClientRect(), n = document.querySelector('#sbnav'); return { larg: Math.round(sb.width), rola: n.scrollHeight > n.clientHeight + 1, rot: getComputedStyle(document.querySelector('.sbmais .lbl')).display, conta: getComputedStyle(document.querySelector('.sbmais .count')).display, titulo: document.querySelector('.sbmais').title }; });
    R.ok('na barra recolhida (72 px) só ficam os ícones, cabem todos sem rolar, e "Mais módulos" continua com o nome ao passar o mouse', rc.larg === 72 && !rc.rola && rc.rot === 'none' && rc.conta === 'none' && rc.titulo === 'Mais módulos', JSON.stringify(rc));
    await pg.click('.sbmais');
    await pg.waitForTimeout(250);
    const rp = await pg.evaluate(() => { const r = document.querySelector('#sbm').getBoundingClientRect(), s = document.querySelector('#sb').getBoundingClientRect(); return { esq: Math.round(r.left - s.right), grupos: document.querySelectorAll('#sbm .sbm-t').length, titulos: getComputedStyle(document.querySelector('#sbm .sbm-t')).display }; });
    R.ok('o painel abre do mesmo jeito ao lado da barra recolhida, com os títulos de grupo visíveis', rp.esq === 8 && rp.grupos === 4 && rp.titulos !== 'none', JSON.stringify(rp));
    await pg.setViewportSize({ width: 1100, height: 800 });
    await pg.waitForTimeout(300);
    R.ok('mudar o tamanho da janela fecha o painel (ele não fica solto no lugar errado)', !(await painel(pg)));
    await pg.evaluate(() => { S.prefs.sbCollapsed = false; save(); renderTabs(); });
    await pg.setViewportSize({ width: 1280, height: 800 });
    R.ok('nenhum erro de script durante o uso', erros.length === 0, JSON.stringify(erros));
    await ctx.close();
  }

  // ------------------------------------------------ contraste, claro e escuro
  for (const tema of ['light', 'dark']) {
    const { ctx, pg } = await novaPagina(nav, { viewport: { width: 1280, height: 800 } });
    await abrir(pg, SITE, { tema });
    await pg.evaluate(() => { window.sbContagens = () => ({ notas: 0, revisoes: 2 }); S.prefs.sbPins = SB_FIXOS.filter((x) => x !== 'revisoes'); save(); ACT['tab-go']({ dataset: { v: 'fin' } }); });
    await pg.waitForTimeout(300);
    await pg.click('.sbmais');
    await pg.waitForTimeout(250);
    const c = await pg.evaluate(() => {
      const cs = (s, p, ps) => getComputedStyle(document.querySelector(s), ps)[p];
      return {
        fundo: cs('#sbm', 'backgroundColor'), item: cs('#sbm .sbm-go[data-v="assuntos"]', 'color'), grupo: cs('#sbm .sbm-t', 'color'), total: cs('#sbm .sbm-h span', 'color'), cfg: cs('#sbm .sbm-cfg', 'color'),
        conta: cs('#sbm .sbm-go[data-v="revisoes"] .count', 'color'), contaFundo: cs('#sbm .sbm-go[data-v="revisoes"] .count', 'backgroundColor'), pin: cs('#sbm .sbm-pin', 'color'),
        menu: cs('#sbnav .sbi[data-v="painel"]', 'color'), atual: cs('#sbnav .sbi.tmp.on', 'color'), lateral: cs('#sb', 'backgroundColor'), mais: cs('.sbmais', 'color'), maisConta: cs('.sbmais .count', 'color'), maisContaFundo: cs('.sbmais .count', 'backgroundColor')
      };
    });
    const fundoLateral = c.lateral === 'rgba(0, 0, 0, 0)' ? await pg.evaluate(() => getComputedStyle(document.body).backgroundColor) : c.lateral;
    const pares = [['item', c.item, c.fundo], ['título de grupo', c.grupo, c.fundo], ['"12 módulos"', c.total, c.fundo], ['"Escolher o que fica fixo"', c.cfg, c.fundo], ['número ao lado do módulo', c.conta, c.contaFundo]];
    const res = pares.map((p) => [p[0], +contraste(p[1], p[2]).toFixed(2)]);
    R.ok(tema + ': no painel "Mais módulos", o nome dos módulos, os títulos de grupo, a contagem e o atalho para Ajustes têm contraste ≥ 4,5', res.every((r) => r[1] >= 4.5), JSON.stringify(res));
    R.ok(tema + ': o alfinete (ícone) tem contraste ≥ 3 sobre o painel', contraste(c.pin, c.fundo) >= 3, (+contraste(c.pin, c.fundo)).toFixed(2));
    await pg.keyboard.press('Escape');
    await pg.waitForTimeout(200);
    const fb = fundoLateral === 'rgba(0, 0, 0, 0)' ? c.fundo : fundoLateral;
    const res2 = [['módulo no menu', contraste(c.menu, fb)], ['módulo aberto', contraste(c.atual, fb)], ['Mais módulos', contraste(c.mais, fb)]].map((r) => [r[0], +r[1].toFixed(2)]);
    R.ok(tema + ': no menu, o texto dos módulos, do módulo aberto e de "Mais módulos" tem contraste ≥ 4,5', res2.every((r) => r[1] >= 4.5), JSON.stringify(res2));
    await ctx.close();
  }

  // ------------------------------------------------ celular: gaveta do menu e folha embaixo
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await abrir(pg, SITE);
    await pg.tap('.sb-menu');
    await pg.waitForTimeout(450);
    const g = await pg.evaluate(() => { const sb = document.querySelector('#sb').getBoundingClientRect(); return { x: Math.round(sb.left), larg: Math.round(sb.width), rot: [...document.querySelectorAll('#sbnav .sbi[data-v] .lbl')].map((e) => e.textContent).join('|'), visiveis: [...document.querySelectorAll('#sb .sbi')].every((b) => b.getBoundingClientRect().bottom <= window.innerHeight), rol: (() => { const n = document.querySelector('#sbnav'); return n.scrollHeight > n.clientHeight + 1; })() }; });
    R.ok('no celular, a gaveta do menu mostra os 7 módulos, "Mais módulos" e Ajustes de uma vez, sem rolar', g.x === 0 && g.rot === 'Painel|Semana|Tarefas|Revisões|Notas|Questões|Vinil' && g.visiveis && !g.rol, JSON.stringify(g));
    await pg.tap('.sbmais');
    await pg.waitForTimeout(300);
    const m = await pg.evaluate(() => { const r = document.querySelector('#sbm').getBoundingClientRect(), pin = document.querySelector('#sbm .sbm-pin').getBoundingClientRect(); return { esq: Math.round(r.left), dir: Math.round(window.innerWidth - r.right), base: Math.round(window.innerHeight - r.bottom), alt: Math.round(r.height), colunas: getComputedStyle(document.querySelector('#sbm .sbm-l')).gridTemplateColumns.split(' ').length, alfinete: getComputedStyle(document.querySelector('#sbm .sbm-pin')).opacity, lado: Math.round(pin.width), topoStyle: document.querySelector('#sbm').style.top + '|' + document.querySelector('#sbm').style.left }; });
    R.ok('o painel vira uma folha embaixo da tela (12 px de margem), numa coluna só, cabendo na tela', m.esq === 12 && m.dir === 12 && m.base === 12 && m.alt <= 844 * 0.78 + 2 && m.colunas === 1, JSON.stringify(m));
    R.ok('no toque o alfinete fica sempre à vista e com área de toque de pelo menos 32 px (não depende de passar o mouse)', m.alfinete === '1' && m.lado >= 32 && m.topoStyle === '|', JSON.stringify(m));
    await pg.tap('#sbm .sbm-go[data-v="fin"]');
    await pg.waitForTimeout(500);
    const ap = await pg.evaluate(() => ({ aba: UI.tab, painel: !!document.querySelector('#sbm'), gaveta: document.body.classList.contains('sb-open') }));
    R.ok('tocar em Finanças abre a tela e fecha o painel e a gaveta', ap.aba === 'fin' && !ap.painel && !ap.gaveta, JSON.stringify(ap));
    await pg.tap('.sb-menu');
    await pg.waitForTimeout(450);
    R.ok('ao reabrir a gaveta, Finanças aparece marcada entre os módulos', (await pg.evaluate(() => { const b = document.querySelector('#sbnav .sbi.tmp.on'); return !!b && b.dataset.v === 'fin'; })));
    await pg.tap('.sbmais');
    await pg.waitForTimeout(300);
    await pg.tap('#sbm .sbm-pin[data-v="cul"]');
    await pg.waitForTimeout(300);
    R.ok('no celular o alfinete também fixa: Culinária entra na gaveta e o painel segue aberto', (await fixos(pg)).indexOf('cul') >= 0 && !!(await painel(pg)) && (await painel(pg)).total === '11 módulos', JSON.stringify(await fixos(pg)));
    R.ok('nenhum erro de script no celular', erros.length === 0, JSON.stringify(erros));
    await ctx.close();
  }

  await nav.close();
  process.exitCode = R.resumo() ? 1 : 0;
})().catch((e) => { console.error('ERRO', e); process.exit(1); });
