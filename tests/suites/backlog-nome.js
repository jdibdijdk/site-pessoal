// "Coisas a ver" virou "Backlog": uma palavra só, escrita num lugar só (VER_NOME), e em todas as telas em que a lista de assuntos para estudar aparece:
// a aba de Tarefas, a busca geral (Ctrl K), o botão e a janela do evento. Os dados continuam no mesmo lugar (S.ver), então nada se perde.
'use strict';
const fs = require('fs');
const path = require('path');
const { SITE, RAIZ, SAIDA, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');
const R = resultados('Backlog: novo nome de "Coisas a ver"');

(async () => {
  fs.mkdirSync(path.join(SAIDA, 'pr14'), { recursive: true });
  const fonte = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
  const nome = (fonte.match(/const VER_NOME='([^']*)'/) || [])[1];
  R.ok('o nome está numa constante só (VER_NOME), tem uma única palavra e é "Backlog"', nome === 'Backlog' && /^\S+$/.test(nome), String(nome));
  const velhos = (fonte.match(/coisas a ver/gi) || []).length;
  R.ok('"Coisas a ver" não aparece mais em lugar nenhum do index.html (telas, comentários e mensagens)', velhos === 0, velhos + ' ocorrência(s)');

  const nav = await abrirNavegador();
  const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 1280, height: 860 } });
  await abrir(pg, SITE);

  // um assunto ligado a um evento e outro solto
  const o = await pg.evaluate(() => {
    const oc = occurrences('2026-12-22', '2026-12-22')[0];
    S.ver = [verNew({ title: 'Cetoacidose diabética', refs: [{ k: 'ev', id: oc.act.id + '|' + oc.key }] }), verNew({ title: 'Sinal de Kernig', origin: 'ext' })];
    return { aid: oc.act.id, key: oc.key };
  });

  // aba de Tarefas
  await pg.evaluate(() => { UI.taskTab = 'todo'; ACT['tab-go']({ dataset: { v: 'tarefas' } }); });
  await pg.waitForTimeout(400);
  const seg = await pg.evaluate(() => [...document.querySelectorAll('.seg button[data-v]')].map((b) => b.textContent.trim()));
  R.ok('em Tarefas a quarta aba é "Backlog (2)", com o número de assuntos pendentes', seg.join('|') === 'A fazer (' + (seg[0].match(/\d+/) || [0])[0] + ')|Concluídas (' + (seg[1].match(/\d+/) || [0])[0] + ')|Todas|Backlog (2)', seg.join('|'));
  await pg.click('.seg button[data-v="ver"]'); await pg.waitForTimeout(350);
  const ab = await pg.evaluate(() => ({ tab: UI.taskTab, itens: [...document.querySelectorAll('.vrow, .vit, [data-a="ver-done"]')].length, txt: document.querySelector('#main').textContent.replace(/\s+/g, ' ') }));
  R.ok('clicar em "Backlog" abre a lista de assuntos (com os dois cadastrados)', ab.tab === 'ver' && /Cetoacidose diabética/.test(ab.txt) && /Sinal de Kernig/.test(ab.txt), ab.txt.slice(0, 160));
  await pg.screenshot({ path: path.join(SAIDA, 'pr14', 'backlog-aba.png') });

  // busca geral
  await pg.keyboard.press('Control+k'); await pg.waitForSelector('#gsq'); await pg.waitForTimeout(250);
  await pg.fill('#gsq', 'Cetoacidose'); await pg.waitForTimeout(350);
  const bu = await pg.evaluate(() => document.querySelector('#gsList').textContent.replace(/\s+/g, ' '));
  R.ok('na busca geral (Ctrl K) o assunto aparece como "Backlog"', /Cetoacidose diabética/.test(bu) && /Backlog/.test(bu) && !/Coisas a ver/i.test(bu), bu.slice(0, 160));
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(250);

  // evento: botão e janela
  await pg.evaluate((x) => { ACT['tab-go']({ dataset: { v: 'semana' } }); openOcc(x.aid, x.key); }, o);
  await pg.waitForTimeout(500);
  const ev = await pg.evaluate(() => {
    const b = document.querySelector('#modal [data-a="ver-occ"]');
    return { botao: b ? b.textContent.replace(/\s+/g, ' ').trim() : null, secao: [...document.querySelectorAll('#modal .dsec h5')].map((h) => h.textContent.replace(/\s+/g, ' ').trim()).filter((x) => /Backlog|Coisas/.test(x)) };
  });
  R.ok('na janela do evento o botão é "Backlog 1" e a seção dos assuntos ligados tem o mesmo nome', /^Backlog 1$/.test(ev.botao || '') && ev.secao.some((x) => /^Backlog 1$/.test(x)), JSON.stringify(ev));
  await pg.click('#modal [data-a="ver-occ"]'); await pg.waitForTimeout(400);
  const jn = await pg.evaluate(() => { const h = document.querySelector('#modal h2'); return h ? h.textContent : ''; });
  R.ok('a janela dos assuntos do evento se chama "Backlog neste evento"', jn === 'Backlog neste evento', jn);
  await pg.screenshot({ path: path.join(SAIDA, 'pr14', 'backlog-evento.png') });

  // quando a nuvem tem bem mais assuntos que este aparelho o aviso usa o nome novo
  const prot = await pg.evaluate(() => PROT.find((x) => x[0] === 'ver')[1]);
  R.ok('o aviso de perda de dados (nuvem x aparelho) chama a lista de "Backlog"', prot === 'Backlog', prot);
  R.ok('nenhum erro de página', erros.length === 0, erros.join(' | '));
  await ctx.close(); await nav.close();
  process.exitCode = R.resumo() ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });
