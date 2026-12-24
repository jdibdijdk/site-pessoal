// Passeio pelas abas: abre o site com os dados de exemplo e percorre todas as abas em 1280 e 390 px, no claro e no escuro.
// Falha se houver: erro de página; aba vazia; texto quebrado (undefined, NaN, [object Object]); botão com data-a sem ação no ACT; rolagem lateral no celular;
// ou altura da aba muito diferente da referência (tests/referencia-alturas.json: ±15% ou 80 px).
// Depois de uma mudança de layout PROPOSITAL: `node run.js --atualizar-alturas` grava a referência de novo.
// As capturas ficam em tests/saida/passeio (no GitHub elas sobem como arquivo anexo quando o teste falha).
'use strict';
const fs = require('fs');
const path = require('path');
const { SITE, SAIDA, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');

const REF = path.join(__dirname, '..', 'referencia-alturas.json');
const ATUALIZAR = process.env.ATUALIZAR_ALTURAS === '1';
const R = resultados('Passeio pelas abas');
const referencia = fs.existsSync(REF) ? JSON.parse(fs.readFileSync(REF, 'utf8')).alturas : {};
const novas = {};

(async () => {
  const nav = await abrirNavegador();
  for (const tema of ['claro', 'escuro']) {
    for (const [W, H, celular] of [[1280, 800, false], [390, 844, true]]) {
      const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: W, height: H }, isMobile: celular, hasTouch: celular, deviceScaleFactor: 1 });
      await abrir(pg, SITE, { tema: tema === 'escuro' ? 'dark' : 'light' });
      await pg.addStyleTag({ content: '#toast,#sync{display:none!important}' });
      const abas = await pg.evaluate(() => TABS.map((t) => t[0]));
      R.ok('[' + tema + ' ' + W + '] o app tem as abas esperadas (pelo menos 19)', abas.length >= 19, abas.length + ' abas');
      fs.mkdirSync(path.join(SAIDA, 'passeio', tema), { recursive: true });
      for (const aba of abas) {
        const antes = erros.length;
        await pg.evaluate((t) => { ACT['tab-go']({ dataset: { v: t } }); }, aba);
        await pg.waitForTimeout(450);
        await pg.evaluate((t) => { if (t === 'escuro') document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme; }, tema);
        await pg.waitForTimeout(120);
        const m = await pg.evaluate(() => {
          const main = document.getElementById('main');
          const r = main.getBoundingClientRect();
          return { texto: main.innerText.trim(), h: Math.round(r.height), sw: document.documentElement.scrollWidth, vw: innerWidth, aba: UI.tab };
        });
        const nome = '[' + tema + ' ' + W + '] ' + aba;
        R.ok(nome + ': a aba abriu', m.aba === aba, m.aba);
        R.ok(nome + ': tem conteúdo', m.texto.length >= 10, m.texto.length + ' caracteres');
        const ruim = m.texto.match(/\bundefined\b|\bNaN\b|\[object Object\]/);
        R.ok(nome + ': sem texto quebrado (undefined, NaN, [object Object])', !ruim, ruim ? ruim[0] : '');
        if (tema === 'claro') { // todo botão da tela tem uma função no ACT (pega nome de ação montado na hora que ficou errado)
          const semAcao = await pg.evaluate(() => [...new Set([...document.querySelectorAll('[data-a]:not(mark)')].map((e) => e.dataset.a).filter((a) => typeof ACT[a] !== 'function'))]);
          R.ok(nome + ': todo botão (data-a) tem ação no ACT', semAcao.length === 0, semAcao.join(', '));
        }
        R.ok(nome + ': sem erro de página', erros.length === antes, erros.slice(antes).join(' | '));
        if (celular) R.ok(nome + ': sem rolagem lateral', m.sw <= m.vw + 1, m.sw + ' > ' + m.vw);
        if (tema === 'claro') (novas[W] = novas[W] || {})[aba] = m.h;
        const ref = (referencia[W] || {})[aba];
        if (!ATUALIZAR && ref) R.ok(nome + ': altura perto da referência', Math.abs(m.h - ref) <= Math.max(80, ref * 0.15), m.h + ' px (referência ' + ref + ' px)');
        else if (!ATUALIZAR && tema === 'claro') R.ok(nome + ': tem altura de referência (node run.js --atualizar-alturas grava)', false, 'aba nova sem referência');
        await pg.screenshot({ path: path.join(SAIDA, 'passeio', tema, aba + '_' + W + '.png') });
      }
      R.ok('[' + tema + ' ' + W + '] nenhum erro de página no passeio inteiro', erros.length === 0, erros.join(' | '));
      await ctx.close();
    }
  }
  await nav.close();
  if (ATUALIZAR) {
    fs.writeFileSync(REF, JSON.stringify({ aviso: 'Altura (px) de #main por largura e aba, no tema claro, com os dados de exemplo e o relógio em 23/12/2026. Gerado por: node run.js --atualizar-alturas', alturas: novas }, null, 1) + '\n');
    console.log('referência de alturas gravada em tests/referencia-alturas.json');
  }
  R.resumo();
})().catch((e) => { console.error('FALHA o passeio parou com erro:', e); process.exit(1); });
