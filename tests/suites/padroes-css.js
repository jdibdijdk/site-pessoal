// Padrões do CSS (itens 13 a 20 do plano de limpeza). Não abre o navegador: lê o bloco <style> principal do index.html e confere que
//  1) raios de borda, sombras de elevação e tempos de transição vêm dos tokens do :root (--r-*, --sh-*, --t*);
//  2) z-index solto na página usa as camadas nomeadas (--z-*), em ordem crescente, e dentro de um componente só vale de -1 a 10;
//  3) os pontos de quebra (@media de largura) são só os da lista abaixo;
//  4) todo var(--r-*, --sh-*, --t*, --z-*, --fs-*) usado existe no :root (erro de digitação some sem avisar no CSS);
//  5) o tamanho do texto, em px, só vem da escala --fs-* (nada de font-size: 12.5px solto, nem no CSS nem no style="" do JS).
//  6) as variáveis do tema ficam numa só camada (um :root e no máximo dois blocos do tema escuro) e as cores fixas que se repetem
//     são variáveis --c-* (a cor que já tem nome não volta escrita à mão; a lista de cores soltas só pode diminuir).
//  7) higiene: nenhuma classe de seletor sem dono na marcação ou no JS, nenhum @keyframes ou variável --x sem uso, nenhuma
//     declaração sobrescrita por outra regra do mesmo seletor mais abaixo, e os números de seletores repetidos, de !important e de
//     style="" no JS só podem diminuir.
//  8) superfícies chapadas (PR 6 da reforma visual): barra lateral de cartão ou aviso de no máximo 3px (nunca 4 ou 5) e sombra de
//     elevação só em camada que flutua (menu, janela, balão, aviso, barra fixa) ou em bloco arrastado; cartão e linha levam borda de 1px.
//  9) abas num formato só (PR 7): faixa de abas é texto com sublinhado laranja, sem raio de borda, fundo nem moldura; só filtro é pílula.
// Se um teste falhar por um valor novo, use um token ou uma camada existente; se o valor novo for mesmo necessário, acrescente-o ao :root
// (e ao comentário "PONTOS DE QUEBRA", no caso de @media) junto com a mudança.
'use strict';
const fs = require('fs');
const path = require('path');
const { RAIZ, resultados } = require('../lib');

const R = resultados('Padrões do CSS');
const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
const fim = html.indexOf('</style>');
// sem comentários (cada um vira espaços do mesmo tamanho: as linhas continuam batendo)
const css = html.slice(0, fim).replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
const linha = (pos) => css.slice(0, pos).split('\n').length;
const uma = (lista, n) => lista.slice(0, n).join(' | ') + (lista.length > n ? ' … (+' + (lista.length - n) + ')' : '');

// declarações "propriedade: valor" (de qualquer regra, inclusive dentro de @media)
function declaracoes(prop) {
  const re = new RegExp('(?<![\\w-])' + prop + '\\s*:\\s*([^;}]+)', 'g');
  const out = [];
  for (let m; (m = re.exec(css));) out.push({ valor: m[1].replace(/\s*!important\s*$/, '').trim(), linha: linha(m.index) });
  return out;
}

// ---- tokens declarados no :root (a 1ª camada; o escuro só redeclara sombras)
const raizes = [...css.matchAll(/:root\s*\{([^}]*)\}/g)].map((m) => m[1]).join('\n');
const declarados = new Set([...raizes.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
const camadas = [...raizes.matchAll(/(--z-[\w-]+)\s*:\s*(\d+)/g)].map((m) => ({ nome: m[1], valor: +m[2] }));

// ---- 4) todo token da escala que é usado existe
const usados = new Map();
for (const m of css.matchAll(/var\(\s*(--(?:r|sh|t|z|ease)(?:-[\w-]+)?|--fs-\d+)\s*[,)]/g)) usados.set(m[1], (usados.get(m[1]) || 0) + 1); // --fs sozinho é a saturação das cores das disciplinas, outra coisa
const faltam = [...usados.keys()].filter((t) => !declarados.has(t));
R.ok('todo token de raio, sombra, tempo, camada e tamanho de texto usado está declarado no :root', faltam.length === 0, 'sem declaração: ' + faltam.join(', '));

// ---- 1) raios, sombras e transições
const SO_LITERAL = /^(0|50%|25%|1px|1\.5px|inherit)$/;
const raios = declaracoes('border-radius').filter((d) => d.valor.split(/\s+/).some((p) => !/^var\(--r-(xs|sm|md|lg|pill)\)$/.test(p) && !SO_LITERAL.test(p)));
R.ok('border-radius só usa --r-xs, --r-sm, --r-md, --r-lg, --r-pill (ou 0, 50%, 25%, 1px)', raios.length === 0, uma(raios.map((d) => 'linha ' + d.linha + ': ' + d.valor), 6));

// sombra com nome (uma var(--...) inteira, como --sh-1 ou as do vinil) vale; o que fica de fora são anéis, linhas, halos e brilhos escritos no lugar
const sombras = declaracoes('box-shadow').filter((d) => !/^(none|inherit|var\(--[\w-]+\))$/.test(d.valor));
const distintas = [...new Set(sombras.map((d) => d.valor))];
// o número só pode cair: sombra de elevação nova usa var(--sh-1), var(--sh-2) ou var(--sh-3)
const TETO_SOMBRAS_SOLTAS = 38;
R.ok('sombras escritas no lugar (fora de var(--...)) não passam de ' + TETO_SOMBRAS_SOLTAS + ' valores diferentes; hoje ' + distintas.length, distintas.length <= TETO_SOMBRAS_SOLTAS, 'sombra de elevação nova? use var(--sh-1), var(--sh-2) ou var(--sh-3). Últimas: ' + uma(sombras.slice(-4).map((d) => 'linha ' + d.linha + ': ' + d.valor.slice(0, 50)), 4));

const duracoes = [];
for (const d of declaracoes('transition')) for (const t of d.valor.match(/(?<![\w.-])\.?\d*\.?\d+m?s\b/g) || []) if (!['.9s', '0s'].includes(t)) duracoes.push('linha ' + d.linha + ': ' + t);
R.ok('transition só usa --t-fast, --t e --t-slow (a volta do anel do Pomodoro, .9s, é a exceção)', duracoes.length === 0, uma(duracoes, 6));

// ---- 2) camadas de z-index
const ordenadas = camadas.every((c, i) => !i || c.valor > camadas[i - 1].valor);
R.ok('as camadas --z-* estão declaradas em ordem crescente e sem valor repetido (' + camadas.length + ' camadas)', camadas.length >= 10 && ordenadas, camadas.map((c) => c.nome.slice(4) + '=' + c.valor).join(' '));
R.ok('as camadas começam acima de 10 (0 a 10 ficam para dentro dos componentes)', camadas.every((c) => c.valor > 10), '');
const zRuins = declaracoes('z-index').filter((d) => !(/^var\(--z-[\w-]+\)$/.test(d.valor) || /^(auto|-1|\d|10)$/.test(d.valor)));
R.ok('z-index é uma camada (--z-*) ou um valor local de -1 a 10', zRuins.length === 0, uma(zRuins.map((d) => 'linha ' + d.linha + ': ' + d.valor), 6));
const zSemUso = camadas.filter((c) => !usados.has(c.nome)).map((c) => c.nome);
R.ok('toda camada declarada é usada em algum lugar', zSemUso.length === 0, 'sem uso: ' + zSemUso.join(', '));

// ---- 3) pontos de quebra
const MAX = new Set([480, 600, 760, 900, 1100]);
const MIN = new Set([761, 1000]);
const ruins = [];
const contagem = {};
for (const m of css.matchAll(/@media\s*([^{]+)\{/g)) {
  const cond = m[1].replace(/\s+/g, ' ').trim();
  const maxs = [...cond.matchAll(/max-width\s*:\s*(\d+)px/g)].map((x) => +x[1]);
  const mins = [...cond.matchAll(/min-width\s*:\s*(\d+)px/g)].map((x) => +x[1]);
  const abasSemTexto = mins.length === 1 && mins[0] === 761 && maxs.length === 1 && maxs[0] === 1500; // as abas só ficam com ícone entre 761 e 1500
  for (const n of maxs) { contagem['≤' + n] = (contagem['≤' + n] || 0) + 1; if (!MAX.has(n) && !abasSemTexto) ruins.push('linha ' + linha(m.index) + ': max-width:' + n + 'px'); }
  for (const n of mins) { contagem['≥' + n] = (contagem['≥' + n] || 0) + 1; if (!MIN.has(n)) ruins.push('linha ' + linha(m.index) + ': min-width:' + n + 'px'); }
}
R.ok('@media de largura só usa 480, 600, 760 (761), 900, 1100 e 1000 (e 761 a 1500 nas abas)', ruins.length === 0, uma(ruins, 6));
console.log('pontos de quebra em uso: ' + Object.entries(contagem).sort().map(([k, v]) => k + ' ×' + v).join(', '));
R.ok('o comentário "PONTOS DE QUEBRA" está no começo do CSS', /PONTOS DE QUEBRA/.test(html.slice(0, fim)), '');

// ---- 5) escala tipográfica
const escala = [...raizes.matchAll(/(--fs-(\d+))\s*:\s*([\d.]+)px/g)].map((m) => ({ nome: m[1], n: +m[2], px: +m[3] }));
R.ok('os degraus --fs-N valem N px e estão em ordem crescente (' + escala.length + ' degraus)', escala.length >= 10 && escala.every((e, i) => e.n === e.px && (!i || e.n > escala[i - 1].n)), escala.map((e) => e.nome + '=' + e.px).join(' '));
// o style="" escrito no JS também conta: confere o arquivo inteiro (os pop-ups de impressão usam pt e vw)
const fsSoltos = [];
for (const m of html.matchAll(/font-size\s*:\s*([\d.]+)px/g)) fsSoltos.push('linha ' + html.slice(0, m.index).split('\n').length + ': ' + m[1] + 'px');
R.ok('font-size em px só vem de var(--fs-N): nada de 12.5px ou 17px solto, no CSS ou no JS', fsSoltos.length === 0, uma(fsSoltos, 6));
const fsUsados = new Set([...html.matchAll(/var\(\s*(--fs-\d+)\s*[,)]/g)].map((m) => m[1]));
const fsSemUso = escala.filter((e) => !fsUsados.has(e.nome)).map((e) => e.nome);
R.ok('todo degrau da escala é usado em algum lugar (degrau sem uso sai do :root)', fsSemUso.length === 0, 'sem uso: ' + fsSemUso.join(', '));
const fsFaltam = [...fsUsados].filter((n) => !escala.some((e) => e.nome === n));
R.ok('todo var(--fs-N) usado no CSS e no JS existe na escala', fsFaltam.length === 0, 'sem declaração: ' + fsFaltam.join(', '));

// ---- 6) uma só camada de variáveis e cores fixas (item 19)
const nRaizes = [...css.matchAll(/:root\s*\{/g)].length;
R.ok('o CSS tem um único bloco :root (variável nova entra nele, não num :root novo)', nRaizes === 1, nRaizes + ' blocos :root');
const blocosEscuros = [...css.matchAll(/html\[data-theme="dark"\]\s*\{([^}]*)\}/g)].filter((m) => m[1].split(';').filter((x) => x.trim()).every((x) => /^\s*(--[\w-]+|color-scheme)\s*:/.test(x)));
R.ok('o tema escuro redeclara variáveis em no máximo 2 blocos (o geral e o que vale só na tela)', blocosEscuros.length >= 1 && blocosEscuros.length <= 2, blocosEscuros.length + ' blocos, nas linhas ' + blocosEscuros.map((m) => linha(m.index)).join(', '));

const paleta = [...raizes.matchAll(/(--c-[\w-]+)\s*:\s*(#[0-9A-Fa-f]{6})\s*;/g)].map((m) => ({ nome: m[1], hex: m[2].toUpperCase() }));
const cUsados = new Map();
for (const m of css.matchAll(/var\(\s*(--c-[\w-]+)\s*[,)]/g)) cUsados.set(m[1], (cUsados.get(m[1]) || 0) + 1);
R.ok('as cores fixas --c-* são hex de 6 dígitos, sem repetir a mesma cor (' + paleta.length + ' cores)', paleta.length >= 20 && new Set(paleta.map((p) => p.hex)).size === paleta.length, paleta.length + ' cores, ' + new Set(paleta.map((p) => p.hex)).size + ' distintas');
const cSemUso = paleta.filter((p) => !cUsados.has(p.nome)).map((p) => p.nome);
R.ok('toda cor --c-* declarada é usada em alguma regra (cor sem uso sai do :root)', cSemUso.length === 0, 'sem uso: ' + cSemUso.join(', '));
const cFaltam = [...cUsados.keys()].filter((n) => !paleta.some((p) => p.nome === n));
R.ok('todo var(--c-*) usado está declarado no :root', cFaltam.length === 0, 'sem declaração: ' + cFaltam.join(', '));

// cores escritas no lugar, nas regras (fora das variáveis, das máscaras, dos transparentes e do valor de reserva de var(--x, #hex))
const soltas = new Map();
const comNome = [];
for (const d of css.matchAll(/(?<![\w-])([a-z][a-z-]*)\s*:\s*([^;{}]+)/g)) {
  if (/mask|^content$/.test(d[1])) continue;
  for (const h of d[2].matchAll(/#([0-9a-fA-F]{3,8})\b/g)) {
    if (/var\(--[\w-]+\s*,\s*$/.test(d[2].slice(0, h.index))) continue;
    let x = h[1].toUpperCase();
    if (x.length <= 4) x = x.split('').map((c) => c + c).join('');
    if (x.length === 8 && x.endsWith('00')) continue;
    const cor = '#' + x;
    const nome = paleta.find((p) => p.hex === cor);
    if (nome) comNome.push('linha ' + linha(d.index) + ': ' + cor + ' é ' + nome.nome);
    else soltas.set(cor, (soltas.get(cor) || 0) + 1);
  }
}
R.ok('a cor que já tem variável --c-* usa a variável (nada de #C62F2F escrito à mão)', comNome.length === 0, uma(comNome, 6));
// o número só pode cair: cor de dado (disciplina, evento, mídia, gráfico) fica na regra do componente, cor de estado vira --c-*
const TETO_CORES_SOLTAS = 182;
R.ok('cores escritas no lugar, nas regras, não passam de ' + TETO_CORES_SOLTAS + ' valores diferentes; hoje ' + soltas.size, soltas.size <= TETO_CORES_SOLTAS, 'cor nova: use uma variável --c-* (ou var(--acc), --em…); para baixar este limite, troque cores soltas por variáveis');

// ---- 7) higiene do CSS (item 20): nada morto, e o que é repetido, forçado ou escrito no lugar só pode diminuir
// Leitura simples das regras do bloco <style>: contexto (@media…), seletor, declarações e linha. @keyframes e @font-face ficam à parte.
function lerRegras(src, ctx, base, saida) {
  const n = src.length;
  let i = 0;
  while (i < n) {
    while (i < n && /\s/.test(src[i])) i++;
    if (i >= n) break;
    const ini = i;
    let j = i, prof = 0, asp = null;
    for (; j < n; j++) {
      const c = src[j];
      if (asp) { if (c === '\\') j++; else if (c === asp) asp = null; }
      else if (c === '"' || c === "'") asp = c;
      else if (c === '(' || c === '[') prof++;
      else if (c === ')' || c === ']') prof--;
      else if (!prof && (c === '{' || c === ';' || c === '}')) break;
    }
    if (j >= n || src[j] === '}') break;
    if (src[j] === ';') { i = j + 1; continue; }
    let k = j + 1, nivel = 1;
    asp = null;
    for (; k < n && nivel; k++) {
      const c = src[k];
      if (asp) { if (c === '\\') k++; else if (c === asp) asp = null; }
      else if (c === '"' || c === "'") asp = c;
      else if (c === '{') nivel++;
      else if (c === '}') nivel--;
    }
    const pre = src.slice(ini, j).trim().replace(/\s+/g, ' ');
    const corpo = src.slice(j + 1, k - 1);
    if (pre.startsWith('@')) {
      const nome = pre.split(' ')[0].toLowerCase();
      if (/^@(media|supports|container|layer)$/.test(nome)) lerRegras(corpo, ctx + '|' + pre, base + j + 1, saida);
      else if (/keyframes/.test(nome)) saida.keyframes.push({ nome: pre.split(' ').slice(1).join(' '), pos: base + ini });
    } else saida.regras.push({ ctx, sel: pre, decls: declsDe(corpo), pos: base + ini });
    i = k;
  }
  return saida;
}
// declarações "propriedade: valor [!important]" de um corpo de regra (o ; dentro de aspas e parênteses não separa)
function declsDe(corpo) {
  const out = [];
  let ini = 0, prof = 0, asp = null;
  const fecha = (fim) => {
    const txt = corpo.slice(ini, fim).trim();
    const m = /^([-\w]+)\s*:\s*([\s\S]*)$/.exec(txt);
    if (m) out.push({ prop: m[1].toLowerCase(), valor: m[2].replace(/\s*!\s*important\s*$/i, '').trim(), imp: /!\s*important\s*$/i.test(m[2]) });
  };
  for (let j = 0; j < corpo.length; j++) {
    const c = corpo[j];
    if (asp) { if (c === '\\') j++; else if (c === asp) asp = null; }
    else if (c === '"' || c === "'") asp = c;
    else if (c === '(') prof++;
    else if (c === ')') prof--;
    else if (c === ';' && !prof) { fecha(j); ini = j + 1; }
  }
  fecha(corpo.length);
  return out;
}
const partesDeLista = (sel) => {
  const out = [];
  let ini = 0, prof = 0;
  for (let j = 0; j < sel.length; j++) {
    const c = sel[j];
    if (c === '(' || c === '[') prof++;
    else if (c === ')' || c === ']') prof--;
    else if (c === ',' && !prof) { out.push(sel.slice(ini, j).trim()); ini = j + 1; }
  }
  out.push(sel.slice(ini).trim());
  return out.filter(Boolean);
};
const lidas = lerRegras(css, '', 0, { regras: [], keyframes: [] });
const regras = lidas.regras;

// repetidos: o mesmo seletor, no mesmo @media, em mais de uma regra (camadas que se sobrepõem: a de baixo vence)
const grupos = new Map();
for (const r of regras) { const k = r.ctx + ' ' + r.sel; (grupos.get(k) || grupos.set(k, []).get(k)).push(r); }
const repetidos = [...grupos.entries()].filter(([, l]) => l.length > 1);
// o número só pode cair: ao mexer numa regra que já existe, edite-a em vez de acrescentar outra com o mesmo seletor mais abaixo
const TETO_SELETORES_REPETIDOS = 124;
R.ok('seletores repetidos (mesmo seletor e mesmo @media em mais de uma regra) não passam de ' + TETO_SELETORES_REPETIDOS + ' grupos; hoje ' + repetidos.length, repetidos.length <= TETO_SELETORES_REPETIDOS, 'seletor repetido nas linhas: ' + uma(repetidos.slice(-4).map(([k, l]) => l.map((r) => linha(r.pos)).join('/') + ' ' + k.replace(/^.*?\s/, '').slice(0, 40)), 4));

// declaração que uma regra mais abaixo, com o mesmo seletor e o mesmo @media, sempre sobrescreve: não tem efeito nenhum
// (ficam de fora !important só na de cima, valores novos que podem ser a reserva de um navegador antigo e propriedade repetida na mesma regra)
const MODERNO = /color-mix\(|clamp\(|\bmin\(|\bmax\(|env\(|\d*d?[sl]?vh\b|\d(dvh|svh|lvh|dvw|svw|lvw|vmin|vmax|cqw|cqh|cqi|cqb)|oklch|oklab|light-dark|subgrid|aspect-ratio|inset|\bgap\b|backdrop-filter|conic-gradient|anchor|calc-size|field-sizing|text-wrap|content-visibility|scrollbar|accent-color|color-scheme|overscroll|\btranslate\b|\brotate\b|\bscale\b|container|@starting-style|view-transition|has\(/i;
const mortasDecl = [];
for (const [, lista] of repetidos) {
  for (let a = 0; a < lista.length - 1; a++) {
    const vezes = {};
    for (const d of lista[a].decls) vezes[d.prop] = (vezes[d.prop] || 0) + 1;
    for (const d of lista[a].decls) {
      if (vezes[d.prop] > 1 || MODERNO.test(d.valor) || MODERNO.test(d.prop)) continue;
      for (const depois of lista.slice(a + 1)) {
        const iguais = depois.decls.filter((x) => x.prop === d.prop);
        if (iguais.length !== 1 || (d.imp && !iguais[0].imp) || MODERNO.test(iguais[0].valor)) continue;
        mortasDecl.push('linha ' + linha(lista[a].pos) + ' ' + lista[a].sel.slice(0, 30) + ' { ' + d.prop + ' } vale a da linha ' + linha(depois.pos));
        break;
      }
    }
  }
}
R.ok('nenhuma declaração fica sobrescrita por outra regra do mesmo seletor mais abaixo (apague a de cima)', mortasDecl.length === 0, uma(mortasDecl, 5));

// classes: todo .nome de um seletor existe na marcação ou no JS (ou é montado lá, como 'fx-'+tipo). O que está só em :not() e :is() não conta.
const restoDoArquivo = html.slice(0, html.indexOf('<style>')) + html.slice(fim);
const palavras = new Set(restoDoArquivo.match(/[A-Za-z_][\w-]*/g));
const lits = new Set([...restoDoArquivo.matchAll(/['"`]([^'"`\n]{1,40})['"`]/g)].map((m) => m[1]));
const prefixos = new Set([...lits].filter((l) => /^[A-Za-z][\w-]*[-_]$/.test(l)));
const sufixos = new Set([...lits].filter((l) => /^[-_][\w-]+$/.test(l)));
for (const m of restoDoArquivo.matchAll(/(?<![\w-])([A-Za-z]\w*[-_])(?=['"`]\s*\+|\$\{)/g)) prefixos.add(m[1]);
for (const m of restoDoArquivo.matchAll(/class(?:Name)?\s*=\s*\\?["'][^"']*?\b([A-Za-z]\w*[-_])(?:["']|\$\{|\\?["']\s*\+)/g)) prefixos.add(m[1]);
for (const m of restoDoArquivo.matchAll(/(?:\+\s*['"`]|\})([-_][\w-]+)/g)) sufixos.add(m[1]);
const colaDepois = new Set([...restoDoArquivo.matchAll(/\$\{[^}]{1,60}\}([A-Za-z][\w-]{1,20})/g)].map((m) => m[1]));
const colaAntes = new Set([...restoDoArquivo.matchAll(/([A-Za-z][\w-]{0,20})\$\{[^}]{1,60}\}/g)].map((m) => m[1]));
function semFuncionais(s) { // tira os argumentos de :not( :is( :where( :has(
  let out = '';
  for (let i = 0; i < s.length;) {
    const m = /^:(not|is|where|has|matches)\(/i.exec(s.slice(i));
    if (!m) { out += s[i++]; continue; }
    let prof = 0, j = i + m[0].length - 1;
    for (; j < s.length; j++) { if (s[j] === '(') prof++; else if (s[j] === ')' && !--prof) break; }
    out += ' ';
    i = j + 1;
  }
  return out;
}
// pedaço colado a uma soma ou a ${…}: 'ncimgs n'+k, 'nar'+n, `lv${x}` → o nome é o pedaço mais um número (ou um pedaço de 3 letras ou mais)
const pedacos = new Set();
for (const m of restoDoArquivo.matchAll(/(['"`])((?:(?!\1)[^\\\n]|\\.){0,60})\1\s*\+/g)) { const t = m[2].split(/[\s"'<>=;(),]+/).pop(); if (/^[A-Za-z][\w-]*$/.test(t || '')) pedacos.add(t); }
for (const m of restoDoArquivo.matchAll(/([A-Za-z][\w-]*)\$\{/g)) pedacos.add(m[1]);
for (const m of restoDoArquivo.matchAll(/class(?:Name)?\s*=\s*\\?["']([^"'<>]*?)(?:["']\s*\+|\$\{)/g)) { const t = m[1].split(' ').pop(); if (t) pedacos.add(t); }
for (const m of restoDoArquivo.matchAll(/classList\.(?:add|toggle|remove|replace)\(\s*['"`]([^'"`]*)['"`]\s*\+/g)) { const t = m[1].split(' ').pop(); if (t) pedacos.add(t); }
const classeViva = (c) => palavras.has(c) || [...prefixos].some((p) => c.startsWith(p) && c.length > p.length) || [...sufixos].some((p) => c.endsWith(p) && c.length > p.length)
  || [...colaDepois].some((p) => c.endsWith(p) && c.length > p.length) || [...colaAntes].some((p) => c.startsWith(p) && c.length > p.length)
  || [...pedacos].some((p) => c.startsWith(p) && c.length > p.length && (/^\d{1,3}$/.test(c.slice(p.length)) || p.length >= 3));
const classesMortas = new Map();
for (const r of regras) {
  for (const parte of partesDeLista(r.sel)) {
    for (const m of semFuncionais(parte).replace(/\[[^\]]*\]/g, '').matchAll(/\.(-?[A-Za-z_][\w-]*)/g)) {
      if (!classeViva(m[1]) && !classesMortas.has(m[1])) classesMortas.set(m[1], linha(r.pos));
    }
  }
}
R.ok('toda classe usada num seletor do CSS existe na marcação ou no JS (classe que ninguém cria: apague a regra)', classesMortas.size === 0, uma([...classesMortas].map(([c, l]) => '.' + c + ' (linha ' + l + ')'), 8));

// @keyframes e variáveis --x: se ninguém usa, saem
const semAnimacao = lidas.keyframes.filter((k) => !new RegExp('(?<![\\w-])' + k.nome.replace(/[^\w-]/g, '') + '(?![\\w-])').test(css.replace(/@(-webkit-)?keyframes\s+[\w-]+/g, '')) && !palavras.has(k.nome));
R.ok('todo @keyframes é usado por alguma animação', semAnimacao.length === 0, uma(semAnimacao.map((k) => k.nome + ' (linha ' + linha(k.pos) + ')'), 8));
const lidasVar = new Set([...css.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]));
const nomesNoResto = new Set(restoDoArquivo.match(/--[\w-]+/g));
const varsSemUso = [...new Set(regras.flatMap((r) => r.decls.filter((d) => d.prop.startsWith('--')).map((d) => d.prop)))].filter((v) => !lidasVar.has(v) && !nomesNoResto.has(v));
R.ok('toda variável --x declarada é lida em algum lugar (var(--x) no CSS ou o nome no JS)', varsSemUso.length === 0, 'sem uso: ' + varsSemUso.join(', '));

// !important e style="" escrito no JS: o número só pode cair (!important vence qualquer regra e dificulta o próximo ajuste)
const nImportant = regras.reduce((s, r) => s + r.decls.filter((d) => d.imp).length, 0);
const TETO_IMPORTANT = 72;
R.ok('declarações com !important não passam de ' + TETO_IMPORTANT + '; hoje ' + nImportant + ' (impressão, movimento reduzido, [hidden] e o que vence style="" são os usos certos)', nImportant <= TETO_IMPORTANT, 'prefira um seletor mais específico a um !important novo');
const nInline = (restoDoArquivo.match(/style=\\?"/g) || []).length;
const TETO_STYLE_INLINE = 705;
R.ok('style="" escrito na marcação e no JS não passa de ' + TETO_STYLE_INLINE + ' usos; hoje ' + nInline, nInline <= TETO_STYLE_INLINE, 'estilo novo vai para uma classe no CSS; style="" só para valor que muda (cor de dado, largura, posição)');

// ---- 8) superfícies chapadas: barra lateral de no máximo 3px e sombra só no que flutua
// barra lateral: border-left / border-right (ou -width) de 4px ou mais, e faixa desenhada por degradê ("left center/4px 100%")
const espessas = [];
for (const r of regras) {
  for (const d of r.decls) {
    if (/^border-(left|right)(-width)?$/.test(d.prop)) {
      const m = /(^|\s)(\d+(?:\.\d+)?)px/.exec(d.valor);
      if (m && Number(m[2]) >= 4) espessas.push(r.sel.slice(0, 50) + ' { ' + d.prop + ':' + d.valor.slice(0, 24) + ' } (linha ' + linha(r.pos) + ')');
    } else if (d.prop === 'background' || d.prop === 'background-size') {
      for (const m of d.valor.matchAll(/(?:left|right)[\w\s%-]*\/\s*(\d+(?:\.\d+)?)px\s+100%/g)) if (Number(m[1]) >= 4) espessas.push(r.sel.slice(0, 50) + ' { faixa de ' + m[1] + 'px por degradê } (linha ' + linha(r.pos) + ')');
    }
  }
}
R.ok('barra lateral de cartão, linha ou aviso tem no máximo 3px (nunca 4 ou 5); a borda de volta é de 1px', espessas.length === 0, 'use border-left:3px solid var(--c). Barras grossas: ' + uma(espessas, 6));

// sombra de elevação (var(--sh-1/2/3)): só em camada que flutua. Vale se a mesma regra posiciona o bloco (fixed, absolute, sticky) ou se o
// seletor está nesta lista curta de exceções: o que sobe enquanto se passa o mouse ou se arrasta (bloco da grade), barras e botões
// que flutuam sobre o conteúdo no celular e a folha de uma página desenhada. Cartão e linha NÃO entram: borda de 1px, sem sombra.
const FLUTUA = [
  /^\.ev(\.|:|$)/, /^\.wgrid \.ev\.gpress$/,          // bloco da grade levantado (passar o mouse, arrastar, redimensionar, segurar)
  /^\.ntb$/, /^\.ntoc-fab$/,                          // barra de formatação e botão do índice flutuantes das notas no celular
  /^\.sb$/,                                           // gaveta do menu no celular
  /^\.sheet$/,                                        // janela: quem posiciona é o fundo (.overlay), não a folha
  /^\.ncrmenu$/,                                      // menu das notas: a posição vem da regra base .ncr…
  /^\.inkpage$/                                       // folha do caderno desenhado
];
const semFlutuar = [], usadas = new Set();
for (const r of regras) {
  if (/@media\s+print/.test(r.ctx)) continue;
  const sh = r.decls.find((d) => d.prop === 'box-shadow' && /^var\(--sh-[123]\)$/.test(d.valor));
  if (!sh) continue;
  const pos = r.decls.find((d) => d.prop === 'position');
  if (pos && /^(fixed|absolute|sticky)$/.test(pos.valor)) continue;
  const fora = partesDeLista(r.sel).filter((s2) => { const ok = FLUTUA.find((re) => re.test(s2.replace(/\s+/g, ' ').trim())); if (ok) usadas.add(ok); return !ok; });
  if (fora.length) semFlutuar.push(fora.join(', ').slice(0, 50) + ' (linha ' + linha(r.pos) + ')');
}
const sobrando = FLUTUA.filter((re) => !usadas.has(re)).map(String);
R.ok('cada exceção de FLUTUA ainda tem uma regra com sombra (exceção sem uso sai da lista)', sobrando.length === 0, 'tire de FLUTUA: ' + sobrando.join(' ; '));
R.ok('sombra de elevação só em camada que flutua (menu, janela, balão, aviso, barra fixa) ou bloco arrastado; cartão e linha usam só a borda de 1px', semFlutuar.length === 0, 'tire o box-shadow de ' + uma(semFlutuar, 8) + '; se for mesmo uma camada flutuante, posicione-a (fixed/absolute) ou acrescente o seletor a FLUTUA');

// ---- 9) abas num formato só: texto com sublinhado, nunca pílula nem cartão
// As faixas de abas (.seg, .vptabs, .icotabs, .sesstab, .vn-abas) não levam raio de borda, fundo nem moldura nas regras do botão, da aba ativa
// e do passar o mouse. Quem filtra em vez de navegar (Todas, Alta, Média, Baixa) continua pílula: é .chip, fora desta lista.
const SELETOR_ABA = /^\.(seg|vptabs|icotabs)( button)?(\.on|:hover)?$|^\.sesstab( button)?(:first-child)?(\.on( button)?(:first-child)?)?(:hover)?$|^\.vn-abas( button| \[aria-current\])?$/;
const emPilula = [];
for (const r of regras) {
  for (const s2 of partesDeLista(r.sel)) {
    if (!SELETOR_ABA.test(s2.replace(/\s+/g, ' ').trim())) continue;
    for (const d of r.decls) {
      const v = d.valor;
      if ((d.prop === 'border-radius' && !/^0(px)?$/.test(v)) || ((d.prop === 'background' || d.prop === 'background-color') && !/^(none|transparent)$/.test(v)) || (d.prop === 'border' && !/^(0|none)\b/.test(v))) emPilula.push(s2.slice(0, 40) + ' { ' + d.prop + ':' + v.slice(0, 24) + ' } (linha ' + linha(r.pos) + ')');
    }
  }
}
R.ok('as faixas de abas são texto com sublinhado: sem raio de borda, fundo nem moldura (só filtro é pílula)', emPilula.length === 0, 'aba em pílula: ' + uma(emPilula, 6) + '; o destaque da aba ativa é o sublinhado laranja (::after), não o fundo');

// ---- 10) modo escuro quente: nenhum cinza azulado escrito no lugar numa regra do tema escuro
// Superfície, linha e texto do escuro vêm dos tokens (--bg, --soft, --card, --line, --tx, --mut…), um preto levemente quente que conversa com o
// laranja da marca e com o off-white do tema claro. Um cinza frio (matiz de azul, pouca saturação) escrito à mão numa regra do escuro traz de volta
// um bloco azulado no meio do tema quente. Cor de dado (disciplina, evento, mídia, gráfico: azul, verde e roxo saturados) fica de fora da conta.
const matizDe = (h) => {
  if (h.length <= 4) h = h.split('').map((c) => c + c).join('');
  const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2;
  if (!d) return null; // cinza puro, sem matiz
  const t = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (t * 60 + 360) % 360, s: d / (1 - Math.abs(2 * l - 1)) };
};
const friosNoEscuro = [];
for (const r of regras) {
  if (!/\[data-theme="dark"\]/.test(r.sel)) continue;
  for (const d of r.decls) {
    for (const m of d.valor.matchAll(/#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/g)) {
      const c = matizDe(m[1]);
      if (c && c.h >= 195 && c.h <= 265 && c.s <= 0.25) friosNoEscuro.push('#' + m[1].toUpperCase() + ' em ' + r.sel.replace(/html\[data-theme="dark"\]\s*/g, '').slice(0, 34) + ' (linha ' + linha(r.pos) + ')');
    }
  }
}
R.ok('o tema escuro não escreve cinza azulado no lugar: superfície, linha e texto usam var(--bg|soft|card|line|tx|mut…)', friosNoEscuro.length === 0, 'troque por um token: ' + uma(friosNoEscuro, 6) + '; cor de dado saturada (azul, verde, roxo) não é flagrada');
// a paleta fria antiga (os 15 tokens do escuro e os cinzas que a copiavam) não volta, nem no JS da cor da barra do navegador
const RETIRADAS = ['#0F1218', '#181C25', '#171B24', '#242936', '#1E2330', '#323949', '#E8EBF3', '#A4ACBD', '#7C8599', '#14161B', '#33211A', '#2A1A12', '#1B2A23', '#0F1115', '#1A1D25', '#262A34', '#F5F5F7'];
const textoTodo = html.toUpperCase();
const voltaram = RETIRADAS.filter((h) => textoTodo.includes(h));
R.ok('a paleta fria antiga do escuro não aparece mais em lugar nenhum do index.html (CSS, JS e cor da barra do navegador)', voltaram.length === 0, 'voltou: ' + voltaram.join(', ') + '; use o token do escuro (--bg, --card, --line, --tx, --mut…)');

R.resumo();
