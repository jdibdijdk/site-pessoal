// Modelos: os de Documentos (botão fixado, Gerenciar, Editar, Excluir) e os de Atividades (linha "Modelos:" do formulário).
// Cada família tem os seus nomes de ação (doc-tpl-*, act-tpl-*). Antes eram os mesmos (tpl-use, tpl-del): a definição das Atividades
// vinha depois e escondia a dos Documentos, então o botão de modelo fixado em Documentos não fazia nada e o Excluir do modelo de
// documento mexia na lista errada.
// Nas Atividades, salvar ou apagar um modelo refazia a linha de modelos e levava junto o seletor "Tipo de atividade" (ele mora nessa
// linha): usar um modelo depois disso dava erro de página e não avisava "Modelo aplicado".
'use strict';
const { SITE, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');
const R = resultados('Modelos de Documentos e de Atividades');
const ID = 'abcdefghij1234567890abcde'; // o Google usa ids com 20 caracteres ou mais

(async () => {
  const nav = await abrirNavegador();
  const { ctx, pg, erros } = await novaPagina(nav);
  await abrir(pg, SITE);
  await pg.evaluate(() => { window.__abertos = []; window.open = (u) => { window.__abertos.push(String(u)); return null; }; });

  // ------------------------------------------------ Documentos
  await pg.evaluate((id) => {
    S.docTpls = [{ id: 'tplteste1', name: 'Modelo de teste', url: 'https://docs.google.com/document/d/' + id + '/edit', pinned: true, catId: '' }];
    save(); ACT['tab-go']({ dataset: { v: 'docs' } });
  }, ID);
  await pg.waitForTimeout(400);
  R.ok('Documentos: o modelo fixado aparece como botão na barra de modelos', (await pg.locator('#main .tplbar [data-a="doc-tpl-use"]').count()) === 1);
  await pg.click('#main .tplbar [data-a="doc-tpl-use"]');
  await pg.waitForTimeout(500);
  const abertos = await pg.evaluate(() => window.__abertos.slice());
  R.ok('Documentos: clicar no modelo abre a cópia no Google (…/copy)', abertos.length === 1 && abertos[0] === 'https://docs.google.com/document/d/' + ID + '/copy', JSON.stringify(abertos));
  const form = await pg.evaluate(() => { const f = document.getElementById('fDoc'); return f ? f.elements.title.value : null; });
  R.ok('Documentos: e abre o formulário do novo documento já com o nome do modelo', form !== null && /^Modelo de teste/.test(form), String(form));
  R.ok('Documentos: o formulário não mexeu nos modelos de Atividades', await pg.evaluate(() => !(S.templates || []).length));
  await pg.evaluate(() => closeModal());

  await pg.click('#main .tplbar [data-a="doc-tpl-manage"]');
  await pg.waitForTimeout(300);
  R.ok('Documentos: Gerenciar lista o modelo', (await pg.locator('#modal .tplrow').count()) === 1);
  await pg.click('#modal [data-a="doc-tpl-edit"]');
  await pg.waitForTimeout(300);
  R.ok('Documentos: Editar abre o formulário do modelo, com o botão Excluir', (await pg.locator('#fTpl [data-a="doc-tpl-del"]').count()) === 1);
  await pg.click('#fTpl [data-a="doc-tpl-del"]');
  await pg.waitForTimeout(300);
  R.ok('Documentos: Excluir pede confirmação e o modelo ainda existe', (await pg.locator('#modal [data-a="confirm-ok"]').count()) === 1 && (await pg.evaluate(() => S.docTpls.length)) === 1);
  await pg.click('#modal [data-a="confirm-ok"]');
  await pg.waitForTimeout(400);
  R.ok('Documentos: confirmar apaga o modelo de documento (S.docTpls) e fecha a janela', (await pg.evaluate(() => S.docTpls.length)) === 0 && (await pg.evaluate(() => document.getElementById('modal').hidden)));
  R.ok('Documentos: a barra de modelos sem modelo fixado só oferece criar', (await pg.locator('#main .tplbar [data-a="doc-tpl-use"]').count()) === 0 && (await pg.locator('#main .tplbar [data-a="doc-tpl-manage"]').count()) === 1);
  R.ok('os nomes antigos (tpl-use, tpl-del, tpl-manage, tpl-new, tpl-edit, tpl-save) não existem mais', await pg.evaluate(() => ['tpl-use', 'tpl-del', 'tpl-manage', 'tpl-new', 'tpl-edit', 'tpl-save'].every((k) => !(k in ACT))));

  // ------------------------------------------------ Atividades
  await pg.evaluate(() => { window.__abertos = []; S.docTpls = []; S.templates = []; save(); ACT['tab-go']({ dataset: { v: 'semana' } }); });
  await pg.waitForTimeout(400);
  await pg.evaluate(() => ACT['act-new']({ dataset: {} }));
  await pg.waitForTimeout(500);
  R.ok('Atividades: o formulário tem a linha de modelos e o botão "Salvar como modelo"', (await pg.locator('#fAct .tplrow [data-a="act-tpl-save"]').count()) === 1);
  await pg.fill('#fAct #tplName', 'Plantão de teste');
  await pg.fill('#fAct [name="place"]', 'Hospital de teste');
  await pg.click('#fAct [data-a="act-tpl-save"]');
  await pg.waitForTimeout(300);
  const modelos = await pg.evaluate(() => (S.templates || []).map((t) => t.name + '|' + t.place));
  R.ok('Atividades: Salvar como modelo guarda o modelo em S.templates', modelos.length === 1 && modelos[0] === 'Plantão de teste|Hospital de teste', JSON.stringify(modelos));
  R.ok('Atividades: a linha de modelos mostra o novo botão de usar e o de apagar', (await pg.locator('#fAct .tplrow [data-a="act-tpl-use"]').count()) === 1 && (await pg.locator('#fAct .tplrow [data-a="act-tpl-del"]').count()) === 1);
  R.ok('Atividades: salvar o modelo mantém o seletor "Tipo de atividade" (ele mora na mesma linha)', (await pg.locator('#fAct [name="tipoAtv"]').count()) === 1);
  R.ok('Atividades: salvar o modelo não mexeu nos modelos de Documentos', await pg.evaluate(() => !(S.docTpls || []).length));
  await pg.fill('#fAct [name="place"]', '');
  await pg.click('#fAct .tplrow [data-a="act-tpl-use"]');
  await pg.waitForTimeout(300);
  R.ok('Atividades: usar o modelo preenche o local do formulário', (await pg.inputValue('#fAct [name="place"]')) === 'Hospital de teste');
  R.ok('Atividades: usar o modelo avisa “Modelo … aplicado.” e atualiza o título automático', (await pg.evaluate(() => document.getElementById('toast').textContent)) === 'Modelo “Plantão de teste” aplicado.' && (await pg.locator('#tprev').count()) === 1);
  R.ok('Atividades: usar o modelo não abriu nenhuma página do Google', (await pg.evaluate(() => window.__abertos.length)) === 0);
  await pg.click('#fAct .tplrow [data-a="act-tpl-del"]');
  await pg.waitForTimeout(300);
  R.ok('Atividades: apagar o modelo tira de S.templates e da linha', (await pg.evaluate(() => (S.templates || []).length)) === 0 && (await pg.locator('#fAct .tplrow [data-a="act-tpl-use"]').count()) === 0);
  R.ok('Atividades: apagar o modelo também mantém o seletor "Tipo de atividade"', (await pg.locator('#fAct [name="tipoAtv"]').count()) === 1);

  R.ok('nenhum erro de página nos modelos', erros.length === 0, erros.join(' | '));
  await ctx.close();
  await nav.close();
  R.resumo();
})().catch((e) => { console.error('FALHA os modelos pararam com erro:', e); process.exit(1); });
