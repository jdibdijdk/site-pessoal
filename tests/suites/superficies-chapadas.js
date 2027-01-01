// Superfícies chapadas, cor por função e mais respiro (PR 6 da reforma visual). Mede o que aparece de verdade (estilo computado), aba por aba:
//  - nenhuma barra lateral passa de 3px (cartões, linhas, avisos, eventos) e a borda de volta é de 1px;
//  - nada que não flutua projeta sombra de elevação (o toca-discos do Vinil é desenho e fica de fora); as camadas flutuantes mantêm a sombra;
//  - prioridade da lista de desejos por função: alta = laranja, média = âmbar, baixa = cinza (o vermelho fica para atraso e erro);
//  - metadados em 12px no cinza de apoio; linhas e cartões do modo compacto com mais ar (8px 12px e 12px 14px);
//  - aviso com borda de 1px e barra de 3px; passar o mouse escurece a borda (sem subir nem projetar sombra).
// O relógio da página fica em 23/12/2026; os dados são os de exemplo.
'use strict';
const { SITE, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');
const R = resultados('Superfícies chapadas, cor por função e respiro');

const lum = (c) => {
  const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

// o que a página de cada aba tem de barra grossa e de sombra em bloco que não flutua
const varrer = () => {
  const grossas = [], sombras = [];
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const b = el.getBoundingClientRect();
    if (!b.width || !b.height) continue;
    const nome = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).join('.') : '');
    const esq = parseFloat(cs.borderLeftWidth) || 0, dir = parseFloat(cs.borderRightWidth) || 0;
    if ((esq > 3 && cs.borderLeftStyle !== 'none') || (dir > 3 && cs.borderRightStyle !== 'none')) grossas.push(nome.slice(0, 60) + ' ' + esq + '/' + dir + 'px');
    if (cs.boxShadow !== 'none' && !/^(fixed|absolute|sticky)$/.test(cs.position) && !/(^|[\s.#])vn-/.test(nome)) {
      // sombra de elevação tem desfoque; anel (0 0 0 2px) e filete interno (inset) não contam
      const elevacao = cs.boxShadow.split(/,(?![^()]*\))/).some((s) => { if (/inset/.test(s)) return false; const n = (s.match(/-?\d+(?:\.\d+)?px/g) || []).map(parseFloat); return n.length >= 3 && n[2] > 0; });
      if (elevacao) sombras.push(nome.slice(0, 60));
    }
  }
  return { grossas, sombras };
};

(async () => {
  const nav = await abrirNavegador();

  // ------------------------------------------------ varredura de todas as abas, nas duas densidades (tema claro, 1280 px)
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 1280, height: 800 } });
    await abrir(pg, SITE);
    const ids = await pg.evaluate(() => TABS.map((t) => t[0]));
    const grossas = {}, sombras = {};
    let vistas = 0;
    for (const dens of ['', 'c']) {
      await pg.evaluate((d) => { S.prefs.dens = d; applyLook(); }, dens);
      for (const id of ids) {
        await pg.evaluate((v) => { ACT['tab-go']({ dataset: { v } }); }, id);
        await pg.waitForTimeout(260);
        const r = await pg.evaluate(varrer);
        vistas++;
        for (const n of r.grossas) (grossas[n] = grossas[n] || new Set()).add(id + (dens ? '/compacto' : ''));
        for (const n of r.sombras) (sombras[n] = sombras[n] || new Set()).add(id + (dens ? '/compacto' : ''));
      }
    }
    const lista = (o) => Object.entries(o).map(([n, s]) => n + ' (' + [...s].slice(0, 3).join(',') + ')').join(' | ');
    R.ok('percorreu as ' + ids.length + ' abas nas duas densidades (' + vistas + ' telas)', vistas === ids.length * 2 && ids.length >= 20, vistas);
    R.ok('nenhuma barra lateral passa de 3px em nenhuma aba, nem no modo compacto', Object.keys(grossas).length === 0, lista(grossas));
    R.ok('nenhum cartão, linha ou caixa que não flutua projeta sombra de elevação (só borda de 1px)', Object.keys(sombras).length === 0, lista(sombras));

    // ----- a borda de volta e a barra, nos cartões que têm barra
    await pg.evaluate(() => {
      const base = { qty: 1, store: 'Amazon', catId: '', note: '', status: 'quero', paid: 0, created: Date.now(), updated: Date.now() };
      S.wishes = [Object.assign({ id: 'w1', title: 'Estetoscópio', price: 1249, priority: 1 }, base), Object.assign({ id: 'w2', title: 'Atlas de anatomia', price: 389.9, priority: 2, store: 'Mercado Livre' }, base), Object.assign({ id: 'w3', title: 'Suporte para notebook', price: 120, priority: 3 }, base)];
      S.prefs.dens = ''; applyLook(); ACT['tab-go']({ dataset: { v: 'desejos' } });
    });
    await pg.waitForTimeout(400);
    const w = await pg.evaluate(() => {
      const tok = (n) => { const d = document.createElement('i'); d.style.color = 'var(' + n + ')'; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; };
      return {
        cartoes: [...document.querySelectorAll('.wscard')].map((c) => { const cs = getComputedStyle(c); return { esq: cs.borderLeftWidth, cor: cs.borderLeftColor, topo: cs.borderTopWidth, ponto: getComputedStyle(c.querySelector('.wspri i')).backgroundColor, rot: c.querySelector('.wspri').textContent.trim(), fonte: getComputedStyle(c.querySelector('.wspri')).fontSize }; }),
        em: tok('--em'), aviso: tok('--c-aviso'), cinza: tok('--mut2'), erro: tok('--c-erro-forte')
      };
    });
    R.ok('lista de desejos: três cartões, com barra de 3px e borda de 1px em volta', w.cartoes.length === 3 && w.cartoes.every((c) => c.esq === '3px' && c.topo === '1px'), JSON.stringify(w.cartoes));
    R.ok('prioridade por função: Alta laranja, Média âmbar, Baixa cinza (barra e bolinha da mesma cor)',
      w.cartoes[0].rot === 'Alta' && w.cartoes[0].cor === w.em && w.cartoes[0].ponto === w.em && w.cartoes[1].rot === 'Média' && w.cartoes[1].cor === w.aviso && w.cartoes[1].ponto === w.aviso && w.cartoes[2].rot === 'Baixa' && w.cartoes[2].cor === w.cinza && w.cartoes[2].ponto === w.cinza, JSON.stringify([w.cartoes.map((c) => [c.rot, c.cor, c.ponto]), w.em, w.aviso, w.cinza]));
    R.ok('o vermelho não marca prioridade (fica só para atraso e erro)', w.cartoes.every((c) => c.cor !== w.erro && c.ponto !== w.erro), JSON.stringify(w.cartoes.map((c) => c.cor)));
    R.ok('o selo da prioridade usa texto de apoio de 12px', w.cartoes.every((c) => c.fonte === '12px'), JSON.stringify(w.cartoes.map((c) => c.fonte)));

    // ----- aviso: borda de 1px e barra de 3px
    await pg.evaluate(() => { ACT['tab-go']({ dataset: { v: 'questoes' } }); });
    await pg.waitForTimeout(300);
    const av = await pg.evaluate(() => {
      const e = document.querySelector('.warn'); if (!e) return null;
      const cs = getComputedStyle(e), tok = (n) => { const d = document.createElement('i'); d.style.color = 'var(' + n + ')'; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; };
      return { esq: cs.borderLeftWidth, cor: cs.borderLeftColor, topo: cs.borderTopWidth, dir: cs.borderRightWidth, base: cs.borderBottomWidth, laranja: tok('--cad-laranja'), fundo: cs.backgroundColor, apoio: tok('--cad-apoio') };
    });
    R.ok('aviso: barra de 3px na cor de ação e borda de 1px nos outros três lados, sobre o fundo de apoio', av && av.esq === '3px' && av.cor === av.laranja && av.topo === '1px' && av.dir === '1px' && av.base === '1px' && av.fundo === av.apoio, JSON.stringify(av));

    // ----- faixa de cor do foco: 3px (degradê)
    await pg.evaluate(() => { ACT['tab-go']({ dataset: { v: 'tarefas' } }); });
    await pg.waitForTimeout(300);
    const tn = await pg.evaluate(() => [...document.querySelectorAll('.trow.tn')].slice(0, 3).map((r) => getComputedStyle(r).backgroundSize.split(',')[0]));
    R.ok('a faixa de cor da disciplina nas tarefas tem 3px de largura (degradê mantido)', tn.length > 0 && tn.every((t) => t.trim() === '3px 100%'), JSON.stringify(tn));

    // ----- passar o mouse: a borda escurece; nada sobe nem projeta sombra
    const antes = await pg.evaluate(() => { const r = document.querySelector('.trow.tn:not(.hot)'); const cs = getComputedStyle(r); return { borda: cs.borderTopColor, sombra: cs.boxShadow, mov: cs.transform }; });
    await pg.hover('.trow.tn:not(.hot)');
    await pg.waitForTimeout(250);
    const depois = await pg.evaluate(() => { const r = document.querySelector('.trow.tn:not(.hot)'); const cs = getComputedStyle(r); return { borda: cs.borderTopColor, sombra: cs.boxShadow, mov: cs.transform }; });
    R.ok('passar o mouse numa tarefa escurece a borda (sem subir nem projetar sombra)', depois.borda !== antes.borda && depois.sombra === 'none' && depois.mov === 'none', JSON.stringify([antes, depois]));
    const btn = await pg.evaluate(() => { const b = [...document.querySelectorAll('main .btn')].find((e) => e.offsetParent); const cs = getComputedStyle(b); b.dataset.t = 'btn'; return { mov: cs.transform, fundo: cs.backgroundColor }; });
    await pg.hover('[data-t="btn"]');
    await pg.waitForTimeout(250);
    const btn2 = await pg.evaluate(() => { const cs = getComputedStyle(document.querySelector('[data-t="btn"]')); return { mov: cs.transform, sombra: cs.boxShadow, fundo: cs.backgroundColor }; });
    R.ok('passar o mouse num botão muda o fundo, sem subir nem projetar sombra', btn2.mov === 'none' && btn2.sombra === 'none' && btn2.fundo !== btn.fundo, JSON.stringify([btn, btn2]));

    // ----- mais respiro no modo compacto e metadados em 12px
    await pg.evaluate(() => { S.prefs.dens = 'c'; applyLook(); ACT['tab-go']({ dataset: { v: 'tarefas' } }); });
    await pg.waitForTimeout(350);
    const tc = await pg.evaluate(() => {
      const r = document.querySelector('.trow'), cs = getComputedStyle(r), tok = (n) => { const d = document.createElement('i'); d.style.color = 'var(' + n + ')'; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; };
      const all = [...document.querySelectorAll('.trow .tmeta, .trow .lc-time, .trow .tnote')].filter((e) => e.offsetParent);
      return { pad: cs.paddingTop + ' ' + cs.paddingRight + ' ' + cs.paddingBottom + ' ' + cs.paddingLeft, alt: Math.round(r.getBoundingClientRect().height), sombra: cs.boxShadow, metas: all.map((e) => [getComputedStyle(e).fontSize, getComputedStyle(e).color]), mut: tok('--mut') };
    });
    R.ok('modo compacto: linha de tarefa com 8px 12px de respiro (eram 4px 10px), sem sombra', tc.pad === '8px 12px 8px 12px' && tc.sombra === 'none' && tc.alt >= 36, JSON.stringify(tc));
    await pg.evaluate(() => { ACT['tab-go']({ dataset: { v: 'notas' } }); });
    await pg.waitForTimeout(350);
    const nc = await pg.evaluate(() => { const c = document.querySelector('.ncard'); if (!c) return null; const cs = getComputedStyle(c); return { pad: cs.paddingTop + ' ' + cs.paddingRight + ' ' + cs.paddingBottom + ' ' + cs.paddingLeft, sombra: cs.boxShadow, borda: cs.borderLeftWidth }; });
    R.ok('modo compacto: cartão de nota com 12px 14px de respiro (eram 8px 11px), borda de 1px e sem sombra', nc && nc.pad === '12px 14px 12px 14px' && nc.sombra === 'none' && nc.borda === '1px', JSON.stringify(nc));
    // os documentos de exemplo estão dentro de pastas e a aba padrão é "A fazer": abre uma pasta e "Todos"
    await pg.evaluate(() => { UI.docTab = 'all'; UI.dstat = ''; UI.df = S.docs[0].folderId; S.prefs.dview = 'cartoes'; ACT['tab-go']({ dataset: { v: 'docs' } }); renderMain(); });
    await pg.waitForTimeout(350);
    const dc = await pg.evaluate(() => { const c = document.querySelector('.dcard'); if (!c) return null; const cs = getComputedStyle(c); const m = c.querySelector('.tmeta'); return { pad: cs.paddingTop + ' ' + cs.paddingRight + ' ' + cs.paddingBottom + ' ' + cs.paddingLeft, sombra: cs.boxShadow, meta: m ? getComputedStyle(m).fontSize : null }; });
    R.ok('modo compacto: cartão de documento com 12px 14px de respiro, sem sombra, metadados em 12px', dc && dc.pad === '12px 14px 12px 14px' && dc.sombra === 'none' && (dc.meta === null || dc.meta === '12px'), JSON.stringify(dc));
    // linhas de lista (.lrow), aqui a lista de Documentos: 8px 12px
    await pg.evaluate(() => { S.prefs.dview = 'lista'; renderMain(); });
    await pg.waitForTimeout(300);
    const lr = await pg.evaluate(() => { const c = document.querySelector('.llist .lrow'); if (!c) return null; const cs = getComputedStyle(c); return { pad: cs.paddingTop + ' ' + cs.paddingRight + ' ' + cs.paddingBottom + ' ' + cs.paddingLeft, sombra: cs.boxShadow, borda: cs.borderTopWidth, metas: [...c.querySelectorAll('.lmeta,.nrm')].map((m) => getComputedStyle(m).fontSize) }; });
    R.ok('linhas de lista (.lrow) com 8px 12px de respiro (eram 4px 10px), borda de 1px, sem sombra e metadados em 12px', lr && lr.pad === '8px 12px 8px 12px' && lr.sombra === 'none' && lr.borda === '1px' && lr.metas.every((m) => m === '12px'), JSON.stringify(lr));
    await pg.evaluate(() => { S.prefs.dview = 'grade'; });
    R.ok('metadados da tarefa (prazo, nota, hora) em 12px e no cinza de apoio (--mut)', tc.metas.length > 0 ? tc.metas.every((m) => m[0] === '12px' && m[1] === tc.mut) : true, JSON.stringify(tc.metas.slice(0, 4)));
    R.ok('nenhum erro de script na varredura', erros.length === 0, JSON.stringify(erros));
    await ctx.close();
  }

  // ------------------------------------------------ a tarefa normal (não compacta): metadados em 12px e cinza de apoio; contraste nos dois temas
  for (const tema of ['light', 'dark']) {
    const { ctx, pg } = await novaPagina(nav, { viewport: { width: 1280, height: 800 } });
    await abrir(pg, SITE, { tema });
    await pg.evaluate(() => { S.prefs.dens = ''; applyLook(); ACT['tab-go']({ dataset: { v: 'tarefas' } }); });
    await pg.waitForTimeout(400);
    const m = await pg.evaluate(() => {
      const alvo = [...document.querySelectorAll('.trow .tmeta, .trow .lc-time, .trow .tnote')].filter((e) => e.offsetParent && e.textContent.trim());
      const lin = document.querySelector('.trow'), cs = getComputedStyle(lin);
      return { metas: alvo.map((e) => [getComputedStyle(e).fontSize, getComputedStyle(e).color]), fundo: cs.backgroundColor, cartao: getComputedStyle(document.body).backgroundColor, sombra: cs.boxShadow, borda: cs.borderTopWidth };
    });
    const cardBg = await pg.evaluate(() => { const d = document.createElement('i'); d.style.background = 'var(--card)'; document.body.appendChild(d); const c = getComputedStyle(d).backgroundColor; d.remove(); return c; });
    R.ok(tema + ': metadados das tarefas em 12px (' + m.metas.length + ' textos)', m.metas.length > 0 && m.metas.every((x) => x[0] === '12px'), JSON.stringify(m.metas.slice(0, 4)));
    const ruins = m.metas.filter((x) => contraste(x[1], cardBg) < 4.5).map((x) => x[1] + ' ' + contraste(x[1], cardBg).toFixed(2));
    R.ok(tema + ': esses metadados têm contraste mínimo de 4,5 sobre o cartão', ruins.length === 0, JSON.stringify(ruins));
    R.ok(tema + ': a linha da tarefa tem borda de 1px e nenhuma sombra', m.borda === '1px' && m.sombra === 'none', JSON.stringify([m.borda, m.sombra]));
    await ctx.close();
  }

  // ------------------------------------------------ camadas flutuantes mantêm a sombra
  {
    const { ctx, pg } = await novaPagina(nav, { viewport: { width: 1280, height: 800 } });
    await abrir(pg, SITE);
    const sombra = (sel) => pg.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const cs = getComputedStyle(e); return cs.boxShadow; }, sel);
    await pg.keyboard.press('Control+k');
    await pg.waitForSelector('#gsq');
    await pg.waitForTimeout(250);
    const janela = await sombra('#sheet');
    R.ok('a janela (Ctrl K) continua com sombra', janela && janela !== 'none', janela);
    await pg.keyboard.press('Escape');
    await pg.waitForTimeout(250);
    await pg.click('.sbmais');
    await pg.waitForTimeout(250);
    const painel = await sombra('#sbm');
    R.ok('o painel “Mais módulos” continua com sombra', painel && painel !== 'none', painel);
    await pg.keyboard.press('Escape');
    await pg.click('.top [data-a="trl-open"]');
    await pg.waitForTimeout(350);
    const gaveta = await sombra('.trl');
    R.ok('a gaveta da Trilha do dia continua com sombra', gaveta && gaveta !== 'none', gaveta);
    await ctx.close();
  }

  // ------------------------------------------------ celular (390 px): sem barra grossa nem sombra de cartão
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await abrir(pg, SITE);
    const ids = await pg.evaluate(() => TABS.map((t) => t[0]));
    const grossas = {}, sombras = {};
    for (const id of ids) {
      await pg.evaluate((v) => { ACT['tab-go']({ dataset: { v } }); }, id);
      await pg.waitForTimeout(220);
      const r = await pg.evaluate(varrer);
      for (const n of r.grossas) (grossas[n] = grossas[n] || new Set()).add(id);
      for (const n of r.sombras) (sombras[n] = sombras[n] || new Set()).add(id);
    }
    const lista = (o) => Object.entries(o).map(([n, s]) => n + ' (' + [...s].slice(0, 3).join(',') + ')').join(' | ');
    R.ok('celular: nenhuma barra lateral passa de 3px em nenhuma aba', Object.keys(grossas).length === 0, lista(grossas));
    R.ok('celular: nenhum cartão ou linha projeta sombra de elevação', Object.keys(sombras).length === 0, lista(sombras));
    R.ok('celular: nenhum erro de script', erros.length === 0, JSON.stringify(erros));
    await ctx.close();
  }

  await nav.close();
  process.exitCode = R.resumo() ? 1 : 0;
})().catch((e) => { console.error('ERRO', e); process.exit(1); });
