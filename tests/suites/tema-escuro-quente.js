// Modo escuro quente (PR 8 da reforma visual): o escuro deixa de ser cinza azulado e vira um preto levemente quente,
// que conversa com o laranja da marca e com o off-white do tema claro.
//  - os 15 tokens do escuro têm os valores aprovados; o tema claro e o laranja da marca não mudaram;
//  - todo neutro do escuro é quente (vermelho ≥ verde ≥ azul, quase sem saturação) e o contraste do texto continua alto, também no alto contraste;
//  - varre as 20 abas (mais busca Ctrl K, Trilha do dia e duas janelas) no estilo computado: nenhum fundo, borda ou texto em cinza azulado,
//    a não ser cor de dado (disciplina, evento, mídia, gráfico), que vem em estilo escrito na própria marcação;
//  - o que foi para os tokens (tag, prazo, campo de seleção, evento, pílula de assunto, estrela, mascote) resulta em cores quentes;
//  - a cor da barra do navegador acompanha o fundo, e os widgets web (w/) usam a mesma paleta do site.
// Os dados são os de exemplo e o relógio da página fica em 23/12/2026.
'use strict';
const fs = require('fs');
const path = require('path');
const { SITE, RAIZ, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');
const R = resultados('Modo escuro quente');

// ---- contas de cor (fora da página)
const num = (c) => c.match(/[\d.]+/g).map(Number);
// canais 0–255 de "rgb(…)", "rgba(…)" ou "color(srgb …)" (o navegador devolve as misturas de color-mix neste último, de 0 a 1)
const canais = (c) => (/^color\(/.test(c) ? num(c).slice(0, 3).map((v) => v * 255) : num(c).slice(0, 3));
const rgbDe = (hex) => { const h = hex.replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const comoCss = (hex) => 'rgb(' + rgbDe(hex).join(', ') + ')';
const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contraste = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const quente = ([r, g, b], min) => r >= g && g >= b && r - b >= (min || 2) && r - b <= 20; // neutro com leve inclinação para o vermelho
const hex = ([r, g, b]) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();

// valores aprovados (quadro "escuro quente")
const ESCURO = { '--bg': '#11100F', '--soft': '#1F1C1A', '--card': '#1A1816', '--line': '#2B2724', '--line2': '#232020', '--line3': '#3B3531', '--tx': '#F2EDE8', '--mut': '#B9B0A7', '--mut2': '#8D847B', '--ink': '#F2EDE8', '--onink': '#14110F', '--accs': '#2B1B13', '--cad-apoio': '#251912', '--free': '#1C2620' };
const TOPBG_ESCURO = 'rgba(17, 16, 15, 0.9)';
const NEUTROS = ['--bg', '--soft', '--card', '--line', '--line2', '--line3', '--tx', '--mut', '--mut2', '--ink', '--onink'];
// o claro não muda nesta entrega
const CLARO = { '--bg': '#FFF9F5', '--soft': '#F7F2EE', '--card': '#FFFFFF', '--line': '#EDE6E0', '--line2': '#F4EFEB', '--line3': '#DDD4CC', '--tx': '#1A1A1A', '--mut': '#5F5953', '--mut2': '#8C857E', '--ink': '#1A1A1A', '--onink': '#FFFFFF' };
// o laranja e o pêssego da marca ficam como estavam
const MARCA = { '--em': '#FF7A33', '--acc': '#FF8A4D', '--pbg': '#4F2814', '--pfg': '#FFD9C6', '--pbd': '#7D4425' };
// pares de texto sobre fundo: [texto, fundo, contraste mínimo]
const PARES = [['--tx', '--bg', 14], ['--tx', '--card', 14], ['--tx', '--soft', 14], ['--mut', '--bg', 7], ['--mut', '--card', 7], ['--mut', '--soft', 7],
  ['--mut2', '--bg', 4.5], ['--mut2', '--card', 4.5], ['--mut2', '--soft', 4.5], ['--acc', '--bg', 7], ['--acc', '--card', 7], ['--acc', '--accs', 6.5], ['--pfg', '--pbg', 9]];
const PARES_ALTO = [['--tx', '--card', 15], ['--mut', '--card', 12], ['--mut2', '--card', 7], ['--line', '--card', 4.5], ['--line3', '--card', 4.5]];

// ---- dentro da página
// cor já resolvida de cada token (o navegador calcula var(--x))
const lerTokens = (nomes) => {
  const d = document.createElement('i');
  document.body.appendChild(d);
  const o = {};
  for (const n of nomes) { d.style.color = ''; d.style.color = 'var(' + n + ')'; o[n] = getComputedStyle(d).color; }
  d.remove();
  return o;
};

// elementos visíveis com fundo, borda ou texto em cinza azulado (matiz de 195° a 265°, saturação até 25%). Fica de fora o que tem cor de dado
// escrita na própria marcação (--c, --fc, --fh ou cor no style): disciplina, evento, pasta, barra de gráfico.
const censo = () => {
  const cor = (s) => {
    let m = s.match(/^rgba?\(([^)]+)\)$/), r, g, b, a = 1;
    if (m) { const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number); [r, g, b] = p; if (p.length > 3) a = p[3]; }
    else if ((m = s.match(/^color\(srgb ([^)]+)\)$/))) { const p = m[1].split(/[\s/]+/).filter(Boolean).map(Number); r = p[0] * 255; g = p[1] * 255; b = p[2] * 255; if (p.length > 3) a = p[3]; }
    else return null;
    return { r, g, b, a };
  };
  const frio = (c) => {
    if (!c || c.a < 0.3) return false;
    const r = c.r / 255, g = c.g / 255, b = c.b / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (d < 0.02) return false;
    const s = d / (1 - Math.abs(2 * l - 1));
    const t = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    const h = (t * 60 + 360) % 360;
    return h >= 195 && h <= 265 && s <= 0.25;
  };
  const DADO = '[style*="--c:"],[style*="--fc:"],[style*="--fh:"],[style*="#"],[style*="hsl"],[style*="rgb"]';
  const out = new Map();
  const nota = (e, prop, v) => {
    const k = e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + ' ' + prop + ' ' + v;
    out.set(k, (out.get(k) || 0) + 1);
  };
  for (const e of document.querySelectorAll('body *')) {
    if (e.closest('svg') && e.tagName.toLowerCase() !== 'svg') continue;
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const cs = getComputedStyle(e);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
    if (e.closest(DADO)) continue;
    if (frio(cor(cs.backgroundColor))) nota(e, 'fundo', cs.backgroundColor);
    for (const l of ['Top', 'Right', 'Bottom', 'Left']) if (parseFloat(cs['border' + l + 'Width']) > 0 && cs['border' + l + 'Style'] !== 'none' && frio(cor(cs['border' + l + 'Color']))) { nota(e, 'borda', cs['border' + l + 'Color']); break; }
    const temTexto = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if ((temTexto || /^(input|select|textarea|button)$/i.test(e.tagName)) && frio(cor(cs.color))) nota(e, 'texto', cs.color);
  }
  return [...out.entries()].sort((a, b) => b[1] - a[1]);
};

// peças montadas fora de tela para ler o estilo que as regras do escuro dão a cada componente
const pecas = () => {
  const caixa = document.createElement('div');
  caixa.style.cssText = 'position:absolute;left:-9999px;top:0;width:300px';
  caixa.innerHTML = '<div class="ev" id="p-ev" style="--c:#808080"></div>'
    + '<div class="ev"><span class="fpill" id="p-evfp" style="--fc:#808080">x</span></div>'
    + '<span class="lzico" id="p-lz" style="--c:#808080"></span>'
    + '<span class="fpill" id="p-fp" style="--fc:#808080">x</span>'
    + '<span class="tag" id="p-tag" style="--c:#3366CC">x</span>'
    + '<span class="due" id="p-due">x</span>'
    + '<select id="p-sel"><option>a</option></select>'
    + '<svg class="pgm" id="p-pg" width="10" height="10"><path class="pgst" d="M0 0h5v5z"/></svg>'
    + '<div class="overlay" id="p-ov"></div><div class="trl-sc" id="p-trl"></div><div class="sb-scrim" id="p-sbs"></div>'
    + '<i id="p-ref" style="color:color-mix(in srgb,#3366CC 20%,var(--tx))">x</i>';
  document.body.appendChild(caixa);
  const g = (id) => document.getElementById(id);
  const fundo = (id) => getComputedStyle(g(id)).backgroundColor;
  const o = {
    ev: fundo('p-ev'), evFpill: fundo('p-evfp'), lzico: fundo('p-lz'), fpill: fundo('p-fp'),
    tagFundo: fundo('p-tag'), tagCor: getComputedStyle(g('p-tag')).color, tagRef: getComputedStyle(g('p-ref')).color,
    due: fundo('p-due'), selFundo: fundo('p-sel'), selCor: getComputedStyle(g('p-sel')).color,
    mascote: getComputedStyle(g('p-pg').querySelector('.pgst')).fill,
    veus: ['p-ov', 'p-trl', 'p-sbs'].map(fundo)
  };
  caixa.remove();
  return o;
};

// ---- arquivos (fora do navegador)
const ler = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
// "--nome:valor" de um trecho de CSS
const vars = (trecho) => { const o = {}; for (const m of trecho.matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)) o[m[1]] = m[2].trim(); return o; };

(async () => {
  const nav = await abrirNavegador();
  const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 1280, height: 800 } });
  await abrir(pg, SITE, { tema: 'dark' });
  const IR = (v) => pg.evaluate((id) => { ACT['tab-go']({ dataset: { v: id } }); }, v);

  // ------------------------------------------------ tokens do escuro
  const nomes = Object.keys(ESCURO).concat(['--topbg', '--acc', '--em', '--pbg', '--pfg', '--pbd']);
  const esc = await pg.evaluate(lerTokens, nomes);
  const erradosEscuro = Object.keys(ESCURO).filter((n) => esc[n] !== comoCss(ESCURO[n])).map((n) => n + ' = ' + esc[n] + ' (esperado ' + ESCURO[n] + ')');
  if (esc['--topbg'] !== TOPBG_ESCURO) erradosEscuro.push('--topbg = ' + esc['--topbg'] + ' (esperado ' + TOPBG_ESCURO + ')');
  R.ok('o tema escuro tem os 15 tokens do quadro aprovado (fundo #11100F, cartão #1A1816, linha #2B2724, texto #F2EDE8, apoio #B9B0A7…)', erradosEscuro.length === 0, erradosEscuro.join(' | '));
  const marcaErrada = Object.keys(MARCA).filter((n) => esc[n] !== comoCss(MARCA[n]));
  R.ok('o laranja e o pêssego da marca ficam como estavam no escuro', marcaErrada.length === 0, marcaErrada.map((n) => n + ' = ' + esc[n]).join(' | '));
  const frios = NEUTROS.filter((n) => !quente(canais(esc[n]))).map((n) => n + ' = ' + esc[n]);
  R.ok('todo neutro do escuro é quente: vermelho ≥ verde ≥ azul, com no máximo 20 de diferença entre os canais (nada azulado)', frios.length === 0, frios.join(' | '));

  // ------------------------------------------------ contraste
  const corDe = (mapa, n) => canais(mapa[n]);
  const fracos = PARES.filter(([t, f, min]) => contraste(corDe(esc, t), corDe(esc, f)) < min).map(([t, f, min]) => t + ' sobre ' + f + ' = ' + contraste(corDe(esc, t), corDe(esc, f)).toFixed(2) + ' (mín. ' + min + ')');
  R.ok('contraste do texto no escuro: --tx ≥ 14:1, --mut ≥ 7:1 (AAA), --mut2 e o laranja de apoio ≥ 4,5:1 (AA), sobre fundo, cartão e bloco suave', fracos.length === 0, fracos.join(' | '));
  await pg.evaluate(() => { document.documentElement.dataset.contrast = 'high'; });
  const alto = await pg.evaluate(lerTokens, ['--tx', '--mut', '--mut2', '--line', '--line3', '--card']);
  await pg.evaluate(() => { delete document.documentElement.dataset.contrast; });
  const fracosAlto = PARES_ALTO.filter(([t, f, min]) => contraste(corDe(alto, t), corDe(alto, f)) < min).map(([t, f, min]) => t + ' sobre ' + f + ' = ' + contraste(corDe(alto, t), corDe(alto, f)).toFixed(2) + ' (mín. ' + min + ')');
  R.ok('alto contraste no escuro: texto e linhas quentes e ainda mais fortes (texto ≥ 12:1, apoio ≥ 7:1, linhas ≥ 4,5:1)', fracosAlto.length === 0 && [...['--mut', '--mut2', '--line', '--line3']].every((n) => quente(corDe(alto, n))), fracosAlto.join(' | ') + ' ' + JSON.stringify(alto));

  // ------------------------------------------------ o claro não mudou
  await pg.evaluate(() => { S.prefs.theme = 'light'; applyLook(); });
  await pg.waitForTimeout(150);
  const clr = await pg.evaluate(lerTokens, Object.keys(CLARO));
  const claroMudou = Object.keys(CLARO).filter((n) => clr[n] !== comoCss(CLARO[n])).map((n) => n + ' = ' + clr[n] + ' (esperado ' + CLARO[n] + ')');
  const metaClaro = await pg.evaluate(() => document.getElementById('metaTheme').content);
  R.ok('o tema claro não mudou (11 tokens de superfície, linha e texto) e a barra do navegador no claro segue #FFF9F5', claroMudou.length === 0 && metaClaro.toUpperCase() === '#FFF9F5', claroMudou.join(' | ') + ' meta=' + metaClaro);
  await pg.evaluate(() => { S.prefs.theme = 'dark'; applyLook(); });
  await pg.waitForTimeout(150);

  // ------------------------------------------------ varredura das telas: nenhum cinza azulado fora de cor de dado
  const ids = await pg.evaluate(() => TABS.map((t) => t[0]));
  const achados = [];
  let elementos = 0;
  for (const id of ids) {
    await IR(id);
    await pg.waitForTimeout(280);
    elementos += await pg.evaluate(() => document.querySelectorAll('#main *').length);
    for (const [k, n] of await pg.evaluate(censo)) achados.push(id + ': ' + k + ' ×' + n);
  }
  R.ok('percorreu as ' + ids.length + ' abas do escuro (' + elementos + ' elementos na área principal)', ids.length >= 20 && elementos > 2000, ids.length + ' abas, ' + elementos + ' elementos');
  R.ok('as ' + ids.length + ' abas, no escuro: nenhum fundo, borda ou texto em cinza azulado (só cor de dado, escrita na própria marcação)', achados.length === 0, achados.slice(0, 6).join(' | ') + (achados.length > 6 ? ' … (+' + (achados.length - 6) + ')' : ''));

  // camadas que abrem por cima da tela
  await IR('painel');
  await pg.waitForTimeout(250);
  const camadas = [];
  const varrer = async (nome, abrirFn, fecharFn, seletor) => {
    await abrirFn();
    await pg.waitForTimeout(500);
    const aberta = await pg.evaluate((s) => { const e = document.querySelector(s); return !!e && e.getBoundingClientRect().width > 100; }, seletor);
    const lista = await pg.evaluate(censo);
    camadas.push({ nome, aberta, frios: lista.map(([k, n]) => k + ' ×' + n) });
    await fecharFn();
    await pg.waitForTimeout(250);
  };
  await varrer('Ctrl K', () => pg.keyboard.press('Control+k'), () => pg.keyboard.press('Escape'), '#gsq');
  await varrer('Trilha do dia', () => pg.evaluate(() => { ACT['trl-open']({ dataset: {} }); }), () => pg.evaluate(() => { ACT['trl-close']({ dataset: {} }); }), '.trl');
  await varrer('janela de vínculos', () => pg.evaluate(() => { openVerPicker(S.tasks[0]); }), () => pg.evaluate(() => { closeModal(); }), '#modal .sheet');
  await varrer('nova tarefa', () => pg.evaluate(() => { openTaskForm({}); }), () => pg.evaluate(() => { closeModal(); }), '#modal .sheet');
  R.ok('as camadas abriram de verdade (' + camadas.map((c) => c.nome).join(', ') + ')', camadas.every((c) => c.aberta), JSON.stringify(camadas.map((c) => [c.nome, c.aberta])));
  const friosCamadas = camadas.filter((c) => c.frios.length).map((c) => c.nome + ': ' + c.frios.slice(0, 3).join(', '));
  R.ok('busca Ctrl K, Trilha do dia e janelas (vínculos, nova tarefa) no escuro: nenhum cinza azulado', friosCamadas.length === 0, friosCamadas.join(' | '));

  // ------------------------------------------------ componentes que passaram a usar os tokens
  const p = await pg.evaluate(pecas);
  const token = (n) => esc[n];
  const derivadas = [['evento (.ev)', p.ev], ['pílula de assunto no evento', p.evFpill], ['ícone da estrela (.lzico)', p.lzico], ['pílula de assunto (.fpill)', p.fpill]];
  const frias = derivadas.filter(([, c]) => !quente(canais(c), 1)).map(([n, c]) => n + ' = ' + c);
  R.ok('o que mistura uma cor de dado com o cartão ou o fundo sai quente: com um dado cinza neutro, evento, pílula e estrela ficam vermelho ≥ verde ≥ azul', frias.length === 0, frias.join(' | '));
  R.ok('tag: sem fundo (o tema chapado usa só o texto) e a cor mistura a cor do dado com o texto do tema', p.tagFundo === 'rgba(0, 0, 0, 0)' && p.tagCor === p.tagRef, JSON.stringify({ fundo: p.tagFundo, cor: p.tagCor, ref: p.tagRef }));
  R.ok('prazo (.due) usa a cor de --line e a caixa de seleção usa --card com o texto de --tx', p.due === token('--line') && p.selFundo === token('--card') && p.selCor === token('--tx'), JSON.stringify({ due: p.due, sel: [p.selFundo, p.selCor] }));
  R.ok('os véus atrás de janela, da gaveta da Trilha e do menu do celular são preto puro (não o cinza azulado do claro)', p.veus.every((c) => /^rgba\(0, 0, 0, 0?\.\d+\)$/.test(c)), JSON.stringify(p.veus));
  R.ok('a haste do mascote (Pingado) usa o cinza de apoio --mut2', p.mascote === token('--mut2'), p.mascote + ' x ' + token('--mut2'));

  // ------------------------------------------------ barra do navegador
  const meta = await pg.evaluate(() => document.getElementById('metaTheme').content);
  R.ok('a barra do navegador no escuro tem a cor do fundo (#11100F), sem faixa de outra cor', meta.toUpperCase() === hex(canais(esc['--bg'])) && meta.toUpperCase() === '#11100F', meta + ' x ' + esc['--bg']);
  R.ok('nenhum erro de script durante a varredura', erros.length === 0, JSON.stringify(erros));
  await ctx.close();
  await nav.close();

  // ------------------------------------------------ widgets web (w/): mesma paleta do site
  const site = vars(ler('index.html').match(/html\[data-theme="dark"\]\{\s*color-scheme:dark;([\s\S]*?)\n\}/)[1]);
  const css = ler('w/widget.css');
  const blocos = [
    ['tema escolhido no app', (css.match(/:root\[data-theme="dark"\]\{([^}]*)\}/) || [])[1]],
    ['escuro automático do sistema', (css.match(/@media \(prefers-color-scheme:dark\)\{:root:not\(\[data-theme\]\)\{([^}]*)\}/) || [])[1]]
  ];
  const IGUAIS = ['--bg', '--soft', '--card', '--line', '--line2', '--line3', '--tx', '--mut', '--mut2', '--ink', '--accs'];
  const diferentes = [];
  for (const [nome, corpo] of blocos) {
    if (!corpo) { diferentes.push(nome + ': bloco não encontrado'); continue; }
    const w = vars(corpo);
    for (const n of IGUAIS) if ((w[n] || '').toUpperCase() !== (site[n] || '?').toUpperCase()) diferentes.push(nome + ' ' + n + ' = ' + w[n] + ' (site ' + site[n] + ')');
    if ((w['--due-bg'] || '').toUpperCase() !== site['--line'].toUpperCase()) diferentes.push(nome + ' --due-bg = ' + w['--due-bg'] + ' (site --line ' + site['--line'] + ')');
  }
  R.ok('widgets web (w/widget.css): os dois blocos escuros têm os mesmos neutros do site, e o fundo do prazo é o --line', diferentes.length === 0, diferentes.slice(0, 5).join(' | '));
  const rodape = [...css.matchAll(/\.ft a\{color:(#[0-9A-Fa-f]{6})\}/g)].map((m) => m[1].toUpperCase());
  const barras = [['w/widget.js', (ler('w/widget.js').match(/dark \? '(#[0-9A-Fa-f]{6})'/) || [])[1]]];
  for (const pasta of fs.readdirSync(path.join(RAIZ, 'w'), { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(RAIZ, 'w', d.name, 'index.html'))).map((d) => d.name)) {
    barras.push(['w/' + pasta + '/index.html', (ler('w/' + pasta + '/index.html').match(/<meta name="theme-color" content="(#[0-9A-Fa-f]{6})" media="\(prefers-color-scheme: dark\)">/) || [])[1]]);
  }
  const foraDoFundo = barras.filter(([, c]) => !c || c.toUpperCase() !== site['--bg'].toUpperCase()).map(([a, c]) => a + ' = ' + c);
  R.ok('widgets web: a cor da barra do navegador no escuro (' + barras.length + ' arquivos) e a do rodapé laranja são a do fundo do site (' + site['--bg'] + ')', barras.length >= 7 && foraDoFundo.length === 0 && rodape.length === 2 && rodape.every((c) => c === site['--bg'].toUpperCase()), foraDoFundo.join(' | ') + ' rodapé=' + rodape.join(','));

  process.exitCode = R.resumo() ? 1 : 0;
})().catch((e) => { console.error('ERRO', e); process.exit(1); });
