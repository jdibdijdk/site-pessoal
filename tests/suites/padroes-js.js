// Padrões do JS (itens 21, 22 e 26 do plano de limpeza). Não abre o navegador: lê o script do index.html e confere que
//  1) todo cabeçalho de janela com título e botão de fechar vem de modalHead() (nada de <div class="fh"><h2> escrito à mão);
//  2) todo estado vazio vem de emptyState() (nada de <div class="empty"> escrito à mão);
//  3) só o objeto LS lê e grava no localStorage (a única exceção é a leitura do tema no <head>, que roda antes de o script carregar).
// Se um teste falhar, use a função existente em vez de escrever o trecho de novo; cabeçalho com outra estrutura (subtítulo, vários
// botões, ícone) pode continuar escrito à mão, desde que não comece com <div class="fh"><h2>.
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

R.resumo();
