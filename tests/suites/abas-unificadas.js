// Abas num formato só (PR 7 da reforma visual): texto cinza, a ativa escura com sublinhado laranja de 2px, em todo o site.
//  - as faixas principais (.seg) de todas as abas: sem pílula, sem fundo, sem moldura, e o sublinhado (.segind) fica embaixo da aba ativa;
//  - o sublinhado desliza de uma aba para a outra (e não desliza com "movimento reduzido");
//  - as outras faixas (vínculos, ícone, sessão de estudo, Vinil) têm o mesmo desenho;
//  - filtros (Todas, Alta, Média, Baixa) continuam pílulas;
//  - Ajustes, com 10 abas, cabe numa linha em 1280px e rola sem cortar nada em 1024px e no celular, com esmaecido do lado em que ainda há abas.
// Os dados são os de exemplo e o relógio da página fica em 23/12/2026.
'use strict';
const { SITE, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');
const R = resultados('Abas num formato só');

// cor de um token, já calculada pelo navegador
const tok = (pg, nome, prop) => pg.evaluate(([n, p]) => { const d = document.createElement('i'); d.style[p] = 'var(' + n + ')'; document.body.appendChild(d); const c = getComputedStyle(d)[p]; d.remove(); return c; }, [nome, prop || 'color']);
const IR = (pg, v) => pg.evaluate((id) => { ACT['tab-go']({ dataset: { v: id } }); }, v);

// o que cada faixa .seg visível tem de errado (lista vazia = tudo certo)
const auditarSeg = () => {
  const erros = [];
  const em = (() => { const d = document.createElement('i'); d.style.color = 'var(--em)'; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; })();
  for (const seg of document.querySelectorAll('#main .seg')) {
    if (!seg.offsetParent) continue;
    const on = seg.querySelector(':scope > button.on');
    const nome = (seg.className || '') + ' [' + [...seg.querySelectorAll('button')].slice(0, 2).map((b) => b.textContent.trim().slice(0, 12)).join('|') + ']';
    for (const b of seg.querySelectorAll('button')) {
      const c = getComputedStyle(b);
      const moldura = ['Top', 'Right', 'Bottom', 'Left'].some((l) => c['border' + l + 'Width'] !== '0px');
      if (c.borderRadius !== '0px' || c.backgroundColor !== 'rgba(0, 0, 0, 0)' || moldura || c.boxShadow !== 'none') { erros.push(nome + ': aba em pílula, com fundo, moldura ou sombra'); break; }
    }
    const cs = getComputedStyle(seg);
    if (cs.borderRadius !== '0px' || cs.backgroundColor !== 'rgba(0, 0, 0, 0)') erros.push(nome + ': faixa com fundo ou raio');
    if (!on) continue;
    const ind = seg.querySelector(':scope > .segind');
    if (!ind || !seg.classList.contains('hasind')) { erros.push(nome + ': sem marcador'); continue; }
    const a = ind.getBoundingClientRect(), o = on.getBoundingClientRect(), f = seg.getBoundingClientRect();
    // o marcador ocupa o retângulo da aba ativa, na linha dela (a faixa pode quebrar em duas linhas conforme a largura e a fonte)
    if (Math.abs(a.left - o.left) > 1.5 || Math.abs(a.width - o.width) > 1.5 || Math.abs(a.top - o.top) > 1.5 || Math.abs(a.height - o.height) > 1.5) erros.push(nome + ': marcador fora da aba ativa (' + [a.left, a.top, a.width, a.height].map(Math.round).join('/') + ' x ' + [o.left, o.top, o.width, o.height].map(Math.round).join('/') + ')');
    // faixa de uma linha só: o sublinhado fica na base da faixa, sobre o filete
    const linhas = new Set([...seg.querySelectorAll(':scope > button')].map((b) => b.offsetTop)).size;
    if (linhas === 1 && Math.abs(a.bottom - f.bottom) > 1.5) erros.push(nome + ': marcador não está embaixo da faixa');
    const p = getComputedStyle(ind, '::after');
    // o marcador é um <i>: em itálico (padrão do navegador) baixaria a fonte itálica já no primeiro desenho
    if (getComputedStyle(ind).fontStyle !== 'normal' || p.fontStyle !== 'normal') erros.push(nome + ': marcador em itálico (o <i> do navegador): baixaria a fonte itálica no primeiro desenho');
    if (p.backgroundColor !== em || p.height !== '2px' || p.position !== 'absolute' || p.bottom !== '0px') erros.push(nome + ': sublinhado diferente de 2px laranja (' + p.backgroundColor + ' ' + p.height + ')');
    if (getComputedStyle(on, '::after').content !== 'none') erros.push(nome + ': aba ativa com sublinhado duplicado');
    if (getComputedStyle(on).fontWeight !== '600') erros.push(nome + ': aba ativa sem o peso 600');
  }
  return erros;
};

// estado de uma faixa do tipo "texto com sublinhado" que não é .seg
const auditarFaixa = ([sel, unidade, botao, ativa]) => {
  const box = document.querySelector(sel);
  if (!box) return { erro: 'faixa ' + sel + ' não apareceu' };
  const un = [...box.querySelectorAll(unidade)], at = box.querySelector(ativa);
  const tk = (n) => { const d = document.createElement('i'); d.style.color = 'var(--' + n + ')'; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; };
  const bots = [...box.querySelectorAll(botao)];
  const pilula = bots.filter((b) => { const c = getComputedStyle(b); return c.borderRadius !== '0px' || c.backgroundColor !== 'rgba(0, 0, 0, 0)' || ['Top', 'Right', 'Bottom', 'Left'].some((l) => c['border' + l + 'Width'] !== '0px'); }).length;
  const p = at ? getComputedStyle(at, '::after') : null;
  const corAtiva = at ? getComputedStyle(at.matches('button') ? at : at.querySelector('button')).color : '';
  const inativa = un.find((u) => u !== at), corInativa = inativa ? getComputedStyle(inativa.matches('button') ? inativa : inativa.querySelector('button')).color : '';
  return {
    n: un.length, ativas: box.querySelectorAll(ativa).length, pilulas: pilula,
    sublinhado: p ? { fundo: p.backgroundColor, alt: p.height, pos: p.position, base: p.bottom, esq: p.left, dir: p.right, cont: p.content } : null,
    corAtiva, corInativa, em: tk('em'), tx: tk('tx'), mut: tk('mut'), linha: getComputedStyle(box).boxShadow, corLinha: tk('line')
  };
};

(async () => {
  const nav = await abrirNavegador();

  // ------------------------------------------------ faixas principais: todas as abas, tema claro, 1280px
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 1280, height: 800 } });
    await abrir(pg, SITE);
    const ids = await pg.evaluate(() => TABS.map((t) => t[0]));
    const problemas = [], vistas = [];
    for (const id of ids) {
      await IR(pg, id);
      await pg.waitForTimeout(260);
      const n = await pg.evaluate(() => [...document.querySelectorAll('#main .seg')].filter((e) => e.offsetParent).length);
      vistas.push(n);
      for (const e of await pg.evaluate(auditarSeg)) problemas.push(id + ' → ' + e);
    }
    R.ok('percorreu as ' + ids.length + ' abas e achou ' + vistas.reduce((a, b) => a + b, 0) + ' faixas de abas', ids.length >= 20 && vistas.reduce((a, b) => a + b, 0) >= 20, vistas.join(','));
    R.ok('todas as faixas de abas: texto sem pílula, fundo nem moldura; sublinhado laranja de 2px embaixo da aba ativa, com a aba em peso 600', problemas.length === 0, problemas.slice(0, 5).join(' | ') + (problemas.length > 5 ? ' … (+' + (problemas.length - 5) + ')' : ''));

    // ----- o sublinhado desliza: Tarefas tem 4 abas; passa para "Concluídas" e amostra a posição do marcador
    await IR(pg, 'tarefas');
    await pg.waitForTimeout(400);
    const pos = () => pg.evaluate(() => { const i = document.querySelector('#main .seg .segind'); return i ? Math.round(i.getBoundingClientRect().left * 10) / 10 : null; });
    const l0 = await pos();
    await pg.evaluate(() => { const b = [...document.querySelectorAll('#main .seg button')].find((x) => !x.classList.contains('on')); b.click(); });
    const amostras = [];
    for (let i = 0; i < 16; i++) { amostras.push(await pos()); await pg.waitForTimeout(25); }
    await pg.waitForTimeout(400);
    const alvo = await pg.evaluate(() => { const b = document.querySelector('#main .seg button.on'); return { left: Math.round(b.getBoundingClientRect().left * 10) / 10, texto: b.textContent.trim() }; });
    const lf = await pos();
    const entre = amostras.filter((x) => x !== null && Math.min(l0, alvo.left) + 3 < x && x < Math.max(l0, alvo.left) - 3);
    R.ok('trocar de aba: o sublinhado chega à aba nova (' + alvo.texto + ')', Math.abs(lf - alvo.left) <= 1 && Math.abs(l0 - alvo.left) > 20, JSON.stringify({ l0, alvo, lf }));
    R.ok('o sublinhado desliza pelo caminho (' + entre.length + ' posições intermediárias), em vez de pular', entre.length >= 2, JSON.stringify({ l0, alvo: alvo.left, amostras }));

    // ----- faixa que quebra em várias linhas (largura fixa de 420px; quantas linhas sai depende da fonte, por isso o teste escolhe a aba da última linha e a de uma linha do meio pela posição, não pelo número): o marcador acompanha a aba ativa em todas as linhas
    await IR(pg, 'tarefas');
    await pg.waitForTimeout(300);
    await pg.evaluate(() => {
      const caixa = document.createElement('div');
      caixa.id = 'caixa-quebra'; caixa.style.cssText = 'width:420px;margin:12px 0';
      caixa.innerHTML = '<div class="seg">' + ['Um', 'Dois', 'Três', 'Quatro', 'Cinco', 'Seis', 'Sete', 'Oito', 'Nove', 'Dez'].map((t, i) => '<button class="' + (i === 0 ? 'on' : '') + '">' + t + ' aba</button>').join('') + '</div>';
      document.getElementById('main').prepend(caixa);
    });
    await pg.waitForTimeout(400);
    const quebra = () => pg.evaluate(() => {
      const seg = document.querySelector('#caixa-quebra .seg'), ind = seg.querySelector('.segind'), on = seg.querySelector('button.on');
      const bs = [...seg.querySelectorAll('button')], a = ind.getBoundingClientRect(), o = on.getBoundingClientRect(), f = seg.getBoundingClientRect();
      return { linhas: new Set(bs.map((b) => b.offsetTop)).size, ativaNaLinha: bs.filter((b) => b.offsetTop === on.offsetTop).length, igual: [a.left - o.left, a.top - o.top, a.width - o.width, a.height - o.height].every((d) => Math.abs(d) <= 1.5), baseDaFaixa: Math.round(f.bottom - a.bottom), texto: on.textContent };
    });
    const q0 = await quebra();
    await pg.evaluate(() => { const bs = [...document.querySelectorAll('#caixa-quebra .seg button')]; bs.forEach((b) => b.classList.remove('on')); const u = bs[bs.length - 1]; u.classList.add('on'); u.click(); });
    await pg.waitForTimeout(600);
    const q1 = await quebra();
    // uma linha do meio (só existe se a faixa quebrou em três ou mais): o marcador também cobre a aba ativa ali
    const temMeio = await pg.evaluate(() => { const bs = [...document.querySelectorAll('#caixa-quebra .seg button')], ys = [...new Set(bs.map((b) => b.offsetTop))].sort((x, y) => x - y); if (ys.length < 3) return false; bs.forEach((b) => b.classList.remove('on')); const m = bs.find((b) => b.offsetTop === ys[1]); m.classList.add('on'); m.click(); return true; });
    let qm = { igual: true, baseDaFaixa: 99 };
    if (temMeio) { await pg.waitForTimeout(600); qm = await quebra(); }
    await pg.evaluate(() => { const bs = [...document.querySelectorAll('#caixa-quebra .seg button')]; bs.forEach((b) => b.classList.remove('on')); bs[1].classList.add('on'); bs[1].click(); });
    await pg.waitForTimeout(600);
    const q2 = await quebra();
    R.ok('faixa que quebra em linhas: ' + q0.linhas + ' linhas; o marcador cobre a aba ativa na primeira linha, numa linha do meio quando há, na última (' + q1.texto + ') e na volta', q0.linhas >= 2 && q0.igual && q1.igual && qm.igual && qm.baseDaFaixa > 10 && q2.igual && q1.ativaNaLinha < 10 && q1.baseDaFaixa <= 1 && q2.baseDaFaixa > 10, JSON.stringify({ q0, q1, qm, q2 }));

    // ----- filtros continuam pílulas: a lista de desejos tem Todas / Alta / Média / Baixa
    await IR(pg, 'desejos');
    await pg.waitForTimeout(350);
    const chips = await pg.evaluate(() => { const c = [...document.querySelectorAll('#main .chip')].filter((e) => e.offsetParent); return { n: c.length, raios: [...new Set(c.map((e) => getComputedStyle(e).borderRadius))], borda: [...new Set(c.map((e) => getComputedStyle(e).borderTopWidth))], ativo: (() => { const a = c.find((e) => e.classList.contains('on')); return a ? getComputedStyle(a).backgroundColor : ''; })() }; });
    R.ok('os filtros (Todas, Alta, Média, Baixa) continuam pílulas: borda de 1px, cantos redondos e o ativo com fundo', chips.n >= 4 && chips.raios.every((r) => parseFloat(r) >= 20) && chips.borda.every((b) => b === '1px') && chips.ativo !== '' && chips.ativo !== 'rgba(0, 0, 0, 0)', JSON.stringify(chips));

    R.ok('nenhum erro de script na varredura', erros.length === 0, JSON.stringify(erros));
    await ctx.close();
  }

  // ------------------------------------------------ movimento reduzido: o marcador vai direto, sem deslizar
  {
    const { ctx, pg } = await novaPagina(nav, { viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    await abrir(pg, SITE);
    await IR(pg, 'tarefas');
    await pg.waitForTimeout(400);
    const pos = () => pg.evaluate(() => { const i = document.querySelector('#main .seg .segind'); return i ? Math.round(i.getBoundingClientRect().left * 10) / 10 : null; });
    const l0 = await pos();
    await pg.evaluate(() => { const b = [...document.querySelectorAll('#main .seg button')].find((x) => !x.classList.contains('on')); b.click(); });
    await pg.waitForTimeout(60);
    const a1 = await pos();
    const alvo = await pg.evaluate(() => Math.round(document.querySelector('#main .seg button.on').getBoundingClientRect().left * 10) / 10);
    R.ok('com "movimento reduzido" o sublinhado vai direto para a aba nova, sem deslizar', Math.abs(a1 - alvo) <= 1 && Math.abs(l0 - alvo) > 20, JSON.stringify({ l0, a1, alvo }));
    await ctx.close();
  }

  // ------------------------------------------------ as outras faixas: vínculos, ícone, sessão de estudo e Vinil
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 1280, height: 800 } });
    await abrir(pg, SITE);
    const casos = [
      ['seletor de vínculos', () => { openVerPicker(S.tasks[0]); }, ['.vptabs', '.vptabs > button', '.vptabs > button', '.vptabs > button.on'], true],
      ['seletor de ícone', () => { openFolderLook('d', S.dfolders[0].id); }, ['.icotabs', '.icotabs > button', '.icotabs > button', '.icotabs > button.on'], true],
      ['sessão de estudo', () => { const s = normSess({ title: 'Sessão de teste', items: [{ t: 'Introdução à ECG', kind: 'video', url: 'https://example.com/v' }, { t: 'Flashcards de arritmias', kind: 'link', url: 'https://example.com/f' }, { t: 'Resumo da aula', kind: 'doc', url: 'https://example.com/r' }] }); S.sessions = [s]; UI.docSub = 'aulas'; UI.aul = { v: 'session', sid: s.id, iid: s.items[0].id }; ACT['tab-go']({ dataset: { v: 'docs' } }); renderMain(); }, ['.sesstabs', '.sesstabs > .sesstab', '.sesstabs > .sesstab > button', '.sesstabs > .sesstab.on'], true],
      ['Vinil', () => { UI.docSub = ''; ACT['tab-go']({ dataset: { v: 'vinil' } }); }, ['.vn-abas', '.vn-abas > button', '.vn-abas > button', '.vn-abas > [aria-current]'], false]
    ];
    for (const [nome, abrirFn, args, temLinha] of casos) {
      await pg.evaluate(abrirFn);
      await pg.waitForTimeout(nome === 'Vinil' ? 1000 : 450);
      const r = await pg.evaluate(auditarFaixa, args);
      if (r.erro) { R.ok(nome + ': faixa de abas presente', false, r.erro); continue; }
      R.ok(nome + ': ' + r.n + ' abas, uma só ativa, todas em texto (sem pílula, fundo nem moldura)', r.n >= 2 && r.ativas === 1 && r.pilulas === 0, JSON.stringify({ n: r.n, ativas: r.ativas, pilulas: r.pilulas }));
      R.ok(nome + ': a aba ativa tem o sublinhado laranja de 2px embaixo, inserido 10px de cada lado', !!r.sublinhado && r.sublinhado.fundo === r.em && r.sublinhado.alt === '2px' && r.sublinhado.pos === 'absolute' && r.sublinhado.base === '0px' && r.sublinhado.esq === '10px' && r.sublinhado.dir === '10px' && r.sublinhado.cont !== 'none', JSON.stringify(r.sublinhado));
      R.ok(nome + ': a ativa é escura e as outras, no cinza de apoio', r.corAtiva === r.tx && r.corInativa === r.mut, JSON.stringify({ ativa: r.corAtiva, inativa: r.corInativa, tx: r.tx, mut: r.mut }));
      if (temLinha) R.ok(nome + ': a faixa tem o filete de 1px embaixo', r.linha.includes(r.corLinha) && /inset/.test(r.linha) && /-1px/.test(r.linha), r.linha);
      await pg.evaluate(() => { if (document.getElementById('modal')) closeModal(); });
    }
    R.ok('nenhum erro de script nas outras faixas', erros.length === 0, JSON.stringify(erros));
    await ctx.close();
  }

  // ------------------------------------------------ Ajustes: dez abas numa linha, com rolagem quando falta espaço
  for (const [larg, alt, cel] of [[1280, 800, false], [1024, 768, false], [390, 844, true]]) {
    const { ctx, pg, erros } = await novaPagina(nav, cel ? { viewport: { width: larg, height: alt }, isMobile: true, hasTouch: true } : { viewport: { width: larg, height: alt } });
    await abrir(pg, SITE);
    await IR(pg, 'ajustes');
    await pg.waitForTimeout(450);
    const ler = () => pg.evaluate(() => {
      const s = document.querySelector('#main .toolbar .seg.rolar'); if (!s) return null;
      const bs = [...s.querySelectorAll('button')], r = s.getBoundingClientRect(), on = s.querySelector('button.on'), o = on.getBoundingClientRect();
      const cs = getComputedStyle(s);
      return { n: bs.length, linhas: new Set(bs.map((b) => b.offsetTop)).size, sw: s.scrollWidth, cw: s.clientWidth, sl: Math.round(s.scrollLeft), ov: s.dataset.ov || '', pagina: document.documentElement.scrollWidth, janela: innerWidth, visivel: o.left >= r.left - 1 && o.right <= r.right + 1, ativa: on.textContent.trim(), mascara: cs.webkitMaskImage || cs.maskImage, me: cs.getPropertyValue('--me').trim(), md: cs.getPropertyValue('--md').trim(), alt: Math.round(r.height) };
    });
    const a = await ler();
    if (!a) {
      R.ok('Ajustes em ' + larg + 'px: a faixa de abas rolável (.seg.rolar) existe', false, 'faixa não encontrada');
      await ctx.close();
      continue;
    }
    R.ok('Ajustes em ' + larg + 'px: as ' + a.n + ' abas ficam numa linha só (altura ' + a.alt + 'px), sem rolagem da página', a.n === 10 && a.linhas === 1 && a.pagina <= a.janela && a.alt <= 40, JSON.stringify(a));
    if (larg === 1280) {
      R.ok('Ajustes em 1280px: as dez abas cabem sem rolar e sem esmaecido', a.sw <= a.cw + 1 && a.ov === '', JSON.stringify({ sw: a.sw, cw: a.cw, ov: a.ov }));
    } else {
      R.ok('Ajustes em ' + larg + 'px: a faixa rola, começa no início e o esmaecido marca só a direita (ainda há abas)', a.sw > a.cw + 20 && a.sl === 0 && a.ov === 'd' && a.me === '0px' && a.md === '28px' && /gradient/.test(a.mascara), JSON.stringify({ sw: a.sw, cw: a.cw, ov: a.ov, me: a.me, md: a.md, mascara: String(a.mascara).slice(0, 60) }));
      // escolher a última aba: ela tem de aparecer inteira e o esmaecido passa para a esquerda
      await pg.evaluate(() => { document.querySelector('#main .seg.rolar button[data-v="dados"]').click(); });
      await pg.waitForTimeout(500);
      const b = await ler();
      R.ok('Ajustes em ' + larg + 'px: escolher "Dados" (a última) a traz para a vista; o esmaecido passa para a esquerda', b.ativa === 'Dados' && b.visivel && b.ov === 'e' && b.sl > 0, JSON.stringify(b));
      // o usuário rola para longe da aba ativa e algo muda na página: a faixa NÃO pode voltar sozinha
      await pg.evaluate(() => { document.querySelector('#main .seg.rolar').scrollLeft = 0; });
      await pg.waitForTimeout(150);
      await pg.evaluate(() => { const d = document.createElement('div'); d.id = 'intruso'; document.body.appendChild(d); d.remove(); });
      await pg.waitForTimeout(250);
      const c = await ler();
      R.ok('Ajustes em ' + larg + 'px: rolar para longe da aba ativa e a página mudar em outro ponto não puxa a faixa de volta', c.sl === 0 && !c.visivel && c.ov === 'd', JSON.stringify(c));
      // trocar para uma aba que está à vista mantém a posição da rolagem (a faixa é refeita, mas lembra onde estava)
      await pg.evaluate(() => { const s = document.querySelector('#main .seg.rolar'); s.scrollLeft = 60; });
      await pg.waitForTimeout(150);
      const antes = await ler();
      await pg.evaluate(() => { const s = document.querySelector('#main .seg.rolar'), r = s.getBoundingClientRect(); const b = [...s.querySelectorAll('button')].find((x) => { const q = x.getBoundingClientRect(); return q.left > r.left + 30 && q.right < r.right - 30 && !x.classList.contains('on'); }); b.click(); });
      await pg.waitForTimeout(500);
      const d = await ler();
      R.ok('Ajustes em ' + larg + 'px: escolher uma aba que já está à vista mantém a faixa onde estava', Math.abs(d.sl - antes.sl) <= 2 && d.visivel && d.ativa !== 'Dados', JSON.stringify({ antes: antes.sl, depois: d.sl, ativa: d.ativa }));
    }
    R.ok('Ajustes em ' + larg + 'px: nenhum erro de script', erros.length === 0, JSON.stringify(erros));
    await ctx.close();
  }

  // ------------------------------------------------ tema escuro: o sublinhado usa o laranja do tema
  {
    const { ctx, pg } = await novaPagina(nav, { viewport: { width: 1280, height: 800 } });
    await abrir(pg, SITE, { tema: 'dark' });
    await IR(pg, 'tarefas');
    await pg.waitForTimeout(400);
    const em = await tok(pg, '--em'), mut = await tok(pg, '--mut'), tx = await tok(pg, '--tx');
    const d = await pg.evaluate(() => { const i = document.querySelector('#main .seg .segind'), on = document.querySelector('#main .seg button.on'), off = document.querySelector('#main .seg button:not(.on)'); return { fundo: getComputedStyle(i, '::after').backgroundColor, ativa: getComputedStyle(on).color, inativa: getComputedStyle(off).color }; });
    R.ok('tema escuro: sublinhado no laranja do tema, aba ativa clara e as outras no cinza de apoio', d.fundo === em && d.ativa === tx && d.inativa === mut, JSON.stringify({ d, em, tx, mut }));
    await ctx.close();
  }

  await nav.close();
  process.exitCode = R.resumo() ? 1 : 0;
})().catch((e) => { console.error('ERRO', e); process.exit(1); });
