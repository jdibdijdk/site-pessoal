// Padrões do JS (itens 21 a 27 do plano de limpeza). Não abre o navegador: lê o script do index.html e confere que
//  1) todo cabeçalho de janela com título e botão de fechar vem de modalHead() (nada de <div class="fh"><h2> escrito à mão);
//  2) todo estado vazio vem de emptyState() (nada de <div class="empty"> escrito à mão);
//  3) só o objeto LS lê e grava no localStorage (a única exceção é a leitura do tema no <head>, que roda antes de o script carregar);
//  4) todo texto de aviso (toast, toastUndo, avisa) vem do catálogo MSG, que tem um só tom de voz (ponto final, sem exclamação,
//     aspas curvas, falha em primeira pessoa) e nenhuma mensagem sem uso;
//  5) todo nome de ação (data-a) é ENTIDADE-VERBO em minúsculas com hífen (task-del, modal-close), cada nome vale para uma ação só,
//     todo data-a escrito no código tem ação no ACT e nenhuma ação nova fica sem botão que a dispare;
//  6) os ouvintes de click, keydown, input e change do document entram pelo despachante ON (ON.click(e=>{…})), na ordem do cadastro, e
//     quem salva e redesenha chama commit() em vez de save(); renderMain(); (o despachante e o commit() têm o teste "despachantes").
// Se um teste falhar, use a função existente em vez de escrever o trecho de novo; cabeçalho com outra estrutura (subtítulo, vários
// botões, ícone) pode continuar escrito à mão, desde que não comece com <div class="fh"><h2>. Aviso novo: escreva a frase em MSG
// (texto fixo = string; com partes que mudam = função) e chame toast(MSG.nome).
// Ação nova: nome ENTIDADE-VERBO (nota-del, não del-nota), uma vez só no ACT, e um botão com data-a="esse-nome".
// Ouvinte novo no document: ON.click(e=>{…}) (ou keydown, input, change), nunca document.addEventListener('click', …).
// Salvou e a tela precisa mudar: commit() (miolo), commit('rerender') (abas, filtros e janela aberta), commit('closeModal') (fecha a janela
// depois de salvar) ou commit('closeModal rerender').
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

// ---- 5) AÇÕES: o nome de toda ação (data-a) é ENTIDADE-VERBO (item 25)
// Todo botão leva data-a="nome" e o clique chama ACT[nome](elemento, evento). O nome é em minúsculas, com hífen, primeiro o que sofre
// a ação e por último o verbo (task-del, doc-tpl-use, modal-close): nunca uma palavra solta (close) nem o verbo na frente (del-task).
// Cada nome vale para UMA ação: repetir a chave num Object.assign(ACT,{…}) faz a segunda esconder a primeira sem aviso (foi assim que
// os modelos de Documentos ficaram sem função); para mudar uma ação já definida, embrulhe a antiga (const antiga=ACT['x']; ACT['x']=function…).
// Para ler o script sem depender de nada, fichas() separa textos, comentários e expressões regulares do resto do código.
function fichas(texto) { // {t: 's' texto entre aspas | 'm' texto com crase | 'r' regex | 'i' nome | 'n' número | 'p' pontuação, v: conteúdo, i: posição}
  const out = [], n = texto.length;
  let i = 0, ult = null; // ult = última ficha lida (decide se a próxima "/" abre uma regex)
  const regexPermitido = () => !ult ? true : ult.t === 'p' ? !/^[)\]}]$/.test(ult.v) : ult.t === 'i' ? /^(return|typeof|case|in|of|delete|void|throw|new|else|do|instanceof|yield|await)$/.test(ult.v) : false;
  function pulaCrase(j) { // j = depois da crase que abre; devolve a posição depois da que fecha
    while (j < n) {
      const c = texto[j];
      if (c === '\\') { j += 2; continue; }
      if (c === '`') return j + 1;
      if (c === '$' && texto[j + 1] === '{') { j = pulaChaves(j + 2); continue; }
      j++;
    }
    return j;
  }
  function pulaChaves(j) { // j = depois do "${"; devolve a posição depois do "}" que fecha
    let prof = 1;
    while (j < n && prof) {
      const c = texto[j];
      if (c === "'" || c === '"') { j++; while (j < n && texto[j] !== c) { if (texto[j] === '\\') j++; j++; } j++; continue; }
      if (c === '`') { j = pulaCrase(j + 1); continue; }
      if (c === '/' && texto[j + 1] === '/') { while (j < n && texto[j] !== '\n') j++; continue; }
      if (c === '/' && texto[j + 1] === '*') { j = texto.indexOf('*/', j + 2) + 2; continue; }
      if (c === '{') prof++; else if (c === '}') prof--;
      j++;
    }
    return j;
  }
  const poe = (f) => { ult = f; out.push(f); };
  while (i < n) {
    const c = texto[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '/' && texto[i + 1] === '/') { while (i < n && texto[i] !== '\n') i++; continue; }
    if (c === '/' && texto[i + 1] === '*') { i = texto.indexOf('*/', i + 2) + 2; continue; }
    if (c === "'" || c === '"') {
      const ini = i; let v = ''; i++;
      while (i < n && texto[i] !== c) { if (texto[i] === '\\') { v += texto[i + 1]; i += 2; continue; } v += texto[i]; i++; }
      i++; poe({ t: 's', v, i: ini }); continue;
    }
    if (c === '`') { const ini = i; i = pulaCrase(i + 1); poe({ t: 'm', v: texto.slice(ini, i), i: ini }); continue; }
    if (c === '/' && regexPermitido()) {
      const ini = i; let classe = false; i++;
      while (i < n && (texto[i] !== '/' || classe)) { if (texto[i] === '\\') i++; else if (texto[i] === '[') classe = true; else if (texto[i] === ']') classe = false; i++; }
      i++; while (i < n && /[a-z]/.test(texto[i])) i++;
      poe({ t: 'r', v: texto.slice(ini, i), i: ini }); continue;
    }
    if (/[A-Za-z_$]/.test(c)) { const ini = i; while (i < n && /[A-Za-z0-9_$]/.test(texto[i])) i++; poe({ t: 'i', v: texto.slice(ini, i), i: ini }); continue; }
    if (/[0-9]/.test(c)) { const ini = i; while (i < n && /[0-9A-Za-z_.]/.test(texto[i])) i++; poe({ t: 'n', v: texto.slice(ini, i), i: ini }); continue; }
    poe({ t: 'p', v: c, i }); i++;
  }
  return out;
}
// as ações do script: listas = chaves dos Object.assign(ACT,{…}); atribuicoes = ACT['x']=… ; acessos = ACT['x'] ou ACT.x lidos
function lerAcoes(codigo) {
  const f = fichas(codigo);
  const listas = [], atribuicoes = [], acessos = [];
  const ehP = (k, v) => !!f[k] && f[k].t === 'p' && f[k].v === v;
  const ehI = (k, v) => !!f[k] && f[k].t === 'i' && f[k].v === v;
  let prof = 0, menor = 0;
  for (const x of f) if (x.t === 'p') { if ('([{'.includes(x.v)) prof++; else if (')]}'.includes(x.v)) { prof--; menor = Math.min(menor, prof); } }
  for (let k = 0; k < f.length; k++) {
    if (ehI(k, 'Object') && ehP(k + 1, '.') && ehI(k + 2, 'assign') && ehP(k + 3, '(') && ehI(k + 4, 'ACT') && ehP(k + 5, ',') && ehP(k + 6, '{')) {
      let d = 1, j = k + 7, comeco = true;
      while (j < f.length && d > 0) { // anda pelo objeto: a chave é o 1º item depois de "{" ou de uma vírgula do nível 1
        const x = f[j];
        if (x.t === 'p' && '([{'.includes(x.v)) d++;
        else if (x.t === 'p' && ')]}'.includes(x.v)) { d--; if (d === 0) break; }
        else if (d === 1 && x.t === 'p' && x.v === ',') { comeco = true; j++; continue; }
        if (d === 1 && comeco) {
          const q = ehI(j, 'async') && f[j + 1] && (f[j + 1].t === 's' || f[j + 1].t === 'i') && ehP(j + 2, '(') ? j + 1 : j; // async 'nome'(){…}
          if ((f[q].t === 's' || f[q].t === 'i') && (ehP(q + 1, '(') || ehP(q + 1, ':'))) listas.push({ nome: f[q].v, pos: f[q].i });
        }
        comeco = false; j++;
      }
    }
    if (ehI(k, 'ACT') && !ehP(k - 1, '.')) {
      let nome = null, ate = k;
      if (ehP(k + 1, '.') && f[k + 2] && f[k + 2].t === 'i') { nome = f[k + 2].v; ate = k + 2; }
      else if (ehP(k + 1, '[') && f[k + 2] && f[k + 2].t === 's' && ehP(k + 3, ']')) { nome = f[k + 2].v; ate = k + 3; }
      if (nome !== null) (ehP(ate + 1, '=') && !ehP(ate + 2, '=') ? atribuicoes : acessos).push({ nome, pos: f[k].i, guarda: ehP(k - 1, '=') }); // guarda = const antiga=ACT['x']
    }
  }
  return { listas, atribuicoes, acessos, quantas: f.length, equilibrado: prof === 0 && menor === 0 };
}
const ac = lerAcoes(js);
const definidas = new Set([...ac.listas, ...ac.atribuicoes].map((x) => x.nome));
R.ok('o leitor de ações leu o script inteiro (parênteses fechados, mais de 500 mil fichas) e achou mais de 1000 ações (hoje ' + definidas.size + ')',
  ac.equilibrado && ac.quantas > 500000 && definidas.size > 1000, ac.quantas + ' fichas, ' + definidas.size + ' ações');
const PADRAO_ACAO = /^[a-z][a-z0-9]*(-[a-z0-9]+)+$/;
const nomesRuins = [...definidas].filter((k) => !PADRAO_ACAO.test(k));
R.ok('todo nome de ação é entidade-verbo: minúsculas, hífen e duas partes ou mais (nada de palavra solta, camelCase ou _)', nomesRuins.length === 0, uma(nomesRuins, 8));
const VERBOS = ['add', 'apply', 'cancel', 'check', 'clear', 'close', 'copy', 'create', 'del', 'delete', 'dup', 'duplicate', 'edit', 'export', 'fold', 'get', 'go', 'goto', 'hide', 'import', 'load', 'mark', 'move', 'new', 'open', 'paste', 'pick', 'print', 'remove', 'rename', 'reset', 'restore', 'run', 'save', 'select', 'send', 'set', 'show', 'start', 'stop', 'toggle', 'undo', 'update', 'use', 'view'];
const verboNaFrente = [...definidas].filter((k) => VERBOS.includes(k.split('-')[0]));
R.ok('nenhum nome começa pelo verbo (task-del, não del-task; o que sofre a ação vem primeiro)', verboNaFrente.length === 0, uma(verboNaFrente, 8));
const vezes = ac.listas.reduce((m, x) => ((m[x.nome] = (m[x.nome] || 0) + 1), m), {});
const nomesRepetidos = Object.keys(vezes).filter((k) => vezes[k] > 1);
R.ok('cada nome de ação é definido uma vez só nas listas do ACT (a segunda definição esconderia a primeira)', nomesRepetidos.length === 0, uma(nomesRepetidos, 8));
const soltas = ac.atribuicoes.filter((a) => { // a leitura mais próxima antes da atribuição tem de guardar a função antiga: const antiga=ACT['x']
  const antes = ac.acessos.filter((x) => x.nome === a.nome && x.pos < a.pos).sort((p, q) => q.pos - p.pos)[0];
  return vezes[a.nome] !== 1 || !antes || !antes.guarda;
});
R.ok('quem muda uma ação já definida a embrulha (const antiga=ACT[nome]; ACT[nome]=function…) em vez de redefinir: ' + ac.atribuicoes.length + ' embrulhos hoje', soltas.length === 0, uma(soltas.map((a) => a.nome), 8));
const escritos = [...html.matchAll(/data-a=(\\?["'])([A-Za-z0-9_-]+)\1/g)]; // no script, no HTML de fora e nos seletores do CSS
const semAcao = [...new Set(escritos.filter((m) => !definidas.has(m[2])).map((m) => m[2]))];
R.ok('todo data-a="nome" escrito no código, no HTML e no CSS (' + escritos.length + ' usos, ' + new Set(escritos.map((m) => m[2])).size + ' nomes) tem uma ação no ACT', escritos.length > 1000 && semAcao.length === 0, uma(semAcao, 8));
const acessoRuim = [...new Set(ac.acessos.filter((x) => !definidas.has(x.nome)).map((x) => x.nome))];
R.ok('toda chamada ACT[\'nome\'] ou ACT.nome (' + ac.acessos.length + ' hoje) aponta para uma ação que existe', acessoRuim.length === 0, uma(acessoRuim, 8));
// ação que nenhum botão, atalho ou chamada dispara = código morto. A lista abaixo é o que já existia assim quando o padrão entrou;
// ela só pode ENCOLHER (ligue a ação a um botão ou apague a função, e tire o nome daqui). Os dois "montados" são usados como "g-"+k.
const SEM_DISPARADOR = [
  'foco-mfq', 'n-type', 'n-cat', 'rv-off', 'fb-off', 'sync-up', 'sync-down', 'pb-type', 'sched-task-old', 'goal-due', 'hp-skip',
  'data-sample', 'data-restore-prev', 'cu-goto', 'wk-tools', 'attn-toggle', 'sk-album', 'crs-sk-open', // sem botão nenhum
  'g-early', 'g-late' // montados na hora: data-a="g-"+k (k = early ou late)
];
const frequencia = new Map();
for (const m of html.matchAll(/[A-Za-z0-9_-]+/g)) frequencia.set(m[0], (frequencia.get(m[0]) || 0) + 1);
const definicoes = (k) => ac.listas.filter((x) => x.nome === k).length + ac.atribuicoes.filter((x) => x.nome === k).length;
const aparicoesFora = (k) => (frequencia.get(k) || 0) - definicoes(k); // vezes que o nome aparece além de onde é definido
const semDisparador = [...definidas].filter((k) => aparicoesFora(k) <= 0);
const novosMortos = semDisparador.filter((k) => !SEM_DISPARADOR.includes(k));
R.ok('toda ação nova tem quem a dispare (um data-a, um atalho ou uma chamada); sem isso é código morto', novosMortos.length === 0, uma(novosMortos, 8));
const resolvidos = SEM_DISPARADOR.filter((k) => !definidas.has(k) || aparicoesFora(k) > 0);
R.ok('a lista de ações sem disparador só encolhe (hoje ' + SEM_DISPARADOR.length + '): tire daqui o que ganhou botão ou foi apagado', resolvidos.length === 0, uma(resolvidos, 8));

// ---- 6) EVENTOS E GRAVAÇÃO: um despachante por tipo de evento e commit() (itens 24 e 27)
// Os ouvintes de click, keydown, input e change do document entram pelo despachante ON (ON.click(e=>{…}), seção 1 do script): rodam na
// ordem do cadastro, um de cada vez, e um que falha não derruba os outros. Só ficam de fora os de captura (3º argumento true), que
// precisam chegar antes de tudo. E quem salva e redesenha chama commit() em vez de save(); renderMain();, que sempre salva primeiro.
// Nenhuma das duas trocas muda o que o app faz; o teste existe para ninguém voltar ao jeito solto sem perceber.
const f6 = fichas(js);
const eh = (k, t, v) => !!f6[k] && f6[k].t === t && (v === undefined || f6[k].v === v);
const EVENTOS = ['click', 'keydown', 'input', 'change'];
function contaArgs(k) { // k = posição do "(" de uma chamada: quantos argumentos ela tem (vírgulas do nível 1, mais um)
  let d = 0, n = 1;
  for (let j = k; j < f6.length; j++) {
    const x = f6[j];
    if (x.t !== 'p') continue;
    if ('([{'.includes(x.v)) d++;
    else if (')]}'.includes(x.v)) { d--; if (d === 0) return n; }
    else if (x.v === ',' && d === 1) n++;
  }
  return 0;
}
const ouvintes = []; // document.addEventListener('click', …) e window.addEventListener('keydown', …), com o número de argumentos
for (let k = 0; k + 4 < f6.length; k++) {
  if ((eh(k, 'i', 'document') || eh(k, 'i', 'window')) && !eh(k - 1, 'p', '.') && eh(k + 1, 'p', '.') && (eh(k + 2, 'i', 'addEventListener') || eh(k + 2, 'i', 'removeEventListener')) && eh(k + 3, 'p', '(') && eh(k + 4, 's') && EVENTOS.includes(f6[k + 4].v)) {
    ouvintes.push({ alvo: f6[k].v, acao: f6[k + 2].v === 'addEventListener' ? 'add' : 'rem', tipo: f6[k + 4].v, args: contaArgs(k + 3), pos: f6[k].i });
  }
}
const soltos6 = ouvintes.filter((o) => o.args < 3);
R.ok('nenhum ouvinte de click, keydown, input ou change ligado direto no document ou na window: use ON.click(…) e ON.off(…)', soltos6.length === 0, uma(soltos6.map((o) => o.alvo + ' ' + o.tipo + '@' + linhaDe(js, o.pos)), 8));
const CAPTURAS = ['document add click', 'document add keydown', 'window add keydown'];
const capturas = ouvintes.filter((o) => o.args >= 3).map((o) => o.alvo + ' ' + o.acao + ' ' + o.tipo).sort();
R.ok('só ficam fora do ON os 3 ouvintes de captura de sempre (' + CAPTURAS.join(', ') + ')', JSON.stringify(capturas) === JSON.stringify(CAPTURAS), capturas.join(' | '));
const usosON = []; // ON.nome(
for (let k = 0; k + 3 < f6.length; k++) if (eh(k, 'i', 'ON') && !eh(k - 1, 'p', '.') && eh(k + 1, 'p', '.') && eh(k + 2, 'i') && eh(k + 3, 'p', '(')) usosON.push({ nome: f6[k + 2].v, pos: f6[k].i });
const defON = js.indexOf('const ON=(function(){');
R.ok('o despachante ON existe, com uma lista para click, keydown, input e change, antes do primeiro uso',
  defON >= 0 && /const listas=\{click:\[\],keydown:\[\],input:\[\],change:\[\]\}/.test(js.slice(defON, defON + 400)) && usosON.every((u) => u.pos > defON));
const registrosON = usosON.filter((u) => EVENTOS.includes(u.nome));
const estranhosON = usosON.filter((u) => !EVENTOS.includes(u.nome) && u.nome !== 'off');
R.ok('ON só tem click, keydown, input, change e off (nada de ON.outraCoisa)', estranhosON.length === 0, uma(estranhosON.map((u) => 'ON.' + u.nome + '@' + linhaDe(js, u.pos)), 8));
R.ok('os ouvintes do document passam pelo ON (mais de 80 cadastros; hoje ' + registrosON.length + ')', registrosON.length > 80);
R.ok('ninguém usa stopImmediatePropagation: o ON chama um ouvinte depois do outro e não o respeitaria', !f6.some((x) => x.t === 'i' && x.v === 'stopImmediatePropagation'));
const defsCommit = [];
for (let k = 0; k + 2 < f6.length; k++) if (eh(k, 'i', 'function') && eh(k + 1, 'i', 'commit') && eh(k + 2, 'p', '(')) defsCommit.push(k);
R.ok('commit() existe, definido uma vez só', defsCommit.length === 1);
const usosCommit = []; // commit(), commit('rerender'), … (batch.commit() do Firestore é outra coisa: vem depois de um ponto)
for (let k = 0; k + 2 < f6.length; k++) {
  if (eh(k, 'i', 'commit') && !eh(k - 1, 'p', '.') && !eh(k - 1, 'i', 'function') && eh(k + 1, 'p', '(')) {
    usosCommit.push({ forma: eh(k + 2, 'p', ')') ? '' : eh(k + 2, 's') && eh(k + 3, 'p', ')') ? f6[k + 2].v : null, pos: f6[k].i });
  }
}
const FORMAS_COMMIT = ['', 'rerender', 'closeModal', 'closeModal rerender'];
const formaRuim = usosCommit.filter((u) => u.forma === null || !FORMAS_COMMIT.includes(u.forma));
R.ok('toda chamada commit(…) usa uma das 4 formas (commit(), \'rerender\', \'closeModal\', \'closeModal rerender\'): ' + usosCommit.length + ' hoje, mais de 300',
  usosCommit.length > 300 && formaRuim.length === 0, uma(formaRuim.map((u) => 'linha ' + linhaDe(js, u.pos)), 8));
const escondem = []; // commit ou ON declarados de novo (parâmetro, const, let) esconderiam o de verdade dentro daquela função
for (let k = 0; k < f6.length; k++) {
  if (eh(k, 'i', 'commit') && !eh(k - 1, 'p', '.') && !eh(k + 1, 'p', '(')) escondem.push('commit@' + linhaDe(js, f6[k].i));
  if (eh(k, 'i', 'ON') && !eh(k - 1, 'p', '.') && !(eh(k + 1, 'p', '.') || (eh(k - 1, 'i', 'const') && eh(k + 1, 'p', '=') && f6[k].i === defON + 6))) escondem.push('ON@' + linhaDe(js, f6[k].i));
}
R.ok('commit e ON não são declarados de novo como variável ou parâmetro (esconderiam o de verdade dentro da função)', escondem.length === 0, uma(escondem, 8));
const casais = []; // save(); [closeModal();] renderMain()/rerender(); como instruções vizinhas
for (let k = 0; k + 5 < f6.length; k++) {
  if (!(eh(k, 'i', 'save') && eh(k + 1, 'p', '(') && eh(k + 2, 'p', ')') && eh(k + 3, 'p', ';')) || eh(k - 1, 'p', '.')) continue;
  const antes = f6[k - 1];
  if (antes && !(antes.t === 'p' && ';{}:'.includes(antes.v))) continue; // "if(x)save();" ou "else save();": o redesenho seguinte não é do mesmo bloco
  let j = k + 4;
  if (eh(j, 'i', 'closeModal') && eh(j + 1, 'p', '(') && eh(j + 2, 'p', ')') && eh(j + 3, 'p', ';')) j += 4;
  if ((eh(j, 'i', 'renderMain') || eh(j, 'i', 'rerender')) && eh(j + 1, 'p', '(') && eh(j + 2, 'p', ')') && eh(j + 3, 'p', ';')) casais.push(f6[k].i);
}
R.ok('nenhum "save(); renderMain();" escrito à mão (nem com rerender, nem com closeModal no meio): use commit()', casais.length === 0, 'linhas: ' + uma(casais.map((p) => linhaDe(js, p)), 8));

R.resumo();
