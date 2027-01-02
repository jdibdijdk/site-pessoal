// Focos: o ícone de cada grande área e de cada subárea (o "módulo" dos focos) pode ser trocado na própria tela. Cada cabeçalho ganha um botão
// "Mudar o ícone" (aparece ao passar o mouse ou ao focar, e fica à vista no toque). A grande área guarda o ícone nela mesma; a subárea, que é só um
// nome dentro de cada foco, guarda a escolha em S.prefs.modIcons["área|módulo"]; sem escolha, segue o nome do módulo (Cardiologia → coração).
// Vale o que é mais específico: o ícone do foco, o da subárea escolhido, o do nome do módulo e, por último, o da grande área.
// Os dados do site são os de exemplo; o relógio da página fica em 23/12/2026.
'use strict';
const { SITE, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');
const R = resultados('Focos: ícone das grandes áreas e das subáreas');

const irFocos = async (pg) => { await pg.evaluate(() => { UI.asSub = 'focos'; ACT['tab-go']({ dataset: { v: 'assuntos' } }); }); await pg.waitForTimeout(400); };
// a seção da grande área, o cabeçalho dela e a linha de uma subárea, achados pelo nome que aparece na tela (a mesma subárea existe em várias áreas)
const secao = (pg, area) => pg.locator('.ftarea:has(> .fth .fpill > span:text-is("' + area + '"))');
const cab = (pg, area) => secao(pg, area).locator('> .fth');
const lin = (pg, area, mod) => secao(pg, area).locator('.ftmodrow:has(.ftmod > span:text-is("' + mod + '"))');
// o desenho de um ícone, tal como o site o monta (svg da biblioteca ou emoji), está dentro do elemento?
const tem = (loc, chave) => loc.evaluate((el, k) => { const t = document.createElement('div'); t.innerHTML = icoHTML(k, 18); const a = t.firstElementChild; return a.tagName === 'svg' ? [...el.querySelectorAll('svg.ic')].some((b) => b.innerHTML === a.innerHTML) : [...el.querySelectorAll('.emo')].some((b) => b.textContent === a.textContent); }, chave);
const abre = async (pg, loc) => { await loc.scrollIntoViewIfNeeded(); await loc.click(); await pg.waitForSelector('#fIcoFoco', { timeout: 4000 }); await pg.waitForTimeout(150); };
const escolhe = async (pg, aba, chave) => { await pg.locator('#fIcoFoco .icotabs button[data-g="' + aba + '"]').click(); await pg.locator('#fIcoFoco .lki[data-i="' + chave + '"]').click(); };
const salva = async (pg) => { await pg.locator('#fIcoFoco button.primary').click(); await pg.waitForFunction(() => document.querySelector('#modal').hidden, null, { timeout: 4000 }); await pg.waitForTimeout(250); };
const titulo = (pg) => pg.evaluate(() => (document.querySelector('#fIcoFoco h2') || {}).textContent || '');
const valor = (pg) => pg.evaluate(() => document.querySelector('#fIcoFoco [name=icon]').value);
const dica = (pg) => pg.evaluate(() => document.querySelector('#fIcoFoco .icopick > span').textContent);
const mods = (pg) => pg.evaluate(() => (S.prefs.modIcons ? JSON.parse(JSON.stringify(S.prefs.modIcons)) : null));
// a grande área e a subária de teste: a de Cardiologia nos dados de exemplo
const achaBase = (pg) => pg.evaluate(() => { const f = S.focos.find((x) => /cardiolog/i.test(x.mod)); const a = areaById(f.area); return { area: a.id, nome: a.name, icone: a.icon, mod: f.mod, foco: f.id, chave: a.id + '|' + f.mod }; });

(async () => {
  const nav = await abrirNavegador();
  try {

    // =========================================================== computador: a grande área
    {
      const { ctx, pg, erros } = await novaPagina(nav);
      await abrir(pg, SITE);
      await irFocos(pg);
      const base = await achaBase(pg);
      const cont = await pg.evaluate(() => ({ areas: document.querySelectorAll('.ftarea').length, botoes: [...document.querySelectorAll('.ftarea > .fth > .ftic[data-a="ar-icon"]')].map((b) => b.getAttribute('aria-label')), nomes: [...document.querySelectorAll('.ftarea > .fth .fpill > span')].map((x) => x.textContent) }));
      R.ok('cada grande área da tela tem o botão "Mudar o ícone de <nome>"', cont.areas > 1 && cont.botoes.length === cont.areas && cont.nomes.every((n) => cont.botoes.includes('Mudar o ícone de ' + n)), JSON.stringify(cont));
      R.ok('cada subárea também tem o seu botão, com o nome dela', await pg.evaluate(() => { const l = [...document.querySelectorAll('.ftmodrow')]; return l.length > 3 && l.every((r) => { const n = r.querySelector('.ftmod > span').textContent, b = r.querySelector('.ftic[data-a="sub-icon"]'); return !!b && b.getAttribute('aria-label') === 'Mudar o ícone de ' + n; }); }));

      // o botão fica escondido até passar o mouse (no computador) e o cabeçalho continua dobrando como antes
      await pg.mouse.move(5, 5);
      const op = () => cab(pg, base.nome).locator('.ftic').evaluate((b) => getComputedStyle(b).opacity);
      const op0 = await op();
      await cab(pg, base.nome).hover();
      await pg.waitForTimeout(350);
      const op1 = await op();
      R.ok('no computador o botão só aparece ao passar o mouse no cabeçalho', op0 === '0' && op1 === '1', op0 + ' → ' + op1);
      const fold = cab(pg, base.nome).locator('.ftfo');
      const d0 = await fold.getAttribute('aria-expanded');
      await fold.click();
      const d1 = await fold.getAttribute('aria-expanded');
      await fold.click();
      const d2 = await fold.getAttribute('aria-expanded');
      R.ok('clicar no nome da área continua dobrando e desdobrando a lista', d0 === 'true' && d1 === 'false' && d2 === 'true', [d0, d1, d2].join(' '));

      // trocar o ícone da grande área
      await pg.evaluate(() => { UI.icoTab = 'Saúde'; });
      await abre(pg, cab(pg, base.nome).locator('.ftic'));
      R.ok('o botão abre a janela "Ícone da área <nome>" com o seletor de ícones (busca, conjuntos e emoji)', (await titulo(pg)) === 'Ícone da área ' + base.nome && (await pg.locator('#fIcoFoco .icoq').count()) === 1 && (await pg.locator('#fIcoFoco .icotabs button').count()) >= 3 && (await pg.locator('#fIcoFoco .icoemo').count()) === 1, await titulo(pg));
      R.ok('a janela começa com o ícone atual da área, sem a dica "segue o módulo" (a área sempre tem um ícone) e sem "Voltar ao padrão"', (await valor(pg)) === base.icone && !/segue/.test(await dica(pg)) && (await pg.locator('#fIcoFoco [data-a="sub-padrao"]').count()) === 0, (await valor(pg)) + ' | ' + (await dica(pg)));
      await escolhe(pg, 'Geral', 'star');
      await salva(pg);
      R.ok('escolher a estrela e salvar troca o ícone da área (fica guardado nela)', (await pg.evaluate((id) => areaById(id).icon, base.area)) === 'star');
      R.ok('o cabeçalho mostra o ícone novo na hora', await tem(cab(pg, base.nome).locator('.fpill'), 'star'));
      R.ok('a janela fecha e a lista continua aberta (nada dobrou)', (await pg.evaluate(() => document.querySelector('#modal').hidden)) && (await cab(pg, base.nome).locator('.ftfo').getAttribute('aria-expanded')) === 'true');

      // com um emoji
      await abre(pg, cab(pg, base.nome).locator('.ftic'));
      await pg.fill('#fIcoFoco .icoemo', '🫀');
      await salva(pg);
      R.ok('um emoji também serve: fica guardado como "e:🫀" e aparece no cabeçalho', (await pg.evaluate((id) => areaById(id).icon, base.area)) === 'e:🫀' && (await tem(cab(pg, base.nome).locator('.fpill'), 'e:🫀')));
      await pg.evaluate(() => ACT['ar-manage']());
      await pg.waitForTimeout(250);
      R.ok('a lista "Grandes áreas" (botão Áreas) também mostra o emoji', await pg.evaluate((n) => { const l = [...document.querySelectorAll('#sheet .nkrow')].find((x) => x.textContent.indexOf(n) >= 0); return !!l && !!l.querySelector('.fpill .emo') && l.querySelector('.fpill .emo').textContent === '🫀'; }, base.nome));
      await pg.evaluate(() => ACT['modal-close']());
      await pg.waitForTimeout(200);

      // sobrevive ao recarregar
      await pg.reload({ waitUntil: 'load' });
      await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
      await pg.waitForTimeout(500);
      R.ok('depois de recarregar a página, a área continua com o emoji', (await pg.evaluate((id) => areaById(id).icon, base.area)) === 'e:🫀');
      R.ok('sem erros de página (grande área)', erros.length === 0, erros.join(' | '));
      await ctx.close();
    }

    // =========================================================== computador: a subárea
    {
      const { ctx, pg, erros } = await novaPagina(nav);
      await abrir(pg, SITE);
      await irFocos(pg);
      const base = await achaBase(pg);
      R.ok('sem escolha, a subárea Cardiologia mostra o coração (o ícone do nome do módulo)', await tem(lin(pg, base.nome, base.mod).locator('.ftmod'), 'heart'));

      await pg.evaluate(() => { UI.icoTab = 'Saúde'; });
      await abre(pg, lin(pg, base.nome, base.mod).locator('.ftic'));
      R.ok('o botão da subárea abre a janela "Ícone da subárea <nome>"', (await titulo(pg)) === 'Ícone da subárea ' + base.mod, await titulo(pg));
      R.ok('sem escolha própria a janela deixa o campo vazio, destaca o coração, explica que segue o nome e não oferece "Voltar ao padrão"', (await valor(pg)) === '' && (await pg.locator('#fIcoFoco .lki.on[data-i="heart"]').count()) === 1 && (await pg.locator('#fIcoFoco [data-a="sub-padrao"]').count()) === 0 && /segue o nome da subárea/.test(await dica(pg)), (await valor(pg)) + ' | ' + (await dica(pg)));
      await escolhe(pg, 'Geral', 'star');
      await salva(pg);
      const m1 = await mods(pg);
      R.ok('a escolha fica guardada em S.prefs.modIcons, na chave "área|módulo"', !!m1 && m1[base.chave] === 'star' && Object.keys(m1).length === 1, JSON.stringify(m1));
      R.ok('o cabeçalho da subárea mostra a estrela', await tem(lin(pg, base.nome, base.mod).locator('.ftmod'), 'star'));
      const st1 = await pg.evaluate((id) => { const f = focoById(id); return { icone: focoStyle(f).icon, pill: focoPill(f).indexOf(ic('star', 13)) >= 0, pseudo: focoStyle(focoById(modTok(f.area, f.mod))).icon }; }, base.foco);
      R.ok('todos os focos da subárea passam a usar a estrela (etiquetas de foco em tarefas, eventos e notas), inclusive "toda a subárea"', st1.icone === 'star' && st1.pill && st1.pseudo === 'star', JSON.stringify(st1));
      R.ok('o ícone que o foco tem por conta própria continua valendo mais que o da subárea', await pg.evaluate((id) => { const f = focoById(id); f.icon = 'flask'; const a = focoStyle(f).icon; delete f.icon; return a === 'flask' && focoStyle(f).icon === 'star'; }, base.foco));
      R.ok('outra subárea não muda (Pneumologia segue com os pulmões)', await pg.evaluate(() => { const f = S.focos.find((x) => /pneumolog/i.test(x.mod)); return !f || focoStyle(f).icon === 'lungs'; }));

      // voltar ao padrão
      await abre(pg, lin(pg, base.nome, base.mod).locator('.ftic'));
      R.ok('com escolha própria a janela mostra a estrela e oferece "Voltar ao padrão"', (await valor(pg)) === 'star' && (await pg.locator('#fIcoFoco [data-a="sub-padrao"]').count()) === 1);
      await pg.locator('#fIcoFoco [data-a="sub-padrao"]').click();
      await pg.waitForFunction(() => document.querySelector('#modal').hidden, null, { timeout: 4000 });
      await pg.waitForTimeout(250);
      R.ok('"Voltar ao padrão" apaga a escolha (nada sobra em S.prefs) e o coração volta', (await mods(pg)) === null && (await tem(lin(pg, base.nome, base.mod).locator('.ftmod'), 'heart')));

      // escolher justo o ícone automático não guarda nada
      await abre(pg, lin(pg, base.nome, base.mod).locator('.ftic'));
      await escolhe(pg, 'Saúde', 'heart');
      await salva(pg);
      R.ok('escolher o mesmo ícone que o nome já dá não guarda nada (o padrão não vira escolha)', (await mods(pg)) === null);

      // subárea sem ícone pelo nome ("Princípios"): começa sem ícone e aceita um
      await pg.evaluate((a) => { if (!S.focos.some((x) => x.area === a && x.mod === 'Princípios')) S.focos.push({ id: 'fc_teste', area: a, mod: 'Princípios', name: 'Tema de teste' }); renderMain(); }, base.area);
      await pg.waitForTimeout(200);
      const svgs = () => lin(pg, base.nome, 'Princípios').locator('.ftmod svg').count();
      const n0 = await svgs();
      await abre(pg, lin(pg, base.nome, 'Princípios').locator('.ftic'));
      await escolhe(pg, 'Geral', 'star');
      await salva(pg);
      const n1 = await svgs();
      R.ok('"Princípios", que não tem ícone pelo nome, começa só com a seta e passa a mostrar o escolhido', n0 === 1 && n1 === 2 && await tem(lin(pg, base.nome, 'Princípios').locator('.ftmod'), 'star'), n0 + ' → ' + n1);
      await pg.evaluate(() => { delete S.prefs.modIcons; renderMain(); });
      await pg.waitForTimeout(150);

      // emoji na subárea
      await abre(pg, lin(pg, base.nome, base.mod).locator('.ftic'));
      await pg.fill('#fIcoFoco .icoemo', '🫀');
      await salva(pg);
      R.ok('um emoji na subárea: guardado como "e:🫀" e mostrado no cabeçalho', ((await mods(pg)) || {})[base.chave] === 'e:🫀' && (await tem(lin(pg, base.nome, base.mod).locator('.ftmod'), 'e:🫀')));

      // pelo teclado
      await pg.evaluate(() => { delete S.prefs.modIcons; renderMain(); });
      await pg.waitForTimeout(150);
      // o lápis fica escondido (opacidade 0) até o mouse chegar; o teclado não pode cair num botão invisível
      await pg.mouse.move(2, 2);
      await lin(pg, base.nome, base.mod).locator('.ftmod').focus();
      await pg.keyboard.press('Tab');
      await pg.waitForTimeout(350);
      const tab = await pg.evaluate(() => { const a = document.activeElement; return { ic: !!(a && a.classList.contains('ftic')), op: a ? getComputedStyle(a).opacity : null }; });
      R.ok('pelo teclado (Tab): o foco vai do nome da subárea para o lápis e ele aparece (opacidade 1, sem o mouse em cima)', tab.ic && tab.op === '1', JSON.stringify(tab));
      await lin(pg, base.nome, base.mod).locator('.ftic').focus();
      await pg.keyboard.press('Enter');
      await pg.waitForSelector('#fIcoFoco', { timeout: 4000 });
      R.ok('pelo teclado: o botão recebe o foco e Enter abre a janela', (await titulo(pg)) === 'Ícone da subárea ' + base.mod);
      await pg.keyboard.press('Escape');
      await pg.waitForTimeout(250);
      R.ok('Esc fecha a janela sem mudar nada', (await pg.evaluate(() => document.querySelector('#modal').hidden)) && (await mods(pg)) === null);

      // o formulário do foco continua igual (a dica antiga só muda nas janelas novas)
      await pg.evaluate(() => ACT['ft-new']());
      await pg.waitForSelector('#fFoco', { timeout: 4000 });
      R.ok('o formulário de foco segue com a dica "opcional: sem escolher, segue o módulo"', /opcional: sem escolher, segue o módulo/.test(await pg.evaluate(() => document.querySelector('#fFoco .icopick > span').textContent)));
      await pg.evaluate(() => ACT['modal-close']());
      R.ok('sem erros de página (subárea)', erros.length === 0, erros.join(' | '));
      await ctx.close();
    }

    // =========================================================== dados: limpeza ao carregar e áreas repetidas
    {
      const { ctx, pg, erros } = await novaPagina(nav);
      await abrir(pg, SITE);
      const d = await pg.evaluate(() => {
        const lixo = normalize({ prefs: { modIcons: { 'a|b': 'star', 'c': 'star', 'd|e': '<img src=x onerror=alert(1)>', 'f|g': 42, 'h|i': 'constructor', 'j|k': 'e:🫀', 'l|m': 'e:muito-comprido-mesmo', '|n': 'star', 'o|p': 'nao-existe-esse-icone' } } }).prefs.modIcons;
        const vazio = normalize({ prefs: { modIcons: { 'x|y': '<b>' } } }).prefs;
        const solto = normalize({ prefs: { modIcons: 'star' } }).prefs;
        const lista = normalize({ prefs: { modIcons: ['star'] } }).prefs;
        const limpo = normalize({}).prefs;
        // duas áreas com o mesmo nome: a que sobra herda as escolhas da outra (e a escolha que a sobrevivente já tinha vence)
        const st = normalize({ areas: [{ id: 'A1', name: 'Cirurgia', icon: 'tag', color: '#111111' }, { id: 'A2', name: 'Cirurgia', icon: 'tag', color: '#111111' }], focos: [{ id: 'f1', area: 'A2', mod: 'Trauma', name: 'ATLS' }, { id: 'f2', area: 'A1', mod: 'Hérnias', name: 'Hérnia inguinal' }], prefs: { modIcons: { 'A2|Trauma': 'star', 'A1|Hérnias': 'flask', 'A2|Hérnias': 'heart' } } });
        return { lixo, vazio: 'modIcons' in vazio, solto: 'modIcons' in solto, lista: 'modIcons' in lista, limpo: 'modIcons' in limpo, areas: st.areas.map((a) => a.id), dedup: st.prefs.modIcons, focoArea: st.focos.map((f) => f.area) };
      });
      R.ok('ao carregar, só ficam os ícones de subárea válidos (chave "área|módulo" e ícone da biblioteca ou emoji curto); nome de propriedade do JavaScript, html e número caem', JSON.stringify(d.lixo) === JSON.stringify({ 'a|b': 'star', 'j|k': 'e:🫀' }), JSON.stringify(d.lixo));
      R.ok('sem nenhum ícone válido (ou com o campo malformado) a chave nem existe em S.prefs', !d.vazio && !d.solto && !d.lista && !d.limpo, JSON.stringify(d));
      R.ok('áreas repetidas viram uma só e a escolha da subárea passa para a que fica (a escolha que ela já tinha vence)', d.areas.length === 1 && d.areas[0] === 'A1' && JSON.stringify(d.dedup) === JSON.stringify({ 'A1|Trauma': 'star', 'A1|Hérnias': 'flask' }) && d.focoArea.every((a) => a === 'A1'), JSON.stringify(d));
      R.ok('sem erros de página (dados)', erros.length === 0, erros.join(' | '));
      await ctx.close();
    }

    // =========================================================== tema escuro
    {
      const { ctx, pg, erros } = await novaPagina(nav);
      await abrir(pg, SITE, { tema: 'dark' });
      await irFocos(pg);
      const base = await achaBase(pg);
      await lin(pg, base.nome, base.mod).hover();
      await pg.waitForTimeout(350);
      const v = await lin(pg, base.nome, base.mod).locator('.ftic').evaluate((b) => { const cs = getComputedStyle(b); return { op: cs.opacity, cor: cs.color, bg: getComputedStyle(document.body).backgroundColor }; });
      const lum = (c) => { const x = (/rgba?\((\d+), (\d+), (\d+)/.exec(c) || []).slice(1, 4).map(Number).map((n) => { n /= 255; return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4); }); return 0.2126 * x[0] + 0.7152 * x[1] + 0.0722 * x[2]; };
      const ct = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
      R.ok('no escuro o botão aparece ao passar o mouse e o lápis tem contraste de 3 para 1 com o fundo', v.op === '1' && ct(v.cor, v.bg) >= 3, JSON.stringify(v) + ' ' + ct(v.cor, v.bg).toFixed(2));
      await lin(pg, base.nome, base.mod).locator('.ftic').click();
      await pg.waitForSelector('#fIcoFoco', { timeout: 4000 });
      R.ok('a janela abre no escuro com o seletor e os botões', (await pg.locator('#fIcoFoco button.primary').count()) === 1 && (await pg.locator('#fIcoFoco .lki').count()) > 10);
      await pg.evaluate(() => ACT['modal-close']());
      R.ok('sem erros de página (escuro)', erros.length === 0, erros.join(' | '));
      await ctx.close();
    }

    // =========================================================== celular
    {
      const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      await abrir(pg, SITE);
      await irFocos(pg);
      const base = await achaBase(pg);
      const a = await cab(pg, base.nome).locator('.ftic').evaluate((x) => { const r = x.getBoundingClientRect(); return { op: getComputedStyle(x).opacity, dentro: r.right <= innerWidth && r.left >= 0, w: Math.round(r.width), h: Math.round(r.height) }; });
      const m = await lin(pg, base.nome, base.mod).locator('.ftic').evaluate((x) => { const r = x.getBoundingClientRect(); return { op: getComputedStyle(x).opacity, dentro: r.right <= innerWidth && r.left >= 0, w: Math.round(r.width), h: Math.round(r.height) }; });
      const lado = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      R.ok('no celular (sem mouse) os botões ficam sempre à vista, dentro da tela e sem rolar para o lado', +a.op > 0.5 && +m.op > 0.5 && a.dentro && m.dentro && lado <= 1 && a.w >= 24 && a.h >= 24 && m.w >= 24 && m.h >= 24, JSON.stringify({ a, m, lado }));
      await lin(pg, base.nome, base.mod).locator('.ftic').tap();
      await pg.waitForSelector('#fIcoFoco', { timeout: 4000 });
      R.ok('tocar no botão abre a janela da subárea, que cabe na tela', await pg.evaluate(() => { const r = document.querySelector('#fIcoFoco').getBoundingClientRect(); return r.right <= innerWidth + 1 && r.left >= -1; }));
      await pg.locator('#fIcoFoco .icotabs button[data-g="Geral"]').tap();
      await pg.locator('#fIcoFoco .lki[data-i="star"]').tap();
      await pg.locator('#fIcoFoco button.primary').tap();
      await pg.waitForFunction(() => document.querySelector('#modal').hidden, null, { timeout: 4000 });
      R.ok('e o toque escolhe e salva (estrela na subárea)', ((await mods(pg)) || {})[base.chave] === 'star');
      R.ok('sem erros de página (celular)', erros.length === 0, erros.join(' | '));
      await ctx.close();
    }

  } finally { await nav.close(); }
  R.resumo();
})().catch((err) => { console.error(err); process.exitCode = 1; });
