// Versão do service worker (item 34 do plano). O app guarda uma cópia de si mesmo no aparelho (sw.js); quem já abriu o app
// só recebe a versão nova se `VERSION` em sw.js mudar junto. Este teste:
//  1) confere se tudo o que o sw.js guarda existe (sem erro de digitação em SHELL, FONT_NOW…);
//  2) compara com a base (o branch de destino do PR, ou o commit anterior no main) e falha se o app mudou e VERSION não subiu;
//  3) falha se um arquivo de fonte já existente foi trocado e o nome do cache de fontes (FONTS) não mudou.
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { RAIZ, resultados, lerSw } = require('../lib');

const R = resultados('Versão do service worker');
const git = (...a) => execFileSync('git', a, { cwd: RAIZ, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const tenta = (...a) => { try { return git(...a); } catch (e) { return null; } };

// ---- 1) o que o sw.js guarda existe
const sw = lerSw();
R.ok('VERSION tem o formato vNNN', /^v\d+$/.test(sw.VERSION), sw.VERSION);
R.ok('o cache do app leva o número da versão', sw.CACHE === 'rotina-app-' + sw.VERSION, sw.CACHE);
const falta = [];
for (const u of (sw.SHELL || []).concat(sw.FONT_NOW || [])) {
  const rel = u === './' ? 'index.html' : u.endsWith('/') ? u + 'index.html' : u;
  if (!fs.existsSync(path.join(RAIZ, rel))) falta.push(u);
}
R.ok('todos os arquivos de SHELL e FONT_NOW existem', falta.length === 0, 'faltam: ' + falta.join(', '));
R.ok('SHELL e FONT_NOW estão declarados', Array.isArray(sw.SHELL) && sw.SHELL.length > 10 && Array.isArray(sw.FONT_NOW) && sw.FONT_NOW.length > 0, 'SHELL=' + (sw.SHELL || []).length + ' FONT_NOW=' + (sw.FONT_NOW || []).length);
R.ok('o nome do cache de fontes tem o formato rotina-fonts-N', /^rotina-fonts-\d+$/.test(sw.FONTS), sw.FONTS);

// ---- 2) e 3) comparação com a base
const baseRef = process.env.BASE_REF ? 'origin/' + process.env.BASE_REF : null;
let base = process.env.BASE_SHA || (baseRef && tenta('rev-parse', '--verify', baseRef)) || tenta('rev-parse', '--verify', 'HEAD~1');
if (!base) {
  console.log('aviso: não achei a base para comparar (sem histórico?); só a conferência dos arquivos foi feita.');
} else {
  // mudanças da base até a pasta de trabalho (inclui o que ainda não foi commitado) + arquivos novos ainda fora do git
  const linhas = (tenta('diff', '--name-status', '--no-renames', base) || '').split('\n').filter(Boolean).map((l) => l.split('\t'));
  for (const novo of (tenta('ls-files', '--others', '--exclude-standard') || '').split('\n').filter(Boolean)) linhas.push(['A', novo]);
  const doApp = (f) => /^(index\.html|manifest\.webmanifest|favicon\.svg|icons\/|fonts\/|sprites\/|w\/)/.test(f);
  const mudou = linhas.filter(([, f]) => doApp(f));
  const swBase = tenta('show', base + ':sw.js');
  if (!mudou.length) {
    R.ok('nada do app mudou em relação à base; não precisa trocar a versão', true);
  } else if (!swBase) {
    R.ok('a base não tem sw.js para comparar', true);
  } else {
    const antes = lerSw(swBase);
    const n = (v) => parseInt(String(v).replace(/\D/g, ''), 10);
    const lista = mudou.map(([s, f]) => s + ' ' + f).slice(0, 6).join(', ') + (mudou.length > 6 ? ' … (+' + (mudou.length - 6) + ')' : '');
    R.ok('o app mudou (' + lista + '): VERSION em sw.js precisa subir (' + antes.VERSION + ' → ' + sw.VERSION + ')', n(sw.VERSION) > n(antes.VERSION), 'troque VERSION em sw.js, por exemplo para v' + (n(antes.VERSION) + 1));
    const trocadas = mudou.filter(([s, f]) => /^fonts\/.+\.woff2$/.test(f) && s !== 'A');
    if (trocadas.length) R.ok('fonte substituída (' + trocadas.map(([, f]) => f).join(', ') + '): FONTS em sw.js precisa mudar (' + antes.FONTS + ' → ' + sw.FONTS + ')', sw.FONTS !== antes.FONTS, 'o cache de fontes nunca é refeito sozinho: troque FONTS em sw.js');
  }
}
R.resumo();
