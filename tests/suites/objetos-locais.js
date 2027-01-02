// Objetos: onde cada objeto está (Bolsa-Pasta, Mochila, Mobi-Fiat, Casa ou sem local) e os sprites que identificam cada um.
// Ajustes › Objetos ganha o cartão "Onde está cada objeto" (um grupo por lugar; tocar num objeto abre o menu para mudar de lugar) e cada
// linha da lista mostra o sprite e o lugar atual. Os 13 sprites (sprites/*.webp, 128×128 sem fundo) também aparecem no formulário de atividade,
// em "Para levar neste dia" e na lista "O que levar no dia" do evento, cada objeto com uma etiqueta do lugar onde está (com o sprite do lugar).
// Os dados são os de exemplo do site; o relógio da página fica em 23/12/2026. A escolha do sprite de cada objeto tem o próprio teste (objetos-sprite-proprio).
'use strict';
const fs = require('fs');
const path = require('path');
const { SITE, RAIZ, SAIDA, abrirNavegador, novaPagina, abrir, resultados, lerSw } = require('../lib');
const R = resultados('Objetos: onde está cada objeto e sprites');

const ARQUIVOS = ['carro', 'casa', 'celular', 'cracha', 'cracha-hms', 'estetoscopio', 'fones', 'jaleco', 'mochila', 'notebook', 'pasta', 'ssd', 'tab'];
const irObjetos = async (pg) => { await pg.evaluate(() => { UI.ajTab = 'objs'; ACT['tab-go']({ dataset: { v: 'ajustes' } }); }); await pg.waitForTimeout(500); };
const grupos = (pg) => pg.evaluate(() => [...document.querySelectorAll('.olc')].map((c) => ({
  nome: c.querySelector('h4 > span:not(.count)').textContent, n: Number(c.querySelector('h4 .count').textContent),
  objs: [...c.querySelectorAll('.olo')].map((b) => b.textContent.trim()), vazio: !!c.querySelector('.olb > .muted') })));
const menu = (pg) => pg.evaluate(() => [...document.querySelectorAll('#hintpop .mnu-row')].map((r) => r.querySelector('.mnu-t').textContent + ':' + r.getAttribute('aria-checked')));
const faces = (pg) => pg.evaluate(() => Object.fromEntries([...document.querySelectorAll('.irow')].map((r) => {
  const n = r.querySelector('.in b').textContent, im = r.querySelector('.in > .sprb > img.spr');
  return [n, im ? im.getAttribute('src').replace('sprites/', '').replace('.webp', '') + ':' + im.naturalWidth : (r.querySelector('.in > .sprb > .spr.ph') ? 'ph' : 'nada')];
})));
const chip = (pg, nome) => pg.locator('.olo[aria-label^="' + nome + ',"]');
// o menu fecha quando a página rola; quem toca já está com o objeto na tela, então o teste rola antes e espera assentar
const abrir1 = async (pg, loc) => { await loc.scrollIntoViewIfNeeded(); await pg.waitForTimeout(200); await loc.click(); await pg.waitForTimeout(250); };
const lugarDe = (pg, nome) => pg.evaluate((n) => (S.items.find((i) => i.name === n) || {}).loc, nome);

(async () => {
  fs.mkdirSync(path.join(SAIDA, 'pr13'), { recursive: true });
  const nav = await abrirNavegador();

  // ------------------------------------------------ arquivos
  {
    const dir = path.join(RAIZ, 'sprites');
    const webps = fs.readdirSync(dir).filter((f) => /\.webp$/.test(f)).map((f) => f.replace('.webp', '')).sort();
    R.ok('a pasta sprites/ tem os 13 sprites (.webp): os 10 do primeiro lote, a casa, o notebook e o crachá azul do HMS', webps.join() === ARQUIVOS.join(), webps.join());
    const sw = lerSw();
    const faltam = ARQUIVOS.filter((n) => !(sw.SHELL || []).includes('sprites/' + n + '.webp'));
    R.ok('o service worker guarda os 13 sprites na instalação (SHELL), para aparecerem sem internet', faltam.length === 0, 'faltam ' + faltam.join());
    const tam = ARQUIVOS.map((n) => [n, fs.statSync(path.join(dir, n + '.webp')).size]);
    R.ok('cada sprite é leve (menos de 24 KB) e o lote inteiro pesa menos de 200 KB', tam.every((x) => x[1] < 24 * 1024) && tam.reduce((a, x) => a + x[1], 0) < 200 * 1024, JSON.stringify(tam));
  }

  // ------------------------------------------------ computador, tema claro
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 1280, height: 900 } });
    await abrir(pg, SITE);

    const cat = await pg.evaluate((arq) => ({
      locais: LOCAIS.map((l) => l.nome).join(), sps: LOCAIS.map((l) => l.sp).filter(Boolean), chaves: SPRITES.map((x) => x[0]), biblioteca: SPRITE_LIB.map((x) => x[0]),
      norm: normalize({ items: [{ id: 'a', name: 'A', loc: 'mochila' }, { id: 'b', name: 'B', loc: 'xyz' }, { id: 'c', name: 'C' }, { id: 'd', name: 'D', loc: 'casa' }, { id: 'e', name: 'E', loc: 'carro' }, { id: 'f', name: 'F', loc: 'pasta' }] }).items.slice(0, 6).map((i) => i.loc).join('|') }), ARQUIVOS);
    R.ok('os quatro lugares são Bolsa-Pasta, Mochila, Mobi-Fiat e Casa, nessa ordem', cat.locais === 'Bolsa-Pasta,Mochila,Mobi-Fiat,Casa', cat.locais);
    R.ok('todo sprite citado no código (dos objetos, dos lugares e da biblioteca de escolha) existe como arquivo, e todo arquivo é citado', [...new Set(cat.sps.concat(cat.chaves, cat.biblioteca))].sort().join() === ARQUIVOS.join(), [...new Set(cat.sps.concat(cat.chaves, cat.biblioteca))].sort().join());
    R.ok('a biblioteca de escolha tem os 13 sprites, cada um uma vez, e todo lugar tem sprite (a Casa também)', cat.biblioteca.slice().sort().join() === ARQUIVOS.join() && cat.sps.length === 4, cat.biblioteca.join() + ' | ' + cat.sps.join());
    R.ok('ao carregar os dados, o local é um dos quatro ou vazio: o que vinha sem local ou com valor inválido fica sem local', cat.norm === 'mochila|||casa|carro|pasta', cat.norm);

    await irObjetos(pg);
    const card = await pg.evaluate(() => { const c = document.querySelector('#main .card.sec'); return c ? c.querySelector('h3').textContent : ''; });
    R.ok('Ajustes › Objetos abre pelo cartão "Onde está cada objeto"', card === 'Onde está cada objeto', card);
    const g0 = await grupos(pg), total = await pg.evaluate(() => S.items.length);
    R.ok('há um grupo por lugar (Bolsa-Pasta, Mochila, Mobi-Fiat, Casa) e, enquanto houver objeto sem lugar, o grupo "Sem local"', g0.map((x) => x.nome).join() === 'Bolsa-Pasta,Mochila,Mobi-Fiat,Casa,Sem local', g0.map((x) => x.nome).join());
    const hs = await pg.evaluate(() => [...document.querySelectorAll('.olc:not(.sem) h4 > img.spr')].map((i) => i.getAttribute('src').replace('sprites/', '').replace('.webp', '')).join());
    R.ok('cada lugar mostra o próprio sprite no título do grupo: Bolsa-Pasta (pasta), Mochila, Mobi-Fiat (carro) e Casa', hs === 'pasta,mochila,carro,casa', hs);
    R.ok('no começo todos os objetos estão sem local, e os lugares mostram "Nada aqui."', g0[4].n === total && g0[4].objs.length === total && g0.slice(0, 4).every((x) => x.n === 0 && x.vazio), JSON.stringify(g0.map((x) => x.n)));

    const sem0 = await pg.evaluate(() => {
      const antes = S.items.map((i) => i.loc || '');
      S.items.forEach((i) => { i.loc = 'casa'; }); renderMain();
      const r = { n: document.querySelectorAll('.olc').length, temSem: !!document.querySelector('.olc.sem') };
      S.items.forEach((i, k) => { i.loc = antes[k]; }); renderMain();
      r.depois = document.querySelectorAll('.olc').length; return r;
    });
    R.ok('quando todo objeto tem lugar o grupo "Sem local" some (4 grupos), e ele volta quando algum fica sem lugar (5 grupos)', sem0.n === 4 && !sem0.temSem && sem0.depois === 5, JSON.stringify(sem0));

    await pg.waitForTimeout(400);
    const f0 = await faces(pg);
    const esp = { 'Jaleco': 'jaleco:128', 'Estetoscópio Littman Classic III': 'estetoscopio:128', 'Samsung Tab S9 (Tablet)': 'tab:128', 'Samsung S24 FE (Telefone)': 'celular:128', 'Samsung Buds Core (Fones)': 'fones:128',
      'Crachá Institucional - HRBA': 'cracha:128', 'Crachá Institucional - HMS': 'cracha-hms:128', 'Mochila': 'mochila:128', 'Pasta': 'pasta:128', 'Bolsa 2 - Pasta': 'pasta:128',
      'Notebook Samsung Book 4 i5 (Notebook)': 'notebook:128', 'Chave do Carro Palio Fire': 'carro:128',
      'Carteira': 'ph', 'Mouse Logitech': 'ph', 'Samsung Galaxy Watch Ultra (Relógio)': 'ph', 'Bolsa 1 - Tradicional': 'ph', 'Caderno Inteligente': 'ph' };
    const ruins = Object.keys(esp).filter((n) => f0[n] !== esp[n]).map((n) => n + ' → ' + f0[n] + ' (esperado ' + esp[n] + ')');
    R.ok('cada objeto com sprite o mostra carregado (jaleco, estetoscópio, tab, celular, fones, notebook, crachá amarelo do HRBA e azul do HMS, chave do carro, mochila e pastas) e os outros ficam com o quadradinho neutro', ruins.length === 0, ruins.join('; '));
    R.ok('o crachá do HMS é o azul e o do HRBA continua o amarelo (dois arquivos diferentes)', f0['Crachá Institucional - HMS'].split(':')[0] !== f0['Crachá Institucional - HRBA'].split(':')[0], f0['Crachá Institucional - HMS'] + ' | ' + f0['Crachá Institucional - HRBA']);
    const ssd = await pg.evaluate(() => { S.items.push({ id: 'tst_ssd', name: 'SSD Samsung T7', group: 'Eletrônicos', apps: [], inside: [] }); renderMain(); const r = [...document.querySelectorAll('.irow')].find((x) => /SSD/.test(x.textContent)); return r && r.querySelector('.in img.spr').getAttribute('src'); });
    R.ok('um objeto chamado "SSD…" ganha o sprite do SSD', ssd === 'sprites/ssd.webp', ssd);
    const porNome = await pg.evaluate(() => ['SSD Samsung T7', 'Jaleco branco', 'AirPods Pro', 'iPhone 15', 'Pasta Executiva', 'Bolsa 2 - Pasta', 'Pasta do estágio', 'Pasta de dente', 'Pasta térmica', 'Pasta dental', 'Tabela de horários', 'Fonte do notebook', 'Caneta',
      'Notebook Dell', 'MacBook Air', 'Crachá HMS', 'Crachá - hms', 'Crachá do HRBA', 'Chave do Carro Palio Fire', 'Documento do Mobi-Fiat', 'Cartão do carro', 'Cartão de visita'].map((n) => n + ':' + (spriteDe({ name: n }) || '-')).join('|'));
    R.ok('o sprite vem do nome sem confundir: SSD, jaleco, AirPods, iPhone, pastas de couro, notebooks (só quando o objeto é o notebook), crachá azul (HMS) e amarelo (outros) e tudo do carro têm sprite; "Pasta de dente", "Pasta térmica", "Tabela…", "Fonte do notebook", "Cartão de visita" e "Caneta" não', porNome === 'SSD Samsung T7:ssd|Jaleco branco:jaleco|AirPods Pro:fones|iPhone 15:celular|Pasta Executiva:pasta|Bolsa 2 - Pasta:pasta|Pasta do estágio:pasta|Pasta de dente:-|Pasta térmica:-|Pasta dental:-|Tabela de horários:-|Fonte do notebook:-|Caneta:-|Notebook Dell:notebook|MacBook Air:notebook|Crachá HMS:cracha-hms|Crachá - hms:cracha-hms|Crachá do HRBA:cracha|Chave do Carro Palio Fire:carro|Documento do Mobi-Fiat:carro|Cartão do carro:carro|Cartão de visita:-', porNome);
    await pg.evaluate(() => { S.items = S.items.filter((i) => i.id !== 'tst_ssd'); renderMain(); });

    // o sprite é uma imagem de verdade: 128×128, com fundo transparente nos cantos e desenho no meio
    const px = await pg.evaluate(async (arq) => {
      const out = {};
      for (const n of arq) {
        const im = new Image(); im.src = 'sprites/' + n + '.webp'; await im.decode();
        const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height).data; let opacos = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) opacos++;
        const cantos = [0, c.width - 1].flatMap((a) => [0, c.height - 1].map((b) => d[(b * c.width + a) * 4 + 3]));
        out[n] = { w: im.naturalWidth, h: im.naturalHeight, cantos: Math.max(...cantos), ocupa: Math.round(100 * opacos / (c.width * c.height)) };
      }
      return out;
    }, ARQUIVOS);
    const ruimPx = ARQUIVOS.filter((n) => px[n].w !== 128 || px[n].h !== 128 || px[n].cantos !== 0 || px[n].ocupa < 15 || px[n].ocupa > 85);
    R.ok('os 13 sprites têm 128×128 px, cantos transparentes e o desenho ocupa entre 15% e 85% da área (nada cortado nem minúsculo)', ruimPx.length === 0, ruimPx.map((n) => n + JSON.stringify(px[n])).join('; '));
    await pg.screenshot({ path: path.join(SAIDA, 'pr13', 'objetos-inicio.png') });

    // tocar num objeto abre o menu com os quatro lugares e "Sem local"
    await abrir1(pg, chip(pg, 'Jaleco'));
    const m0 = await menu(pg);
    R.ok('tocar no Jaleco abre o menu: Bolsa-Pasta, Mochila, Mobi-Fiat, Casa e Sem local (marcado, porque ainda não tem lugar)', m0.join() === 'Bolsa-Pasta:false,Mochila:false,Mobi-Fiat:false,Casa:false,Sem local:true', m0.join());
    const msp = await pg.evaluate(() => [...document.querySelectorAll('#hintpop .mnu-row img.spr')].map((i) => i.getAttribute('src').replace('sprites/', '').replace('.webp', '')).join());
    R.ok('no menu de lugares cada opção traz o sprite do lugar (Bolsa-Pasta, Mochila, Mobi-Fiat e Casa)', msp === 'pasta,mochila,carro,casa', msp);
    const ex = await chip(pg, 'Jaleco').getAttribute('aria-expanded');
    const hp = await pg.evaluate(() => [...document.querySelectorAll('.olo, .iloc')].filter((b) => b.getAttribute('aria-haspopup') !== 'menu').length);
    R.ok('o botão avisa que o menu está aberto (aria-expanded) e todo botão de lugar diz que abre um menu (aria-haspopup)', ex === 'true' && hp === 0, ex + ' | sem aria-haspopup: ' + hp);
    await pg.click('#hintpop .mnu-row[data-v="mochila"]'); await pg.waitForTimeout(300);
    const g1 = await grupos(pg), l1 = await lugarDe(pg, 'Jaleco'), foco1 = await pg.evaluate(() => document.activeElement.getAttribute('aria-label'));
    R.ok('escolher Mochila guarda o lugar do Jaleco e ele sai de "Sem local" e vai para o grupo Mochila', l1 === 'mochila' && g1[1].objs.join() === 'Jaleco' && g1[1].n === 1 && g1[4].n === total - 1 && !g1[4].objs.includes('Jaleco'), JSON.stringify([l1, g1[1], g1[4].n]));
    R.ok('depois de mover, o foco vai para o objeto no novo lugar (quem usa o teclado não se perde)', /^Jaleco, Mochila/.test(foco1 || ''), foco1);
    const linha = await pg.evaluate(() => { const r = [...document.querySelectorAll('.irow')].find((x) => x.querySelector('.in b').textContent === 'Jaleco'); return r.querySelector('.iloc').textContent.trim() + '|' + r.querySelector('.iloc').getAttribute('aria-label'); });
    R.ok('a linha do Jaleco na lista mostra o lugar atual (Mochila)', linha === 'Mochila|Local de Jaleco: Mochila. Mudar', linha);

    // a linha da lista também muda o lugar
    await pg.evaluate(() => { [...document.querySelectorAll('.irow')].find((x) => x.querySelector('.in b').textContent === 'Jaleco').querySelector('.iloc').scrollIntoView({ block: 'center' }); });
    await abrir1(pg, pg.locator('.iloc[aria-label^="Local de Jaleco"]'));
    const m1 = await menu(pg);
    R.ok('o menu da linha é o mesmo, agora com a Mochila marcada', m1.join() === 'Bolsa-Pasta:false,Mochila:true,Mobi-Fiat:false,Casa:false,Sem local:false', m1.join());
    await pg.click('#hintpop .mnu-row[data-v="casa"]'); await pg.waitForTimeout(300);
    const g2 = await grupos(pg);
    R.ok('pela linha da lista o Jaleco vai para Casa (sai da Mochila, que volta a mostrar "Nada aqui.")', (await lugarDe(pg, 'Jaleco')) === 'casa' && g2[3].objs.join() === 'Jaleco' && g2[1].n === 0 && g2[1].vazio, JSON.stringify([g2[3], g2[1]]));

    // teclado: Enter abre o menu (foco no primeiro item), setas andam, Enter escolhe, Esc fecha sem mudar
    await pg.focus('.olo[aria-label^="Estetoscópio"]'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(250);
    const fk = await pg.evaluate(() => document.activeElement.closest('#hintpop') ? document.activeElement.querySelector('.mnu-t').textContent : 'fora');
    R.ok('Enter no objeto abre o menu e o foco vai para o primeiro lugar (Bolsa-Pasta)', fk === 'Bolsa-Pasta', fk);
    await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(300);
    R.ok('duas setas para baixo e Enter levam o estetoscópio ao Mobi-Fiat', (await lugarDe(pg, 'Estetoscópio Littman Classic III')) === 'carro', await lugarDe(pg, 'Estetoscópio Littman Classic III'));
    await pg.focus('.olo[aria-label^="Crachá Institucional - HRBA"]'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(200); await pg.keyboard.press('Escape'); await pg.waitForTimeout(250);
    const esc = await pg.evaluate(() => ({ menu: !!document.querySelector('#hintpop'), foco: document.activeElement.getAttribute('aria-label'), loc: S.items.find((i) => /HRBA/.test(i.name)).loc }));
    R.ok('Esc fecha o menu sem mudar nada e devolve o foco ao objeto', !esc.menu && /^Crachá Institucional - HRBA/.test(esc.foco || '') && esc.loc === '', JSON.stringify(esc));

    // uma bolsa não fica dentro dela mesma
    const opc = {};
    for (const n of ['Mochila', 'Pasta', 'Bolsa 2 - Pasta', 'Carteira', 'Chave do Carro Palio Fire']) { await abrir1(pg, chip(pg, n)); opc[n] = (await menu(pg)).map((x) => x.split(':')[0]).join(); await pg.keyboard.press('Escape'); await pg.waitForTimeout(150); }
    R.ok('a Mochila não tem a opção Mochila, a Pasta e a "Bolsa 2 - Pasta" não têm Bolsa-Pasta, e a Carteira e a chave do carro (que ganha o sprite do carro, mas não é o carro) têm todas', opc['Mochila'] === 'Bolsa-Pasta,Mobi-Fiat,Casa,Sem local' && opc['Pasta'] === 'Mochila,Mobi-Fiat,Casa,Sem local' && opc['Bolsa 2 - Pasta'] === 'Mochila,Mobi-Fiat,Casa,Sem local' && opc['Carteira'] === 'Bolsa-Pasta,Mochila,Mobi-Fiat,Casa,Sem local' && opc['Chave do Carro Palio Fire'] === 'Bolsa-Pasta,Mochila,Mobi-Fiat,Casa,Sem local', JSON.stringify(opc));

    // valores inválidos são ignorados; "Sem local" limpa
    const inv = await pg.evaluate(() => { const it = S.items.find((i) => i.name === 'Carteira'); ACT['item-move']({ dataset: { id: it.id, v: 'lua' } }); const a = it.loc; ACT['item-move']({ dataset: { id: it.id, v: 'pasta' } }); const b = it.loc; ACT['item-move']({ dataset: { id: it.id, v: '' } }); return [a, b, it.loc]; });
    R.ok('um lugar que não existe é ignorado; escolher Sem local limpa o lugar', inv.join('|') === '|pasta|', inv.join('|'));

    // guardado: recarregar mantém
    await pg.evaluate(() => { ACT['item-move']({ dataset: { id: S.items.find((i) => i.name === 'Samsung Tab S9 (Tablet)').id, v: 'pasta' } }); });
    await pg.waitForTimeout(300);
    await pg.reload({ waitUntil: 'load' });
    await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
    await pg.waitForTimeout(600);
    await irObjetos(pg);
    const g3 = await grupos(pg);
    R.ok('depois de recarregar, cada objeto continua no lugar em que foi deixado (Tab na Bolsa-Pasta, Jaleco em Casa, estetoscópio no Mobi-Fiat)', g3[0].objs.join() === 'Samsung Tab S9 (Tablet)' && g3[3].objs.join() === 'Jaleco' && g3[2].objs.join() === 'Estetoscópio Littman Classic III', JSON.stringify(g3.map((x) => x.objs)));
    await pg.screenshot({ path: path.join(SAIDA, 'pr13', 'objetos-locais.png') });

    // IA: o lugar vai junto com a lista de objetos
    const ia = await pg.evaluate(() => ({ txt: iaItens(), tool: pgRead('listar_materiais', {}).materiais.filter((m) => m.local).map((m) => m.nome + '=' + m.local) }));
    R.ok('o lugar vai junto quando a lista de objetos é enviada para a IA (no texto e na ferramenta listar_materiais)', /Jaleco \[local: Casa\]/.test(ia.txt) && /Estetoscópio Littman Classic III \[local: Mobi-Fiat\]/.test(ia.txt) && ia.tool.includes('Jaleco=Casa') && ia.tool.includes('Samsung Tab S9 (Tablet)=Bolsa-Pasta'), ia.txt.slice(0, 160) + ' | ' + ia.tool.join());

    // formulário de atividade e "Para levar neste dia": cada item em texto = nome | sprite do objeto | lugar onde está | sprite do lugar
    await pg.evaluate(() => {
      window.__lin = (e) => {
        const c = e.cloneNode(true), lt = c.querySelector('.oloc'), loc = lt ? lt.textContent.trim() : '-', lsp = lt && lt.querySelector('img') ? lt.querySelector('img').getAttribute('src') : '-';
        if (lt) lt.remove(); c.querySelectorAll('button').forEach((b) => b.remove());
        const im = c.querySelector('img.spr'); return [c.textContent.trim(), im ? im.getAttribute('src') : '-', loc, lsp].join('|');
      };
      ACT['act-new']();
    });
    await pg.waitForTimeout(500);
    const fo = await pg.evaluate(() => { const ks = [...document.querySelectorAll('#fAct .kit')].map((b) => window.__lin(b).split('|').slice(0, 2).join(':').replace(/:-$/, ':icone')); return ks; });
    R.ok('no formulário de atividade os kits Mochila e Pasta mostram o sprite (e a Bolsa 1 - Tradicional, sem sprite, o ícone de bolsa)', fo.some((x) => /^Mochila:sprites\/mochila\.webp/.test(x)) && fo.some((x) => /^Pasta:sprites\/pasta\.webp/.test(x)) && fo.some((x) => /^Bolsa 1 - Tradicional:icone/.test(x)), fo.join(' | '));
    await pg.evaluate(() => { document.querySelector('#bagIn').value = 'Samsung Tab S9 (Tablet)'; ACT['bagx-add'](); });
    await pg.waitForTimeout(250);
    const ch = await pg.evaluate(() => [...document.querySelectorAll('#bagsel .chip.on')].map((c) => window.__lin(c)));
    R.ok('um objeto avulso escolhido no formulário aparece com o sprite dele e, ao lado, o lugar onde está (Bolsa-Pasta, com o sprite da pasta)', ch.includes('Samsung Tab S9 (Tablet)|sprites/tab.webp|Bolsa-Pasta|sprites/pasta.webp'), ch.join(' ; '));
    await pg.evaluate(() => { document.querySelector('#bagIn').value = 'Carteira'; ACT['bagx-add'](); });
    await pg.waitForTimeout(200);
    const ch2 = await pg.evaluate(() => [...document.querySelectorAll('#bagsel .chip.on')].map((c) => window.__lin(c)));
    R.ok('um objeto sem sprite e sem lugar (Carteira) aparece só com o nome, sem etiqueta', ch2.includes('Carteira|-|-|-'), ch2.join(' ; '));
    const kl = await pg.evaluate(() => { const k = S.items.find((i) => i.name === 'Mochila'); ACT['item-move']({ dataset: { id: k.id, v: 'carro' } }); ACT['act-new'](); return [...document.querySelectorAll('#fAct .kit')].map((b) => window.__lin(b)).join(' ; '); });
    R.ok('o kit (guarda-objetos) também mostra onde está: a Mochila no Mobi-Fiat aparece com o sprite do carro ao lado', /Mochila\|sprites\/mochila\.webp\|Mobi-Fiat\|sprites\/carro\.webp/.test(kl) && /Pasta\|sprites\/pasta\.webp\|-\|-/.test(kl), kl);
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(250);
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(250);
    const par = await pg.evaluate(() => {
      const a = JSON.parse(JSON.stringify(S.acts[0])), j = S.items.find((i) => i.name === 'Jaleco'), c = S.items.find((i) => i.name === 'Carteira');
      Object.assign(a, { id: uid(), slots: [defaultSlot('2026-12-23', '07:00', '08:00')], done: {}, miss: {}, itemIds: [j.id, c.id], extras: [], stow: {}, kitIds: [] }); S.acts.push(a);
      UI.day = '2026-12-23'; UI.weekStart = '2026-12-21'; UI.view = 'dia'; ACT['tab-go']({ dataset: { v: 'semana' } }); commit();
      return [...document.querySelectorAll('.pill[data-a="pack-check"]')].map((p) => window.__lin(p));
    });
    await pg.waitForTimeout(300);
    R.ok('em "Para levar neste dia" o Jaleco aparece com o sprite e o lugar (Casa, com o sprite da casa) e a Carteira, que não tem nem um nem outro, sem nada a mais', par.includes('Jaleco|sprites/jaleco.webp|Casa|sprites/casa.webp') && par.includes('Carteira|-|-|-'), par.join(' ; '));
    const crt = await pg.evaluate(() => [...document.querySelectorAll('.nlist.nlc .orow > span')].map((s) => window.__lin(s)));
    R.ok('no cartão do evento a lista "O que levar no dia" mostra o sprite e o lugar do Jaleco (Casa) e a Carteira, que não tem, sem nada a mais', crt.includes('Jaleco|sprites/jaleco.webp|Casa|sprites/casa.webp') && crt.includes('Carteira|-|-|-'), crt.join(' ; '));
    const kits = await pg.evaluate(() => {
      const j = S.items.find((i) => i.name === 'Jaleco'), m = S.items.find((i) => i.name === 'Mochila'); j.inside = []; m.inside = [j.id]; m.loc = 'carro';
      const a = S.acts[S.acts.length - 1]; a.itemIds = [m.id, j.id]; a.stow = {}; commit();
      return [...document.querySelectorAll('.nlist.nlc .orow > span')].map((s) => window.__lin(s));
    });
    R.ok('o que vai dentro de uma bolsa do dia (o Jaleco na Mochila) não repete o lugar: só a Mochila mostra onde está (Mobi-Fiat)', kits.includes('Mochila|sprites/mochila.webp|Mobi-Fiat|sprites/carro.webp') && kits.some((x) => /^Jaleco\|sprites\/jaleco\.webp\|-\|-$/.test(x)), kits.join(' ; '));
    R.ok('nenhum erro de página no computador (claro)', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------ computador, tema escuro
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 1280, height: 900 } });
    await abrir(pg, SITE, { tema: 'dark' });
    await irObjetos(pg);
    await pg.evaluate(() => { ['Jaleco:casa', 'Samsung Tab S9 (Tablet):pasta', 'Mochila:carro', 'Samsung Buds Core (Fones):mochila', 'Estetoscópio Littman Classic III:mochila', 'Samsung S24 FE (Telefone):pasta'].forEach((x) => { const [n, v] = x.split(':'); ACT['item-move']({ dataset: { id: S.items.find((i) => i.name === n).id, v } }); }); });
    await pg.waitForTimeout(500);
    const esc = await pg.evaluate(() => { const im = document.querySelector('img.spr'); return { filtro: getComputedStyle(im).filter, tema: document.documentElement.dataset.theme }; });
    R.ok('no escuro os sprites ganham um contorno claro (drop-shadow) para os desenhos escuros não sumirem no fundo', esc.tema === 'dark' && /drop-shadow/.test(esc.filtro), JSON.stringify(esc));
    const cl = await pg.evaluate(() => { document.documentElement.dataset.theme = 'light'; const f = getComputedStyle(document.querySelector('img.spr')).filter; document.documentElement.dataset.theme = 'dark'; return f; });
    R.ok('no claro os sprites ficam como são (sem contorno)', cl === 'none', cl);
    await pg.screenshot({ path: path.join(SAIDA, 'pr13', 'objetos-escuro.png') });
    R.ok('nenhum erro de página no computador (escuro)', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------ celular
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await abrir(pg, SITE);
    await irObjetos(pg);
    await pg.evaluate(() => { ['Jaleco:casa', 'Samsung Tab S9 (Tablet):pasta', 'Mochila:carro', 'Samsung Buds Core (Fones):mochila', 'Estetoscópio Littman Classic III:mochila', 'Crachá Institucional - HRBA:pasta'].forEach((x) => { const [n, v] = x.split(':'); ACT['item-move']({ dataset: { id: S.items.find((i) => i.name === n).id, v } }); }); });
    await pg.waitForTimeout(500);
    const mb = await pg.evaluate(() => {
      const ol = document.querySelector('.ol'), w = document.documentElement.clientWidth;
      const fora = [...document.querySelectorAll('.olc, .olo, .irow, .iloc')].filter((e) => { const r = e.getBoundingClientRect(); return r.right > w + 1 || r.left < -1; }).length;
      return { rolagem: document.documentElement.scrollWidth - w, colunas: getComputedStyle(ol).gridTemplateColumns.split(' ').length, fora };
    });
    R.ok('no celular o cartão tem uma coluna, nada passa da largura da tela e não há rolagem lateral', mb.colunas === 1 && mb.fora === 0 && mb.rolagem <= 1, JSON.stringify(mb));
    await pg.tap('.olo[aria-label^="Jaleco,"]'); await pg.waitForTimeout(300);
    const mm = await pg.evaluate(() => { const p = document.querySelector('#hintpop'); const r = p && p.getBoundingClientRect(); return p ? { dentro: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, alvo: Math.min(...[...p.querySelectorAll('.mnu-row')].map((x) => x.getBoundingClientRect().height)) } : null; });
    R.ok('o menu de lugares cabe na tela do celular e cada opção tem ao menos 40 px de altura para o toque', mm && mm.dentro && mm.alvo >= 40, JSON.stringify(mm));
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(200);
    // cada linha da lista tem sempre duas linhas: em cima o nome (com editar e apagar na ponta); embaixo "guarda outros objetos" e o lugar
    const linhas = () => pg.evaluate(() => {
      const w = document.documentElement.clientWidth;
      const rs = [...document.querySelectorAll('.irow')].map((r) => {
        const f = r.querySelector('.in > .sprb'), nm = r.querySelector('.in > b, .in > .bagname'), op = r.querySelector('.iopts'), ga = r.querySelector('.in > .gact');
        if (!f || !nm || !op || !ga) return { falta: r.textContent.slice(0, 20) };
        const a = f.getBoundingClientRect(), n = nm.getBoundingClientRect(), o = op.getBoundingClientRect(), g = ga.getBoundingClientRect();
        return { nome: nm.textContent.trim().slice(0, 24), embaixo: o.top >= n.bottom - 2, acoesEmCima: g.bottom <= o.top + 2 && Math.abs((g.top + g.bottom) / 2 - (a.top + a.bottom) / 2) <= 26, umaLinha: o.height <= 46, cabe: o.right <= w && g.right <= w };
      });
      return { n: rs.length, ruins: rs.filter((x) => x.falta || !(x.embaixo && x.acoesEmCima && x.umaLinha && x.cabe)) };
    });
    const l390 = await linhas();
    await pg.setViewportSize({ width: 360, height: 800 }); await pg.waitForTimeout(400);
    const l360 = await linhas();
    await pg.setViewportSize({ width: 390, height: 844 }); await pg.waitForTimeout(400);
    R.ok('no celular (390 e 360 px) toda linha da lista de objetos tem o nome e as ações em cima e, embaixo, "guarda outros objetos" e o lugar, cada grupo numa linha só', l390.n >= 17 && l360.n === l390.n && l390.ruins.length === 0 && l360.ruins.length === 0, JSON.stringify({ l390: l390.ruins.slice(0, 3), l360: l360.ruins.slice(0, 3), n: l390.n }));
    await pg.evaluate(() => { document.querySelector('.irow').scrollIntoView({ block: 'start' }); window.scrollBy(0, -10); });
    await pg.screenshot({ path: path.join(SAIDA, 'pr13', 'objetos-celular.png') });
    await pg.evaluate(() => { document.querySelector('.ol').scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); });
    await pg.screenshot({ path: path.join(SAIDA, 'pr13', 'objetos-celular-lugares.png') });
    R.ok('nenhum erro de página no celular', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  await nav.close();
  process.exitCode = R.resumo() ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });
