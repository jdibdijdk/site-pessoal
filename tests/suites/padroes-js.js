// Padrões do JS (itens 21, 22, 23 e 26 do plano de limpeza). Não abre o navegador: lê o script do index.html e confere que
//  1) todo cabeçalho de janela com título e botão de fechar vem de modalHead() (nada de <div class="fh"><h2> escrito à mão);
//  2) todo estado vazio vem de emptyState() (nada de <div class="empty"> escrito à mão);
//  3) só o objeto LS lê e grava no localStorage (a única exceção é a leitura do tema no <head>, que roda antes de o script carregar);
//  4) todo texto de aviso (toast, toastUndo, avisa) vem do catálogo MSG, que tem um só tom de voz (ponto final, sem exclamação,
//     aspas curvas, falha em primeira pessoa) e nenhuma mensagem sem uso.
// Se um teste falhar, use a função existente em vez de escrever o trecho de novo; cabeçalho com outra estrutura (subtítulo, vários
// botões, ícone) pode continuar escrito à mão, desde que não comece com <div class="fh"><h2>. Aviso novo: escreva a frase em MSG
// (texto fixo = string; com partes que mudam = função) e chame toast(MSG.nome).
'use strict';
const fs = require('fs');
const path = require('path');
const { RAIZ, resultados } = require('../lib');

const R = resultados('Padrões do JS');
const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
// o script principal é o maior <script> sem atributos
let ini = 0, fim = 0;
for (let p = html.indexOf('<script>'); p >= 0;) {
  const a = p + 8, b = html.indexOf('</script>', a);
  if (b < 0) break;
  if (b - a > fim - ini) { ini = a; fim = b; }
  p = html.indexOf('<script>', b);
}
const js = html.slice(ini, fim);
const linhaDe = (texto, pos) => texto.slice(0, pos).split('\n').length;
const uma = (lista, n) => lista.slice(0, n).join(' | ') + (lista.length > n ? ' … (+' + (lista.length - n) + ')' : '');
R.ok('o script principal foi achado (mais de 1 MB)', js.length > 1000000, js.length);

// ---- 1) modalHead
const defMH = js.indexOf('function modalHead(');
const cabecalhos = [...js.matchAll(/<div class=\\?"fh\\?"><h2>/g)];
const foraMH = cabecalhos.filter((m) => !(defMH >= 0 && m.index > defMH && m.index < defMH + 600));
R.ok('modalHead(titulo, acao, rotulo) existe e escreve o cabeçalho padrão', defMH >= 0 && cabecalhos.length - foraMH.length === 1);
R.ok('nenhum cabeçalho padrão de janela escrito à mão (use modalHead)', foraMH.length === 0, 'linhas: ' + uma(foraMH.map((m) => linhaDe(js, m.index)), 8));
const usosMH = (js.match(/modalHead\(/g) || []).length - 1;
R.ok('modalHead é usado nas janelas (mais de 100 usos; hoje ' + usosMH + ')', usosMH > 100);

// ---- 2) emptyState
const defES = js.indexOf('function emptyState(');
const vazios = [...js.matchAll(/class=\\?"empty(?![\w-])/g)];
const foraES = vazios.filter((m) => !(defES >= 0 && m.index > defES && m.index < defES + 600));
R.ok('emptyState(texto, acao, pequeno) existe e escreve o estado vazio', defES >= 0 && vazios.length - foraES.length === 1);
R.ok('nenhum estado vazio escrito à mão (use emptyState)', foraES.length === 0, 'linhas: ' + uma(foraES.map((m) => linhaDe(js, m.index)), 8));
const usosES = (js.match(/emptyState\(/g) || []).length - 1;
R.ok('emptyState é usado nas telas (mais de 40 usos; hoje ' + usosES + ')', usosES > 40);

// ---- 3) LS
const ini_ls = html.indexOf('const LS={'), fim_ls = ini_ls < 0 ? -1 : html.indexOf('\n};', ini_ls);
const iniHead = html.lastIndexOf('<script>', html.indexOf('rotina_theme')), fimHead = html.indexOf('</script>', html.indexOf('rotina_theme'));
R.ok('o objeto LS existe, com get, set, del, getJSON e setJSON', ini_ls > 0 && fim_ls > ini_ls && ['get(', 'set(', 'del(', 'getJSON(', 'setJSON('].every((m) => html.slice(ini_ls, fim_ls).includes(m)));
const diretos = [...html.matchAll(/localStorage\s*\.\s*(getItem|setItem|removeItem|clear|key)\b|localStorage\s*\[/g)];
const soltos = diretos.filter((m) => !(m.index > ini_ls && m.index < fim_ls) && !(m.index > iniHead && m.index < fimHead));
R.ok('ninguém fala com o localStorage fora do LS (e da leitura do tema no <head>)', soltos.length === 0, 'linhas: ' + uma(soltos.map((m) => linhaDe(html, m.index)), 8));
R.ok('a leitura do tema no <head> continua (evita o piscar do tema escuro)', fimHead > 0 && html.slice(iniHead, fimHead).includes('rotina_contrast'));

// ---- 4) MSG: o catálogo de mensagens
const iniMSG = js.indexOf('const MSG={\n'), fimMSG = iniMSG < 0 ? -1 : js.indexOf('\n};\n', iniMSG);
R.ok('o catálogo MSG existe, no começo do script', iniMSG >= 0 && fimMSG > iniMSG && iniMSG < 20000);
const fora = iniMSG < 0 ? js : js.slice(0, iniMSG) + js.slice(fimMSG + 4); // o script sem o catálogo
const noScript = (p) => iniMSG >= 0 && p >= iniMSG ? p + (fimMSG + 4 - iniMSG) : p; // posição em fora -> posição em js
const sentinela = () => new Proxy(function () {}, {
  get: (t, k) => k === Symbol.toPrimitive ? (dica) => dica === 'number' ? 1 : '«…»' : k === 'length' ? 2 : (k === 'toString' || k === 'valueOf') ? () => '«…»' : typeof k === 'symbol' ? undefined : sentinela(),
  apply: () => sentinela(), construct: () => sentinela()
});
const EMBUTIDOS = ['Math', 'String', 'Number', 'Object', 'Array', 'JSON', 'Date', 'parseInt', 'parseFloat', 'isNaN', 'Boolean', 'undefined', 'NaN', 'Infinity'];
const ambiente = new Proxy({}, {
  has: () => true,
  get: (t, k) => k === Symbol.unscopables ? undefined : typeof k !== 'string' ? undefined : EMBUTIDOS.includes(k) ? globalThis[k] : sentinela()
});
let MSG = null, erroMSG = '';
try { MSG = new Function('ENV', 'with(ENV){ return (' + js.slice(iniMSG + 10, fimMSG + 2) + '); }')(ambiente); } catch (e) { erroMSG = String(e && e.message || e); }
R.ok('o catálogo MSG pode ser lido (sem erro, só textos e funções)', !!MSG && Object.values(MSG).every((v) => typeof v === 'string' || typeof v === 'function'), erroMSG);
const chavesMSG = MSG ? Object.keys(MSG) : [];
R.ok('o catálogo tem mais de 400 mensagens (hoje ' + chavesMSG.length + ') com nome em camelCase', chavesMSG.length > 400 && chavesMSG.every((k) => /^[a-z][A-Za-z0-9]*$/.test(k)));

// toda mensagem: um exemplo de texto (função: chamada com valores de mentira, que viram «…»)
const exemplos = [];
let naoAvaliadas = 0;
for (const k of chavesMSG) {
  const v = MSG[k];
  if (typeof v === 'string') { exemplos.push({ k, t: v, fixo: true }); continue; }
  let t = null;
  for (const tentativa of [() => v(...Array.from({ length: v.length }, sentinela)), () => v(...Array.from({ length: v.length }, () => 1)), () => v(...Array.from({ length: v.length }, () => 'abc'))]) {
    try { const r = tentativa(); if (typeof r === 'string') { t = r; break; } } catch (e) { /* tenta o próximo jeito */ }
  }
  if (t === null) naoAvaliadas++; else exemplos.push({ k, t: t.replace(/(«…»)+/g, '«…»'), fixo: false });
}
R.ok('toda mensagem com partes variáveis produz um texto de exemplo (hoje ' + (exemplos.length - exemplos.filter((e) => e.fixo).length) + ')', naoAvaliadas === 0, naoAvaliadas + ' sem exemplo');
const regra = (nome, teste) => { const ruins = exemplos.filter((e) => !teste(e)); R.ok(nome, ruins.length === 0, uma(ruins.map((e) => e.k + ': ' + JSON.stringify(e.t.slice(0, 70))), 4)); };
regra('voz: começa com letra maiúscula ou número (ou com uma parte variável)', (e) => /^([A-ZÁÀÂÃÉÊÍÓÔÕÚÇ0-9]|«…»)/.test(e.t));
regra('voz: termina em ponto, reticências ou interrogação (ou numa parte variável, como em “Pendência: …”)', (e) => /[.…?]$/.test(e.t) || (!e.fixo && /«…»$/.test(e.t)));
regra('voz: sem exclamação e sem emoji', (e) => !/!|[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(e.t));
regra('voz: reticências são “…” (não três pontos) e aspas são curvas “ ” (não retas)', (e) => !/\.\.\.|"/.test(e.t));
regra('voz: sem espaço sobrando (duplo, no começo ou no fim)', (e) => !/ {2,}/.test(e.t) && e.t === e.t.trim());
regra('voz: falha é “Não consegui …” (nada de “Não foi possível”, “Erro:”, “Por favor”, “Ops”)', (e) => !/Não foi possível|^Erro:|Por favor|\bOps\b/i.test(e.t));
const repetidas = exemplos.filter((e) => e.fixo).reduce((m, e) => ((m[e.t] = m[e.t] || []).push(e.k), m), {});
const dupl = Object.entries(repetidas).filter(([, ks]) => ks.length > 1);
R.ok('nenhum texto fixo escrito duas vezes no catálogo (use um nome só)', dupl.length === 0, uma(dupl.map(([t, ks]) => ks.join('=')), 4));

// uso: tudo que é citado existe, tudo que existe é usado, e ninguém escreve texto solto no aviso
const citadas = new Set([...fora.matchAll(/\bMSG\.([A-Za-z0-9_]+)/g)].map((m) => m[1]));
const inexistentes = [...citadas].filter((k) => !chavesMSG.includes(k));
R.ok('toda MSG.nome usada no código existe no catálogo', inexistentes.length === 0, uma(inexistentes, 8));
const semUso = chavesMSG.filter((k) => !citadas.has(k));
R.ok('toda mensagem do catálogo é usada em algum lugar (sem mensagem morta)', semUso.length === 0, uma(semUso, 8));
R.ok('o catálogo é lido só por nome (nada de MSG[...] montado na hora)', !/\bMSG\s*\[/.test(fora));
// o primeiro argumento de toast/toastUndo/avisa/nselDone não pode ter texto escrito ali (fora de uma chamada, como MSG.x(...))
function primeiroArgumento(texto, abre) { // abre = posição do "(" ; devolve {ini, fim, soltos:[posições de texto solto]}
  const pilha = []; // 'g' = parêntese de agrupamento, 'c' = chamada, 'k' = colchete/chave
  const soltos = [];
  let i = abre + 1, ult = '(';
  const ident = (c) => /[A-Za-z0-9_$]/.test(c);
  const livre = () => pilha.every((x) => x === 'g');
  while (i < texto.length) {
    const c = texto[i];
    if (c === "'" || c === '"' || c === '`') {
      const ini = i; i++;
      while (i < texto.length && texto[i] !== c) { if (texto[i] === '\\') i++; else if (c === '`' && texto[i] === '$' && texto[i + 1] === '{') { let d = 1; i += 2; while (i < texto.length && d) { if (texto[i] === '{') d++; else if (texto[i] === '}') d--; i++; } continue; } i++; }
      // um texto que só é comparado (modo==='all') não é mensagem
      const antes = texto.slice(Math.max(0, ini - 4), ini).replace(/\s+$/, ''), depois = texto.slice(i + 1, i + 6).replace(/^\s+/, '');
      if (livre() && !/[=!]==?$/.test(antes) && !/^[=!]==?/.test(depois)) soltos.push(ini);
      i++; ult = 'a'; continue;
    }
    if (c === '/' && texto[i + 1] === '/') { while (i < texto.length && texto[i] !== '\n') i++; continue; }
    if (c === '/' && texto[i + 1] === '*') { i = texto.indexOf('*/', i + 2) + 2; continue; }
    if (c === '/' && /[(,=:[!&|?{};]/.test(ult)) { i++; let classe = false; while (i < texto.length && (texto[i] !== '/' || classe)) { if (texto[i] === '\\') i++; else if (texto[i] === '[') classe = true; else if (texto[i] === ']') classe = false; i++; } i++; ult = 'a'; continue; }
    if (c === '(') { pilha.push(ident(ult) || ult === ')' || ult === ']' ? 'c' : 'g'); }
    else if (c === '[' || c === '{') pilha.push('k');
    else if (c === ')' || c === ']' || c === '}') { if (!pilha.length) return { ini: abre + 1, fim: i, soltos }; pilha.pop(); }
    else if (c === ',' && !pilha.length) return { ini: abre + 1, fim: i, soltos };
    if (!/\s/.test(c)) ult = c;
    i++;
  }
  return { ini: abre + 1, fim: i, soltos };
}
const avisos = [];
for (const m of fora.matchAll(/(?<![\w$.])(toast|toastUndo|avisa|nselDone)\(/g)) {
  const arg = primeiroArgumento(fora, m.index + m[0].length - 1);
  avisos.push({ nome: m[1], pos: m.index, soltos: arg.soltos });
}
R.ok('há mais de 450 avisos no código (hoje ' + avisos.length + '), todos lidos até o fim do primeiro argumento', avisos.length > 450);
const comTexto = avisos.filter((a) => a.soltos.length);
R.ok('nenhum aviso com texto escrito dentro do toast: use toast(MSG.nome)', comTexto.length === 0, 'linhas: ' + uma(comTexto.map((a) => a.nome + '@' + linhaDe(js, noScript(a.pos))), 8));

R.resumo();
