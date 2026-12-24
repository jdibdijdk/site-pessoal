// Documentos: sem os quatro quadrados grandes e sem o "Recolher"; os filtros de status (Todos, Iniciar, Em andamento, Finalizado)
// ficam compactos na barra inicial, com a contagem de cada um.
'use strict';
const { SITE, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');
const R = resultados('Documentos: filtros de status na barra inicial');

const chips = (pg) => pg.evaluate(() => [...document.querySelectorAll('#main .toolbar .dstchips .chip')].map((b) => ({
  rotulo: b.firstChild.textContent.trim(), n: +b.querySelector('.n').textContent, on: b.classList.contains('on'), pressed: b.getAttribute('aria-pressed')
})));
const visiveis = (pg) => pg.evaluate(() => document.querySelectorAll('#main .gtiles > *').length);

(async () => {
  const nav = await abrirNavegador();

  // ------------------------------------------------ computador
  {
    const { ctx, pg, erros } = await novaPagina(nav);
    await abrir(pg, SITE);
    // alguns documentos com status e a aba "Todos" (a padrão, "A fazer", só mostra o que tem ação pendente);
    // os documentos de exemplo estão dentro de pastas, então o modo "só esta pasta" fica desligado
    const total = await pg.evaluate(() => {
      const ds = S.docs.filter((d) => !bkOfDoc(d));
      ds[0].status = 'iniciar'; ds[1].status = 'andamento'; ds[2].status = 'andamento'; ds[3].status = 'finalizado';
      S.prefs.flat = Object.assign({}, S.prefs.flat, { docs: false });
      UI.docTab = 'all'; UI.df = ''; UI.dstat = ''; UI.docSub = 'docs';
      ACT['tab-go']({ dataset: { v: 'docs' } });
      return ds.length;
    });
    await pg.waitForTimeout(400);

    R.ok('os quatro quadrados grandes saíram', (await pg.locator('#main .mcards, #main .mcard').count()) === 0);
    R.ok('o botão "Recolher" saiu de Documentos', (await pg.locator('#main .sumhead, #main .sumtog').count()) === 0);
    R.ok('a função dos quadrados não existe mais', await pg.evaluate(() => typeof modeCards === 'undefined'));
    R.ok('o "Recolher" da Semana continua existindo', await pg.evaluate(() => typeof sumWrap === 'function' && sumWrap('semana', '<p>x</p>').indexOf('sum-toggle') > 0));

    R.ok('os filtros ficam dentro da barra inicial', (await pg.locator('#main .toolbar .dstchips').count()) === 1);
    R.ok('o botão Compacto continua na barra inicial', (await pg.locator('#main .toolbar [data-a="dens-toggle"]').count()) === 1);
    let c = await chips(pg);
    R.ok('quatro filtros, na ordem Todos, Iniciar, Em andamento, Finalizado', c.map((x) => x.rotulo).join('|') === 'Todos|Iniciar|Em andamento|Finalizado', c.map((x) => x.rotulo).join('|'));
    R.ok('contagens: ' + total + ' no total, 1 / 2 / 1 por status', c.map((x) => x.n).join(',') === [total, 1, 2, 1].join(','), c.map((x) => x.n).join(','));
    R.ok('"Todos" começa marcado, com aria-pressed', c[0].on && c[0].pressed === 'true' && c.slice(1).every((x) => !x.on && x.pressed === 'false'));
    const abaixo = await pg.evaluate(() => { const t = document.querySelector('#main .toolbar'), n = t.nextElementSibling; return n ? { cls: String(n.className), d: Math.round(n.getBoundingClientRect().top - t.getBoundingClientRect().bottom) } : null; });
    R.ok('logo abaixo da barra vem o conteúdo, sem faixa de quadrados', abaixo && !/sumhead|mcards/.test(abaixo.cls) && abaixo.d >= 0 && abaixo.d < 60, JSON.stringify(abaixo));

    const todos = await visiveis(pg);
    await pg.click('#main .dstchips .chip:has-text("Em andamento")');
    await pg.waitForTimeout(300);
    c = await chips(pg);
    R.ok('clicar em "Em andamento" marca o filtro', c[2].on && c[2].pressed === 'true' && !c[0].on, JSON.stringify(c.map((x) => x.on)));
    R.ok('a lista mostra só os 2 documentos em andamento', (await pg.evaluate(() => UI.dstat)) === 'andamento' && (await visiveis(pg)) === 2, await visiveis(pg));
    R.ok('as contagens não mudam ao filtrar', c.map((x) => x.n).join(',') === [total, 1, 2, 1].join(','), c.map((x) => x.n).join(','));
    await pg.click('#main .dstchips .chip:has-text("Finalizado")');
    await pg.waitForTimeout(300);
    R.ok('trocar para "Finalizado" mostra 1 documento', (await visiveis(pg)) === 1, await visiveis(pg));
    await pg.click('#main .dstchips .chip:has-text("Todos")');
    await pg.waitForTimeout(300);
    c = await chips(pg);
    R.ok('"Todos" tira o filtro e volta à lista inteira', c[0].on && (await pg.evaluate(() => UI.dstat)) === '' && (await visiveis(pg)) === todos, (await visiveis(pg)) + ' / ' + todos);

    // o filtro vale também na visão em lista
    await pg.evaluate(() => { UI.dstat = 'iniciar'; S.prefs.dview = 'lista'; renderMain(); });
    await pg.waitForTimeout(250);
    R.ok('o filtro de status vale na visão em lista', (await pg.locator('#main .llist > *').count()) === 1, await pg.locator('#main .llist > *').count());
    R.ok('sem erro de página', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------ celular
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await abrir(pg, SITE);
    await pg.evaluate(() => { UI.docTab = 'all'; ACT['tab-go']({ dataset: { v: 'docs' } }); });
    await pg.waitForTimeout(400);
    const m = await pg.evaluate(() => {
      const g = document.querySelector('#main .dstchips'), t = document.querySelector('#main .toolbar');
      const gr = g.getBoundingClientRect();
      return { semLado: document.documentElement.scrollWidth <= innerWidth, dentro: gr.left >= 0 && gr.right <= innerWidth, rola: g.scrollWidth >= g.clientWidth, linha: Math.round(gr.height), altura: Math.round(t.getBoundingClientRect().height) };
    });
    R.ok('celular: a página não rola para o lado', m.semLado);
    R.ok('celular: os filtros ficam numa linha só (rolam por dentro, sem passar da tela)', m.dentro && m.linha < 50, JSON.stringify(m));
    R.ok('celular: barra bem mais baixa que os quatro quadrados de antes (≈ 285 px)', m.altura < 420, m.altura + ' px');
    await pg.tap('#main .dstchips .chip:has-text("Iniciar")');
    await pg.waitForTimeout(250);
    R.ok('celular: tocar no filtro marca "Iniciar"', (await chips(pg))[1].on);
    R.ok('celular: sem erro de página', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  await nav.close();
  R.resumo();
})().catch((e) => { console.error('FALHA o teste parou com erro:', e); process.exit(1); });
