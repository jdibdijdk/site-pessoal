// Lista de desejos: importar favoritos da Amazon e do Mercado Livre.
// A Amazon e o Mercado Livre não têm API aberta para listas pessoais; o caminho é um botão na barra de favoritos do navegador
// ("Enviar favoritos") que lê a página da loja já aberta e manda os itens para o site em #importar=…. Aqui o texto desse botão
// (wsImpMarcador) roda contra páginas de exemplo que imitam as lojas (tests/fixtures), sem internet, e a prévia e a importação são
// testadas no site de verdade. As páginas reais não podem ser abertas daqui: se a Amazon ou o Mercado Livre mudarem o leiaute,
// o que quebra é o leitor, e estes testes mostram onde.
'use strict';
const fs = require('fs');
const path = require('path');
const { SITE, EXTERNO, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');
const R = resultados('Desejos: importar favoritos');

const FX = path.join(__dirname, '..', 'fixtures');
const PAGINAS = {
  'https://www.amazon.com.br/hz/wishlist/ls/FIXA': 'favoritos-amazon.html',
  'https://www.amazon.com.br/hz/wishlist/ls/FIXB': 'favoritos-amazon-generico.html',
  'https://myaccount.mercadolivre.com.br/bookmarks/list': 'favoritos-ml.html'
};
const base64url = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const ITENS = [
  { t: 'Estetoscópio Littmann Classic III', u: 'https://www.amazon.com.br/dp/B000GCFZ8O', p: 1249, i: '' },
  { t: 'Kindle 11ª geração 16 GB (azul)', u: 'https://www.amazon.com.br/dp/B09SWV3BYH', p: 499, i: '' },
  { t: 'Fone de ouvido Sony WH-CH520 Bluetooth', u: 'https://www.amazon.com.br/dp/B0CJKL2345', p: 279, i: '' },
  { t: 'Livro: Harrison, Medicina Interna (21ª ed.)', u: 'https://www.amazon.com.br/dp/B0AAAA1111', p: 1089.9, i: '' },
  { t: 'Garrafa térmica Stanley 710 ml', u: 'https://www.amazon.com.br/dp/B0BBBB2222', p: 0, i: '' }
];
const PAYLOAD = { v: 1, loja: 'amazon', de: 'www.amazon.com.br', itens: ITENS };

// três desejos que já existem: o estetoscópio (preço da lista mais alto), o Kindle (mais baixo) e o fone, já comprado
const semear = (pg) => pg.evaluate(() => {
  const now = Date.now();
  const w = (id, title, url, price, status) => ({ id, title, url, store: 'Amazon', price, qty: 1, priority: 2, status, img: '', note: '', catId: '', created: now, boughtAt: status === 'comprado' ? now : 0, paid: status === 'comprado' ? price : 0, updated: now });
  S.wishes = [w('w1', 'Estetoscópio Littmann', 'https://www.amazon.com.br/Estetoscopio/dp/B000GCFZ8O/ref=sr_1_1?th=1', 1349, 'quero'),
    w('w2', 'Kindle', 'https://www.amazon.com.br/dp/B09SWV3BYH', 399, 'quero'),
    w('w3', 'Fone Sony', 'https://www.amazon.com.br/gp/product/B0CJKL2345', 300, 'comprado')];
  S.fin.goals = (S.fin.goals || []).filter((g) => g.id !== 'gTeste');
  S.fin.goals.push({ id: 'gTeste', name: 'Estetoscópio', target: 1349, start: 0, dep: [], wish: 'w1' });
  save();
});
const linhas = (pg) => pg.evaluate(() => [...document.querySelectorAll('#wsImp .fav-row')].map((r) => ({
  t: r.querySelector('b').textContent, sub: r.querySelector('small').textContent.replace(/\s+/g, ' '),
  tags: [...r.querySelectorAll('.fav-s')].map((x) => x.textContent.replace(/\s+/g, ' ')), marcado: r.querySelector('input').checked, livre: !r.querySelector('input').disabled
})));
const toastTxt = (pg) => pg.evaluate(() => document.querySelector('#toast').textContent);
const abrirDesejos = async (pg) => { await pg.evaluate(() => { ACT['tab-go']({ dataset: { v: 'desejos' } }); }); await pg.waitForTimeout(300); };

(async () => {
  const nav = await abrirNavegador();

  // ------------------------------------------------ o botão da barra de favoritos, contra as páginas de exemplo
  {
    const { ctx, pg, erros } = await novaPagina(nav);
    await ctx.route(EXTERNO, (r) => r.abort());
    await ctx.route(/media-amazon|mlstatic|\.(png|jpe?g|webp|gif)(\?|$)/, (r) => r.abort());
    await ctx.route((u) => PAGINAS[u.href], (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: fs.readFileSync(path.join(FX, PAGINAS[r.request().url()]), 'utf8') }));
    await abrir(pg, SITE);

    const m = await pg.evaluate(() => wsImpMarcador());
    const codigo = decodeURIComponent(m.slice('javascript:'.length));
    R.ok('o botão é um endereço javascript: que chama o leitor com o endereço deste site', m.startsWith('javascript:(') && codigo.startsWith('(function wsImpLer(SITE,FORCA){') && codigo.endsWith('("' + SITE + '")'), codigo.slice(0, 40) + ' … ' + codigo.slice(-40));
    const fn = codigo.slice(0, codigo.lastIndexOf('("'));
    R.ok('o texto do botão cabe numa linha só', !/\n/.test(codigo), codigo.length + ' caracteres');
    R.ok('o texto do botão não tem comentário (// ou /* */): numa linha só ele comeria o resto do código', !/(^|[\s;{}(),])\/\//.test(fn) && !/(^|[^\\])\/\*/.test(fn), fn.length);
    R.ok('o texto do botão não usa nada do site (S, UI, ACT, MSG, toast, esc…): ele roda na página da loja', !/(^|[^\w$.'])(S|UI|ACT|MSG|toast|esc|ic|money|LS)[.(\[]/.test(fn.replace(/'[^']*'|\/(?:\\.|[^\/\n])+\/[gi]*/g, '')), fn.length);
    R.ok('o texto do botão é JavaScript válido e cabe numa barra de favoritos (menos de 20 mil caracteres no endereço)', await pg.evaluate((c) => { try { new Function(c); return true; } catch (e) { return false; } }, codigo) && m.length < 20000, m.length);

    // fora de uma loja, o botão só avisa
    let aviso = '';
    pg.once('dialog', (d) => { aviso = d.message(); d.dismiss(); });
    await pg.evaluate(codigo);
    R.ok('numa página que não é da Amazon nem do Mercado Livre o botão só avisa e não cria painel', /Abra a sua lista de desejos da Amazon/.test(aviso) && (await pg.locator('#rotina-fav').count()) === 0, aviso);

    const loja = await ctx.newPage();
    const ler = async (url) => {
      await loja.goto(url);
      await loja.evaluate(codigo);
      await loja.waitForFunction(() => /Pronto para enviar|Não encontrei/.test((document.querySelector('#rotina-fav') || {}).innerText || ''), null, { timeout: 20000 });
      const painel = await loja.locator('#rotina-fav').innerText();
      const [pop] = await Promise.all([ctx.waitForEvent('page'), loja.click('#rotina-fav-go')]);
      const url2 = pop.url();
      await pop.waitForSelector('#wsImp .fav-row', { timeout: 15000 });
      await pop.waitForTimeout(300);
      const dados = await pop.evaluate(() => ({ tab: UI.tab, hash: location.hash, loja: UI.wsImp.lojaDados, itens: UI.wsImp.itens.map((x) => ({ t: x.t, u: x.u, p: x.p, img: /^https:\/\//.test(x.i), k: x.k, sel: x.sel })) }));
      await pop.close();
      return { url: url2, dados, painel, depois: await loja.locator('#rotina-fav').innerText() };
    };

    // Amazon (leiaute com li[data-itemid]): duplicado e recomendados ficam de fora
    let a = await ler('https://www.amazon.com.br/hz/wishlist/ls/FIXA');
    R.ok('Amazon: o painel conta 4 itens (o estetoscópio repetido e os recomendados não entram)', /4 itens encontrados/.test(a.painel) && /Enviar 4 itens/.test(a.painel), a.painel.replace(/\n/g, ' | '));
    R.ok('depois de enviar o painel avisa que a prévia abriu numa aba do site', /Enviado\. A prévia abriu/.test(a.depois), a.depois.replace(/\n/g, ' | '));
    R.ok('Amazon: abre o site com #importar= e a prévia vem na Lista de desejos', a.url.startsWith(SITE + '#importar=') && a.dados.tab === 'desejos' && a.dados.loja === 'amazon', a.url.slice(0, 70));
    R.ok('Amazon: o endereço do site é limpo ao abrir (a lista não fica no histórico)', a.dados.hash === '', a.dados.hash);
    R.ok('Amazon: títulos limpos (espaços repetidos viram um), ordem da lista',
      a.dados.itens.map((x) => x.t).join('|') === 'Estetoscópio Littmann Classic III|Kindle 11ª geração 16 GB (azul)|Fone de ouvido Sony WH-CH520 Bluetooth|Mochila antifurto para notebook 15,6 polegadas', a.dados.itens.map((x) => x.t).join('|'));
    R.ok('Amazon: endereço de cada item vira /dp/CÓDIGO (sem rastreio, com /gp/product e /dp/ misturados)',
      a.dados.itens.map((x) => x.u.replace('https://www.amazon.com.br/dp/', '')).join(',') === 'B000GCFZ8O,B09SWV3BYH,B0CJKL2345,B08XYZ1234', a.dados.itens.map((x) => x.u).join(','));
    R.ok('Amazon: preço pelo data-price, pelo .a-offscreen, 0 quando indisponível (-Infinity), e o preço sem rastreio de parcelas',
      a.dados.itens.map((x) => x.p).join(',') === '1249,499,0,159.9', a.dados.itens.map((x) => x.p).join(','));
    R.ok('Amazon: foto de cada item (a imagem de 1×1 de rastreio .gif é ignorada)', a.dados.itens.every((x) => x.img), JSON.stringify(a.dados.itens.map((x) => x.img)));
    R.ok('Amazon: tudo vem marcado, porque nada está na lista ainda', a.dados.itens.every((x) => x.sel));

    // Amazon (sem data-itemid): caminho genérico, que acha os links /dp/ e sobe até o cartão do produto
    a = await ler('https://www.amazon.com.br/hz/wishlist/ls/FIXB');
    R.ok('Amazon (outro leiaute): acha os 2 produtos pelos links /dp/ e pega o preço à vista, não a parcela de 10x',
      a.dados.itens.length === 2 && a.dados.itens.map((x) => x.p).join(',') === '1089.9,189.9' && a.dados.itens[0].t === 'Livro: Harrison, Medicina Interna (21ª ed.)', JSON.stringify(a.dados.itens.map((x) => [x.t, x.p])));

    // Mercado Livre
    a = await ler('https://myaccount.mercadolivre.com.br/bookmarks/list');
    R.ok('Mercado Livre: 3 itens (o link de rastreio click1. fica de fora) e a prévia abre na aba do Mercado Livre', a.dados.itens.length === 3 && a.dados.loja === 'ml', a.dados.itens.length + ' ' + a.dados.loja);
    R.ok('Mercado Livre: preço atual (sem o preço anterior riscado, sem o desconto e sem as parcelas), texto "R$ 1.199,00" e sem preço quando só há parcela',
      a.dados.itens.map((x) => x.p).join(',') === '389.9,1199,0', a.dados.itens.map((x) => x.p).join(','));
    R.ok('Mercado Livre: endereço sem parâmetros nem #position, chave pelo número do anúncio',
      a.dados.itens[0].u === 'https://produto.mercadolivre.com.br/MLB-3456789012-atlas-de-anatomia-netter-_JM' && a.dados.itens.map((x) => x.k).join(',') === 'ml:3456789012,ml:19412345,ml:1234567890', a.dados.itens.map((x) => x.k).join(','));
    R.ok('Mercado Livre: o título é o do link com texto (não o "alt" vazio da foto)', a.dados.itens[2].t === 'Mouse sem fio Logitech M170' && a.dados.itens[0].t === 'Atlas de Anatomia Humana Netter 8ª edição', a.dados.itens.map((x) => x.t).join('|'));

    // o painel da página da loja: não duplica e o Fechar tira
    await loja.goto('https://www.amazon.com.br/hz/wishlist/ls/FIXA');
    await loja.evaluate(codigo); await loja.evaluate(codigo);
    R.ok('clicar duas vezes no botão não cria dois painéis', (await loja.locator('#rotina-fav').count()) === 1);
    await loja.click('#rotina-fav-fechar');
    R.ok('"Fechar" tira o painel da página da loja', (await loja.locator('#rotina-fav').count()) === 0);

    // página da loja sem nenhum produto
    await loja.goto('https://www.amazon.com.br/hz/wishlist/ls/FIXA');
    await loja.evaluate(() => { document.querySelector('#g-items').remove(); document.querySelector('#recomendados').remove(); });
    await loja.evaluate(codigo);
    await loja.waitForFunction(() => /Não encontrei/.test((document.querySelector('#rotina-fav') || {}).innerText || ''), null, { timeout: 20000 });
    R.ok('sem produtos na página: o painel diz que não achou nada e o botão Enviar fica desligado', await loja.evaluate(() => document.querySelector('#rotina-fav-go').disabled));
    R.ok('sem erro de página nos testes do botão', erros.length === 0, erros.join(' / '));
    await ctx.close();
  }

  // ------------------------------------------------ a janela, a prévia e a importação (computador)
  {
    const { ctx, pg, erros } = await novaPagina(nav);
    await ctx.route(EXTERNO, (r) => r.abort());
    await ctx.route(/x\.invalid/, (r) => r.abort());
    await abrir(pg, SITE);
    await semear(pg);
    await abrirDesejos(pg);

    const barra = await pg.evaluate(() => [...document.querySelectorAll('#main .toolbar button')].map((b) => b.textContent.trim()));
    R.ok('a barra da Lista de desejos tem "Importar favoritos" ao lado de "Novo desejo"', barra.join('|') === 'Importar favoritos|Novo desejo', barra.join('|'));
    await pg.click('[data-a="ws-imp-open"]');
    await pg.waitForSelector('#wsImp');
    const j = await pg.evaluate(() => ({
      abas: [...document.querySelectorAll('#wsImp .seg button')].map((b) => b.textContent + (b.classList.contains('on') ? '*' : '')),
      passos: document.querySelectorAll('#wsImp .fav-st li').length, href: document.querySelector('.fav-bm').getAttribute('href').slice(0, 11),
      priv: !!document.querySelector('#wsImp .fav-priv'), rodape: [...document.querySelectorAll('#wsImpFt button')].map((b) => b.textContent.trim() + (b.disabled ? '(desligado)' : '')),
      resultado: !!document.querySelector('#wsImp .fav-res')
    }));
    R.ok('a janela abre com as duas lojas (Amazon marcada), os 3 passos e o aviso de privacidade', j.abas.join('|') === 'Amazon*|Mercado Livre' && j.passos === 3 && j.priv, JSON.stringify(j));
    R.ok('o botão para arrastar é um link javascript: e ainda não há resultado nem importação possível', j.href === 'javascript:' && !j.resultado && j.rodape.join('|') === 'Cancelar|Importar(desligado)', JSON.stringify(j));

    // clicar no botão dentro do site só ensina a arrastar (não executa o leitor aqui)
    const url0 = pg.url();
    await pg.click('.fav-bm');
    await pg.waitForTimeout(200);
    R.ok('clicar no botão dentro do site não sai da página: só avisa para arrastar', pg.url() === url0 && /Arraste o botão/.test(await toastTxt(pg)) && (await pg.locator('#rotina-fav').count()) === 0, await toastTxt(pg));

    // trocar de loja muda o passo a passo
    await pg.click('#wsImp .seg [data-v="ml"]');
    const ml = await pg.evaluate(() => ({ on: document.querySelector('#wsImp .seg .on').textContent, passo2: document.querySelectorAll('#wsImp .fav-st li')[1].innerText.replace(/\s+/g, ' ') }));
    R.ok('Mercado Livre: o passo 2 fala dos Favoritos e o botão abre os favoritos no Mercado Livre', ml.on === 'Mercado Livre' && /Favoritos/.test(ml.passo2) && /Abrir os favoritos no Mercado Livre/.test(ml.passo2), ml.passo2);
    await pg.evaluate(() => { window.__abre = []; window.open = (u, t, f) => { window.__abre.push([u, t, f]); return null; }; });
    await pg.click('#wsImp [data-a="ws-imp-go"]');
    R.ok('o botão "Abrir…" abre a página de favoritos da loja numa aba nova, sem dar acesso ao site (noopener)', await pg.evaluate(() => window.__abre.length === 1 && /^https:\/\/myaccount\.mercadolivre\.com\.br\//.test(window.__abre[0][0]) && /noopener/.test(window.__abre[0][2])), JSON.stringify(await pg.evaluate(() => window.__abre)));
    await pg.click('#wsImp .seg [data-v="amazon"]');

    // colar os dados (para quando o navegador bloqueia a aba nova)
    await pg.evaluate(() => { document.querySelector('.fav-alt').open = true; });
    await pg.click('#wsImp [data-a="ws-imp-read"]');
    R.ok('"Ler dados" sem colar nada pede para colar primeiro', /Cole primeiro/.test(await toastTxt(pg)), await toastTxt(pg));
    await pg.fill('#wsImpTx', 'isto não é o que o botão copia');
    await pg.click('#wsImp [data-a="ws-imp-read"]');
    R.ok('texto qualquer: "Não consegui ler esses dados." e nada muda', /Não consegui ler esses dados\./.test(await toastTxt(pg)) && (await pg.locator('#wsImp .fav-res').count()) === 0, await toastTxt(pg));
    await pg.fill('#wsImpTx', JSON.stringify(PAYLOAD));
    await pg.click('#wsImp [data-a="ws-imp-read"]');
    await pg.waitForSelector('#wsImp .fav-row');

    const L = await linhas(pg);
    R.ok('a prévia lista os 5 itens e o passo a passo vira um bloco à parte (aberto, porque a loja foi trocada há pouco)', L.length === 5 && (await pg.evaluate(() => { const d = document.querySelector('.fav-how'); return !!d && d.open; })), L.length);
    R.ok('estetoscópio: já está na lista (mesmo produto por outro endereço) e o preço caiu R$ 100,00, desligado',
      L[0].tags.join('|') === 'já está na lista|preço caiu R$ 100,00' && !L[0].marcado && !L[0].livre && /R\$\s*1\.249,00/.test(L[0].sub), JSON.stringify(L[0]));
    R.ok('Kindle: já está na lista e o preço subiu R$ 100,00', L[1].tags.join('|') === 'já está na lista|preço subiu R$ 100,00', JSON.stringify(L[1]));
    R.ok('fone: já foi comprado (preço pago não muda)', L[2].tags.join('|') === 'já comprado', JSON.stringify(L[2]));
    R.ok('livro e garrafa: novos, marcados e livres para desmarcar', L[3].tags.join('|') === 'novo' && L[3].marcado && L[3].livre && L[4].tags.join('|') === 'novo' && L[4].marcado && /sem preço/.test(L[4].sub), JSON.stringify([L[3], L[4]]));
    const rod = () => pg.evaluate(() => ({ btn: document.querySelector('#wsImpFt .primary').textContent.trim(), off: document.querySelector('#wsImpFt .primary').disabled, at: (document.querySelector('#wsImpAt') || {}).checked, txtAt: ((document.querySelector('#wsImpFt .chip') || {}).textContent || '').trim() }));
    let f = await rod();
    R.ok('rodapé: "Importar 2 itens" e a opção de atualizar o preço de 2 itens (o comprado não conta), já marcada', f.btn === 'Importar 2 itens' && !f.off && f.at === true && f.txtAt === 'Atualizar o preço de 2 itens que já estão na lista', JSON.stringify(f));

    await pg.click('#wsImp .fav-row:nth-child(5) input');
    f = await rod();
    R.ok('desmarcar a garrafa muda para "Importar 1 item"', f.btn === 'Importar 1 item', f.btn);
    await pg.click('#wsImp .fav-row:nth-child(4) input');
    f = await rod();
    R.ok('sem nenhum novo marcado, com atualizar de preços ligado: "Atualizar preços" liberado', f.btn === 'Atualizar preços' && !f.off, JSON.stringify(f));
    await pg.click('#wsImpFt .chip span');
    f = await rod();
    R.ok('sem novos e sem atualizar preços: nada a fazer, botão desligado', f.off && f.btn === 'Importar', JSON.stringify(f));
    await pg.evaluate(() => { ACT['ws-imp-run'](); });
    R.ok('forçar a importação sem nada marcado só avisa e não muda a lista', /Marque ao menos um item/.test(await toastTxt(pg)) && (await pg.evaluate(() => S.wishes.length)) === 3, await toastTxt(pg));
    await pg.click('#wsImpFt .chip span');
    await pg.click('#wsImp [data-a="ws-imp-new"]');
    f = await rod();
    R.ok('"Marcar só os novos" volta a marcar o livro e a garrafa', f.btn === 'Importar 2 itens' && (await linhas(pg)).filter((x) => x.marcado).length === 2, JSON.stringify(f));

    // importar
    await pg.click('#wsImp [data-a="ws-imp-run"]');
    await pg.waitForTimeout(400);
    const dep = await pg.evaluate(() => ({
      n: S.wishes.length, modal: !!document.querySelector('#wsImp'), cartoes: document.querySelectorAll('#wsList .wscard').length,
      novos: S.wishes.slice(3).map((w) => [w.title, w.url, w.price, w.qty, w.store, w.priority, w.status, w.img]),
      precos: S.wishes.slice(0, 3).map((w) => w.price), meta: S.fin.goals.find((g) => g.id === 'gTeste').target, msg: document.querySelector('#toast').textContent
    }));
    R.ok('importar cria os 2 desejos novos (loja, prioridade média, quero, quantidade 1, endereço limpo) e fecha a janela',
      dep.n === 5 && !dep.modal && dep.novos[0].join('|') === 'Livro: Harrison, Medicina Interna (21ª ed.)|https://www.amazon.com.br/dp/B0AAAA1111|1089.9|1|Amazon|2|quero|' && dep.novos[1][2] === 0 && dep.novos[1][4] === 'Amazon', JSON.stringify(dep.novos));
    R.ok('os preços dos desejos que já estavam mudam (1349→1249 e 399→499) e o comprado fica em 300', dep.precos.join(',') === '1249,499,300', dep.precos.join(','));
    R.ok('a meta ligada ao estetoscópio acompanha o novo preço', dep.meta === 1249, dep.meta);
    R.ok('a lista mostra os 4 desejos que estão em "Quero" (3 antigos menos o comprado, mais 2 novos)', dep.cartoes === 4, dep.cartoes);
    R.ok('o aviso resume o que foi feito e oferece desfazer', /2 desejos importados e 2 preços atualizados\./.test(dep.msg) && /Desfazer/.test(dep.msg), dep.msg);

    await pg.click('#toast .tundo');
    await pg.waitForTimeout(300);
    const des = await pg.evaluate(() => ({ n: S.wishes.length, precos: S.wishes.map((w) => w.price), meta: S.fin.goals.find((g) => g.id === 'gTeste').target }));
    R.ok('desfazer tira os 2 novos e devolve os preços antigos e a meta', des.n === 3 && des.precos.join(',') === '1349,399,300' && des.meta === 1349, JSON.stringify(des));

    // só preços (sem novos): importa sem criar nada
    await pg.evaluate(() => { wsImpAbrir({ loja: 'amazon', itens: [{ t: 'Estetoscópio', u: 'https://www.amazon.com.br/dp/B000GCFZ8O', p: 1100, i: '' }] }); });
    R.ok('só um item que já existe: a prévia não importa nada novo e oferece "Atualizar preços"', (await rod()).btn === 'Atualizar preços');
    await pg.click('#wsImp [data-a="ws-imp-run"]');
    R.ok('atualizar só o preço não cria desejo', (await pg.evaluate(() => [S.wishes.length, S.wishes[0].price])).join(',') === '3,1100');
    R.ok('o aviso de só preço fala de 1 preço atualizado', /^1 preço atualizado\./.test(await toastTxt(pg)), await toastTxt(pg));

    // validação do que chega pelo endereço
    const val = await pg.evaluate(() => {
      const gordo = 'x'.repeat(500);
      const r = wsImpValidar({ v: 1, loja: 'ml', itens: [
        { t: gordo, u: 'https://a.com/x', p: -5, i: 'http://img.com/a.jpg' }, { t: 'sem link', u: 'javascript:alert(1)', p: 1 }, { t: '', u: 'https://a.com/y' }, null, 'texto',
        { t: 'preço torto', u: 'https://a.com/z', p: 'abc', i: 'javascript:1' }].concat(Array.from({ length: 600 }, (_, k) => ({ t: 'i' + k, u: 'https://a.com/' + k, p: 1 }))) });
      return { loja: r.loja, n: r.itens.length, t0: r.itens[0].t.length, p0: r.itens[0].p, i0: r.itens[0].i, p1: r.itens[1].p, i1: r.itens[1].i,
        versao: wsImpValidar({ v: 2, itens: [{ t: 'a', u: 'https://a.com/' }] }), vazio: wsImpValidar({ v: 1, itens: [] }), semLista: wsImpValidar({ v: 1 }) };
    });
    R.ok('validação: corta título em 160, preço negativo/torto vira 0, foto http vira https, link que não é http(s) sai, no máximo 400 itens',
      val.loja === 'ml' && val.n === 400 && val.t0 === 160 && val.p0 === 0 && val.i0 === 'https://img.com/a.jpg' && val.p1 === 0 && val.i1 === '', JSON.stringify(val));
    R.ok('validação: versão diferente, lista vazia e lista ausente são recusadas', val.versao === null && val.vazio === null && val.semLista === null);
    const chaves = await pg.evaluate(() => [
      wsKey('https://www.amazon.com.br/Nome-do-produto/dp/B000GCFZ8O/ref=sr_1_1?th=1'), wsKey('https://www.amazon.com.br/gp/product/b000gcfz8o?psc=1'), wsKey('https://www.amazon.com/dp/B000GCFZ8O'),
      wsKey('https://produto.mercadolivre.com.br/MLB-3456789012-atlas-_JM?x=1#p'), wsKey('https://www.mercadolivre.com.br/atlas/p/MLB19412345'),
      wsKey('https://www.loja.com/a/b/?x=1'), wsKey('loja.com/a/b'), wsKey('')]);
    R.ok('a chave do produto é a mesma venha o link de onde vier (Amazon, Mercado Livre, outras lojas)',
      chaves.slice(0, 3).every((k) => k === 'az:B000GCFZ8O') && chaves[3] === 'ml:3456789012' && chaves[4] === 'ml:19412345' && chaves[5] === 'u:loja.com/a/b' && chaves[6] === 'u:loja.com/a/b' && chaves[7] === '', chaves.join(' '));

    // texto malicioso no título aparece como texto, não vira HTML
    await pg.evaluate(() => { window.__xss = 0; wsImpAbrir({ loja: 'amazon', itens: [{ t: '<img src=x onerror="window.__xss=1"> <b>negrito</b>', u: 'https://www.amazon.com.br/dp/B0ZZZZ9999', p: 10, i: 'https://x.invalid/a"onerror="window.__xss=2.jpg' }] }); });
    await pg.waitForTimeout(300);
    R.ok('título com HTML aparece como texto e nenhum script roda', await pg.evaluate(() => window.__xss === 0 && /<img src=x/.test(document.querySelector('#wsImp .fav-tx b').textContent) && !document.querySelector('#wsImp .fav-tx b img') && !document.querySelector('#wsImp .fav-tx b b')));
    await pg.click('#wsImp .btn:has-text("Cancelar")');
    R.ok('Cancelar fecha a janela sem importar', (await pg.locator('#wsImp').count()) === 0 && (await pg.evaluate(() => S.wishes.length)) === 3);
    R.ok('sem erro de página na janela de importação', erros.length === 0, erros.join(' / '));
    await ctx.close();
  }

  // ------------------------------------------------ abrir o site pelo endereço #importar=…
  {
    const { ctx, pg, erros } = await novaPagina(nav);
    await ctx.route(EXTERNO, (r) => r.abort());
    await abrir(pg, SITE);
    await semear(pg);
    const p2 = await ctx.newPage();
    await p2.route(EXTERNO, (r) => r.abort());
    await p2.goto(SITE + '#importar=' + base64url(PAYLOAD));
    await p2.waitForSelector('#wsImp .fav-row', { timeout: 15000 });
    const d = await p2.evaluate(() => ({ tab: UI.tab, hash: location.hash, n: document.querySelectorAll('#wsImp .fav-row').length, titulo: document.querySelector('#main .toolbar .vt').textContent }));
    R.ok('abrir o site por #importar=… vai para a Lista de desejos e mostra a prévia', d.tab === 'desejos' && d.n === 5 && /Lista de desejos/.test(d.titulo), JSON.stringify(d));
    R.ok('o endereço fica limpo logo depois (os dados não ficam no histórico nem em favoritos)', d.hash === '', d.hash);
    R.ok('aberta pelo endereço, a prévia mostra primeiro os itens: o passo a passo fica recolhido', await p2.evaluate(() => { const d = document.querySelector('.fav-how'); return !!d && !d.open; }));
    R.ok('a prévia já vem comparada com a lista de quem abriu (3 já existem)', (await linhas(p2)).filter((x) => !x.livre).length === 3);

    const p3 = await ctx.newPage();
    await p3.route(EXTERNO, (r) => r.abort());
    await p3.goto(SITE + '#importar=' + base64url({ v: 1, itens: [] }));
    await p3.waitForTimeout(1500);
    R.ok('dados inválidos no endereço: aviso "Não consegui ler esses dados.", sem janela e endereço limpo', /Não consegui ler esses dados\./.test(await toastTxt(p3)) && (await p3.locator('#wsImp').count()) === 0 && (await p3.evaluate(() => location.hash)) === '');
    const p4 = await ctx.newPage();
    await p4.route(EXTERNO, (r) => r.abort());
    await p4.goto(SITE + '#importar=@@@@');
    await p4.waitForTimeout(1200);
    R.ok('um #importar= que não é base64 também dá o aviso de dados ilegíveis, sem janela e sem erro, e o endereço fica limpo', /Não consegui ler esses dados\./.test(await toastTxt(p4)) && (await p4.locator('#wsImp').count()) === 0 && (await p4.evaluate(() => location.hash)) === '');
    R.ok('sem erro de página ao abrir por #importar=', erros.length === 0, erros.join(' / '));
    await ctx.close();
  }

  // ------------------------------------------------ celular e tema escuro
  for (const [nome, vp, tema] of [['celular', { width: 390, height: 844 }, null], ['escuro', { width: 1280, height: 800 }, 'dark']]) {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: vp });
    await ctx.route(EXTERNO, (r) => r.abort());
    await abrir(pg, SITE, { tema });
    await semear(pg);
    await abrirDesejos(pg);
    await pg.evaluate((p) => { wsImpAbrir(wsImpValidar(p)); }, PAYLOAD);
    await pg.waitForSelector('#wsImp .fav-row');
    const m = await pg.evaluate(() => {
      const sheet = document.querySelector('.sheet'), de = document.documentElement;
      const parse = (c) => { let k = c.match(/rgba?\(([^)]+)\)/); if (k) { const p = k[1].split(/[ ,\/]+/).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] }; }
        k = c.match(/color\(srgb ([^)]+)\)/); if (k) { const p = k[1].split(/[ \/]+/).map(Number); return { r: p[0] * 255, g: p[1] * 255, b: p[2] * 255, a: p[3] === undefined ? 1 : p[3] }; } return null; };
      const lum = (c) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
      const fundo = (el) => { let e = el; while (e) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > .5) return c; e = e.parentElement; } return { r: 255, g: 255, b: 255, a: 1 }; };
      const razao = (el) => { const a = lum(parse(getComputedStyle(el).color)), b = lum(fundo(el)); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };
      const pior = Math.min(...[...document.querySelectorAll('#wsImp .fav-s, #wsImp .fav-tx small, #wsImp .fav-priv, #wsImp .fav-rh, #wsImp .fav-how summary')].map(razao));
      const bd = document.querySelector('#wsImp .fav-bd').getBoundingClientRect(), row = document.querySelector('#wsImp .fav-row').getBoundingClientRect();
      return { sw: sheet.scrollWidth, cw: sheet.clientWidth, dw: de.scrollWidth, iw: innerWidth, pior: Math.round(pior * 100) / 100, bdDentro: bd.right <= row.right + 1 && bd.left >= row.left - 1,
        tema: de.getAttribute('data-theme') };
    });
    R.ok(nome + ': a janela não passa da largura da tela (sem rolagem para o lado)', m.sw <= m.cw + 1 && m.dw <= m.iw + 1, JSON.stringify(m));
    R.ok(nome + ': etiquetas e textos pequenos da prévia têm contraste de pelo menos 4,5:1 (pior ' + m.pior + ')', m.pior >= 4.5, m.pior);
    R.ok(nome + ': as etiquetas ficam dentro da linha', m.bdDentro, JSON.stringify(m));
    if (tema) R.ok(nome + ': o tema escuro está ligado nesta prévia', m.tema === 'dark', m.tema);
    R.ok(nome + ': sem erro de página', erros.length === 0, erros.join(' / '));
    await ctx.close();
  }

  await nav.close();
  process.exitCode = R.resumo() ? 1 : 0;
})().catch((e) => { console.error('FALHA erro no teste:', e); process.exit(1); });
