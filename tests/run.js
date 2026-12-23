#!/usr/bin/env node
// Roda os testes do site: sobe um servidor local com a pasta do projeto, executa cada arquivo de tests/suites em um
// processo próprio (com limite de tempo e uma segunda tentativa se falhar) e mostra o resumo. Sai com código 1 se algo falhar.
//   node run.js                       roda tudo
//   node run.js passeio fontes        só os testes cujo nome contém algum desses trechos
//   node run.js --atualizar-alturas   grava tests/referencia-alturas.json (depois de uma mudança de layout proposital)
//   node run.js --sem-repetir         não tenta de novo o que falhou
//   node run.js --detalhes            mostra a saída completa, com os valores medidos, também dos que passaram
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { servidor, RAIZ, SAIDA } = require('./lib');

const args = process.argv.slice(2);
const tem = (f) => args.includes(f);
const filtros = args.filter((a) => !a.startsWith('--'));
const ATUALIZAR = tem('--atualizar-alturas');
const REPETIR = !tem('--sem-repetir');
const DETALHES = tem('--detalhes');
const LIMITE_MS = 5 * 60 * 1000;
// versao-sw primeiro (rápido e não usa o navegador), depois o passeio e os testes de comportamento
const ORDEM = ['versao-sw', 'passeio'];

function rodar(arquivo, env) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    let saida = '';
    const filho = spawn(process.execPath, [path.join(__dirname, 'suites', arquivo)], { env: Object.assign({}, process.env, env), cwd: __dirname });
    const guarda = setTimeout(() => { saida += '\nFALHA passou do limite de ' + LIMITE_MS / 1000 + ' s e foi encerrado\n'; filho.kill('SIGKILL'); }, LIMITE_MS);
    filho.stdout.on('data', (d) => { saida += d; });
    filho.stderr.on('data', (d) => { saida += d; });
    filho.on('close', (codigo) => { clearTimeout(guarda); resolve({ codigo: codigo === null ? 124 : codigo, saida, seg: Math.round((Date.now() - t0) / 100) / 10 }); });
  });
}

(async () => {
  let arquivos = fs.readdirSync(path.join(__dirname, 'suites')).filter((f) => f.endsWith('.js')).sort();
  arquivos.sort((a, b) => {
    const ia = ORDEM.findIndex((o) => a.startsWith(o)), ib = ORDEM.findIndex((o) => b.startsWith(o));
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });
  if (ATUALIZAR) arquivos = arquivos.filter((f) => f.startsWith('passeio'));
  else if (filtros.length) arquivos = arquivos.filter((f) => filtros.some((t) => f.includes(t)));
  if (!arquivos.length) { console.error('nenhum teste encontrado para: ' + filtros.join(' ')); process.exit(2); }

  fs.mkdirSync(SAIDA, { recursive: true });
  const srv = await servidor(RAIZ);
  const env = Object.assign({ SITE_URL: srv.url, SAIDA, ATUALIZAR_ALTURAS: ATUALIZAR ? '1' : '0' }, DETALHES ? { DETALHES: '1' } : {});
  console.log('site de teste: ' + srv.url + '  |  ' + arquivos.length + ' arquivo(s) de teste\n');
  const falhos = [];
  for (const arq of arquivos) {
    let r = await rodar(arq, env);
    let repetiu = false;
    if (r.codigo !== 0 && REPETIR && !ATUALIZAR) {
      console.log('~ ' + arq + ' falhou; tentando de novo (pode ser lentidão da máquina)…');
      repetiu = true;
      const r2 = await rodar(arq, env);
      if (r2.codigo === 0) { console.log('~ ' + arq + ' passou na segunda tentativa; primeira saída:\n' + r.saida.split('\n').filter((l) => /^\s*FALHA|Error|erro/.test(l)).slice(0, 12).join('\n') + '\n'); }
      r = r2;
    }
    const resumo = (r.saida.match(/\d+\/\d+ verificações ok/g) || []).slice(-1)[0] || '';
    if (r.codigo === 0) {
      console.log('ok     ' + arq.replace(/\.js$/, '') + '  (' + r.seg + ' s' + (resumo ? ', ' + resumo : '') + (repetiu ? ', 2ª tentativa' : '') + ')');
      if (DETALHES || ATUALIZAR) console.log(r.saida);
    } else {
      falhos.push(arq);
      console.log('FALHOU ' + arq.replace(/\.js$/, '') + '  (' + r.seg + ' s, código ' + r.codigo + ')');
      const linhas = r.saida.split('\n');
      const ruins = linhas.filter((l) => /^\s*FALHA/.test(l));
      console.log((ruins.length ? ruins.slice(0, 30).join('\n') + (ruins.length > 30 ? '\n… e mais ' + (ruins.length - 30) : '') + '\n--- fim da saída ---\n' : '') + linhas.slice(-25).join('\n') + '\n');
    }
  }
  await srv.fechar();
  console.log('\n' + (falhos.length ? falhos.length + ' de ' + arquivos.length + ' arquivo(s) com falha: ' + falhos.join(', ') : 'todos os ' + arquivos.length + ' arquivo(s) de teste passaram'));
  process.exit(falhos.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
