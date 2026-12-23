// Grade da semana: a tela mostra só as horas de cada dia (ou "Livre"); a impressão mantém o texto "N Atividades | Xh".
'use strict';
const { SITE, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');
const R = resultados('Grade da semana: tela e impressão');

(async () => {
  const nav = await abrirNavegador();
  const { ctx, pg, erros } = await novaPagina(nav);
  await abrir(pg, SITE);
  const r = await pg.evaluate(() => {
    const W = weekData();
    const tela = gridHTML(W.ws, W.occ, W.dues, W.dts, false, W.rev);
    const imp = gridHTML(W.ws, W.occ, W.dues, W.dts, true, W.rev);
    const gc = (h) => [...h.matchAll(/<small class="gc">([^<]*)<\/small>/g)].map((m) => m[1]);
    return { tela: gc(tela), imp: gc(imp) };
  });
  R.ok('os 7 dias têm o texto do rodapé, na tela e na impressão', r.tela.length === 7 && r.imp.length === 7, r.tela.length + ' / ' + r.imp.length);
  R.ok('tela: só as horas (ou "Livre"), sem a palavra "Atividade"', r.tela.every((t) => t.length > 0 && !/Atividade/.test(t)), r.tela.join(' / '));
  R.ok('impressão: "N Atividade(s) | horas" ou "Livre"', r.imp.every((t) => t === 'Livre' || /^\d+ Atividades? \| .+$/.test(t)), r.imp.join(' / '));
  R.ok('as horas da impressão são as mesmas da tela, dia a dia', r.imp.every((t, i) => t.replace(/^\d+ Atividades? \| /, '') === r.tela[i]), r.tela.join(' / ') + '  x  ' + r.imp.join(' / '));
  R.ok('sem erro de página', erros.length === 0, erros.join(' | '));
  await ctx.close();
  await nav.close();
  R.resumo();
})().catch((e) => { console.error('FALHA o teste parou com erro:', e); process.exit(1); });
