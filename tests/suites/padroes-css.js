// Padrões do CSS (itens 13 a 19 do plano de limpeza). Não abre o navegador: lê o bloco <style> principal do index.html e confere que
//  1) raios de borda, sombras de elevação e tempos de transição vêm dos tokens do :root (--r-*, --sh-*, --t*);
//  2) z-index solto na página usa as camadas nomeadas (--z-*), em ordem crescente, e dentro de um componente só vale de -1 a 10;
//  3) os pontos de quebra (@media de largura) são só os da lista abaixo;
//  4) todo var(--r-*, --sh-*, --t*, --z-*, --fs-*) usado existe no :root (erro de digitação some sem avisar no CSS);
//  5) o tamanho do texto, em px, só vem da escala --fs-* (nada de font-size: 12.5px solto, nem no CSS nem no style="" do JS).
//  6) as variáveis do tema ficam numa só camada (um :root e no máximo dois blocos do tema escuro) e as cores fixas que se repetem
//     são variáveis --c-* (a cor que já tem nome não volta escrita à mão; a lista de cores soltas só pode diminuir).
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
const TETO_CORES_SOLTAS = 216;
R.ok('cores escritas no lugar, nas regras, não passam de ' + TETO_CORES_SOLTAS + ' valores diferentes; hoje ' + soltas.size, soltas.size <= TETO_CORES_SOLTAS, 'cor nova: use uma variável --c-* (ou var(--acc), --em…); para baixar este limite, troque cores soltas por variáveis');

R.resumo();
