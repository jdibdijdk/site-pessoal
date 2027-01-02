// Objetos: o sprite de cada objeto, atual ou futuro, pode ser escolhido à mão. Em Ajustes › Objetos o "rosto" de cada linha é um botão que abre a
// janela "Sprite de …": automático (pelo nome), um dos 13 da biblioteca, sem sprite, ou uma imagem sua (o fundo liso sai sozinho, o desenho é
// centralizado e reduzido para 128 px no próprio navegador, e fica guardado no objeto, leve, junto com os outros dados).
// Os dados são os de exemplo do site; o relógio da página fica em 23/12/2026.
'use strict';
const fs = require('fs');
const path = require('path');
const { SITE, SAIDA, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');
const R = resultados('Objetos: sprite de cada objeto (biblioteca e imagem enviada)');

const irObjetos = async (pg) => { await pg.evaluate(() => { UI.ajTab = 'objs'; ACT['tab-go']({ dataset: { v: 'ajustes' } }); }); await pg.waitForTimeout(500); };
const botao = (pg, nome) => pg.locator('.sprb[aria-label^="Sprite de ' + nome + ':"]');
const abrirJanela = async (pg, nome) => { const b = botao(pg, nome); await b.scrollIntoViewIfNeeded(); await pg.waitForTimeout(150); await b.click(); await pg.waitForSelector('#fSpr', { timeout: 4000 }); await pg.waitForTimeout(150); };
const opcoes = (pg) => pg.evaluate(() => [...document.querySelectorAll('#fSpr .sprpick')].map((b) => b.textContent.trim() + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')));
const sprDe = (pg, nome) => pg.evaluate((n) => { const i = S.items.find((x) => x.name === n); return i && 'spr' in i ? i.spr : null; }, nome);
const rosto = (pg, nome) => pg.evaluate((n) => { const b = document.querySelector('.sprb[aria-label^="Sprite de ' + n + ':"]'); const im = b && b.querySelector('img.spr'); return b ? { src: im ? im.getAttribute('src') : 'ph', w: im ? im.naturalWidth : 0, rot: b.getAttribute('aria-label') } : null; }, nome);
const toast = (pg) => pg.evaluate(() => document.querySelector('#toast').textContent);
const fechado = (pg) => pg.evaluate(() => document.querySelector('#modal').hidden);

// desenhos de teste, feitos no próprio navegador (PNG), para enviar como "a imagem do usuário"
const desenhar = (pg, tipo) => pg.evaluate((t) => {
  const c = document.createElement('canvas'), W = t === 'branca' ? 300 : t === 'ruido' ? 700 : 600, H = t === 'branca' ? 300 : t === 'ruido' ? 700 : t === 'gradiente' ? 600 : 500;
  c.width = W; c.height = H; const x = c.getContext('2d');
  if (t === 'anel') { // fundo branco, um retângulo vermelho com um furo branco no meio (o vão enclausurado também tem de sair)
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#c0392b'; x.fillRect(150, 150, 300, 200); x.strokeStyle = '#3b1410'; x.lineWidth = 6; x.strokeRect(150, 150, 300, 200);
    x.fillStyle = '#fff'; x.beginPath(); x.arc(300, 250, 40, 0, 7); x.fill(); x.stroke();
  } else if (t === 'transparente') { // sem fundo nenhum: um círculo azul
    x.fillStyle = '#1f5faf'; x.beginPath(); x.arc(200, 200, 150, 0, 7); x.fill();
  } else if (t === 'gradiente') { // sem fundo liso: um degradê de ponta a ponta
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#d62828'); g.addColorStop(.5, '#f7b538'); g.addColorStop(1, '#1d3557'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = '#fff'; x.beginPath(); x.arc(300, 300, 120, 0, 7); x.fill();
  } else if (t === 'branca') { x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); }
  else if (t === 'ruido') { // ruído colorido: o pior caso para comprimir (tem de encolher até caber)
    const d = x.createImageData(W, H); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = Math.random() * 255; d.data[i + 1] = Math.random() * 255; d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 255; } x.putImageData(d, 0, 0);
    x.clearRect(0, 0, W, 40); x.clearRect(0, H - 40, W, 40); x.clearRect(0, 0, 40, H); x.clearRect(W - 40, 0, 40, H);
  }
  return c.toDataURL('image/png');
}, tipo).then((u) => ({ name: tipo + '.png', mimeType: 'image/png', buffer: Buffer.from(u.split(',')[1], 'base64') }));
const enviar = async (pg, arq) => { await pg.setInputFiles('#sprFile', arq); };
const esperaPrevia = (pg) => pg.waitForFunction(() => !document.querySelector('#sprUse').hidden, null, { timeout: 8000 });
// o sprite pronto (prévia), medido: tamanho, peso, cantos, centro e quanto do quadrado o desenho ocupa
const medida = (pg) => pg.evaluate(async () => {
  const im = new Image(); im.src = SPRDLG.url; await im.decode();
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data, a = (X, Y) => d[(Y * c.width + X) * 4 + 3];
  let op = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) op++;
  return { w: c.width, h: c.height, chars: SPRDLG.url.length, tipo: SPRDLG.url.slice(5, 15), cantos: Math.max(a(0, 0), a(c.width - 1, 0), a(0, c.height - 1), a(c.width - 1, c.height - 1)), centro: a(c.width >> 1, c.height >> 1), ocupa: Math.round(100 * op / (c.width * c.height)) };
});
const menuLugar = async (pg, nome) => {
  const b = pg.locator('.iloc[aria-label^="Local de ' + nome + ':"]'); await b.scrollIntoViewIfNeeded(); await pg.waitForTimeout(200); await b.click(); await pg.waitForTimeout(250);
  const r = await pg.evaluate(() => [...document.querySelectorAll('#hintpop .mnu-t')].map((x) => x.textContent).join());
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(200); return r;
};

(async () => {
  fs.mkdirSync(path.join(SAIDA, 'pr16'), { recursive: true });
  const nav = await abrirNavegador();

  // ------------------------------------------------ computador, tema claro
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 1280, height: 900 } });
    await abrir(pg, SITE);
    await irObjetos(pg);

    // o rosto de cada linha é um botão
    const bt = await pg.evaluate(() => ({ n: document.querySelectorAll('.irow .in > .sprb').length, itens: S.items.length, rot: [...document.querySelectorAll('.irow .in > .sprb')].filter((b) => !/^Sprite de .+: .+\. Mudar$/.test(b.getAttribute('aria-label') || '')).length, min: Math.min(...[...document.querySelectorAll('.irow .in > .sprb')].map((b) => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height))) }));
    R.ok('toda linha de objeto tem o botão do sprite (com nome acessível "Sprite de …: …. Mudar") e ele tem ao menos 40 px para tocar', bt.n === bt.itens && bt.itens >= 17 && bt.rot === 0 && bt.min >= 40, JSON.stringify(bt));
    const ph = await rosto(pg, 'Carteira');
    R.ok('sem sprite a linha mostra o quadradinho neutro com o ícone de imagem (convite para escolher um)', ph.src === 'ph' && /sem sprite|nenhum sprite combina/.test(ph.rot), JSON.stringify(ph));

    // ---- a janela
    await abrirJanela(pg, 'Jaleco');
    const jt = await pg.evaluate(() => ({ titulo: document.querySelector('#fSpr h2').textContent, o: document.querySelector('#sprWhat').textContent, foco: document.activeElement.textContent.trim(), autoSrc: document.querySelector('#fSpr .sprpick img.spr') ? document.querySelector('#fSpr .sprpick img.spr').getAttribute('src') : null }));
    R.ok('tocar no sprite do Jaleco abre a janela "Sprite de “Jaleco”", que diz que é automático (pelo nome) e põe o foco na opção atual', jt.titulo === 'Sprite de “Jaleco”' && jt.o === 'Automático, pelo nome' && jt.foco === 'Automático', JSON.stringify(jt));
    const o0 = await opcoes(pg);
    R.ok('a janela oferece Automático, os 13 sprites da biblioteca e Sem sprite, com só a opção atual marcada (aria-pressed)', o0.join() === 'Automático*,Mochila,Pasta,Carro,Casa,Crachá amarelo,Crachá azul,Jaleco,Estetoscópio,Tablet,Notebook,Celular,Fones,SSD,Sem sprite', o0.join());
    R.ok('a opção Automático já mostra o sprite que o nome do objeto dá (o do jaleco)', jt.autoSrc === 'sprites/jaleco.webp', jt.autoSrc);
    await pg.waitForTimeout(450); await pg.screenshot({ path: path.join(SAIDA, 'pr16', 'sprite-janela.png') });

    // Esc fecha sem mudar nada
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(250);
    R.ok('Esc fecha a janela sem mudar nada', (await fechado(pg)) && (await sprDe(pg, 'Jaleco')) === null);

    // escolher da biblioteca
    await abrirJanela(pg, 'Jaleco');
    await pg.click('#fSpr .sprpick[data-v="mochila"]'); await pg.waitForTimeout(400);
    const jm = await rosto(pg, 'Jaleco'), foco = await pg.evaluate(() => document.activeElement.getAttribute('aria-label'));
    R.ok('escolher "Mochila" guarda a escolha no Jaleco (spr = mochila), fecha a janela, avisa e a linha passa a mostrar a mochila', (await sprDe(pg, 'Jaleco')) === 'mochila' && (await fechado(pg)) && jm.src === 'sprites/mochila.webp' && (await toast(pg)) === 'Sprite de “Jaleco” atualizado.' && /da biblioteca/.test(jm.rot), JSON.stringify(jm) + ' | ' + (await toast(pg)));
    R.ok('depois de escolher, o foco volta ao botão do sprite da mesma linha', /^Sprite de Jaleco:/.test(foco || ''), foco);
    const chipJ = await pg.evaluate(() => { const b = document.querySelector('.olo[aria-label^="Jaleco,"] img.spr'); return b && b.getAttribute('src'); });
    R.ok('a escolha vale em todo lugar: o Jaleco no cartão "Onde está cada objeto" também mostra a mochila', chipJ === 'sprites/mochila.webp', chipJ);

    // sobrevive ao recarregar
    await pg.waitForTimeout(300);
    await pg.reload({ waitUntil: 'load' });
    await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
    await pg.waitForTimeout(600);
    await irObjetos(pg);
    const rec = await rosto(pg, 'Jaleco');
    R.ok('depois de recarregar a página, o Jaleco continua com o sprite escolhido', (await sprDe(pg, 'Jaleco')) === 'mochila' && rec.src === 'sprites/mochila.webp', JSON.stringify(rec));
    await abrirJanela(pg, 'Jaleco');
    const o1 = await opcoes(pg), w1 = await pg.evaluate(() => document.querySelector('#sprWhat').textContent);
    R.ok('ao reabrir, "Mochila" está marcada e a janela diz que é da biblioteca', o1.includes('Mochila*') && !o1.includes('Automático*') && w1 === 'Da biblioteca', o1.join() + ' | ' + w1);

    // sem sprite
    await pg.click('#fSpr .sprpick[data-v="-"]'); await pg.waitForTimeout(400);
    const js = await rosto(pg, 'Jaleco');
    const sem = await pg.evaluate(() => ({ chip: !!document.querySelector('.olo[aria-label^="Jaleco,"] img.spr'), ph: !!document.querySelector('.olo[aria-label^="Jaleco,"] .spr.ph'), fn: spriteDe(S.items.find((i) => i.name === 'Jaleco')) }));
    R.ok('"Sem sprite" guarda "-" e tira o sprite de todo lugar (linha, cartão dos lugares) mesmo o nome dizendo jaleco', (await sprDe(pg, 'Jaleco')) === '-' && js.src === 'ph' && !sem.chip && sem.ph && sem.fn === '' && /sem sprite/.test(js.rot), JSON.stringify([js, sem]));
    // automático de novo
    await abrirJanela(pg, 'Jaleco');
    await pg.click('#fSpr .sprpick[data-v=""]'); await pg.waitForTimeout(400);
    const ja = await rosto(pg, 'Jaleco');
    R.ok('"Automático" apaga a escolha (a propriedade some do objeto) e o sprite volta a vir do nome (jaleco)', (await sprDe(pg, 'Jaleco')) === null && ja.src === 'sprites/jaleco.webp' && /automático, pelo nome/.test(ja.rot), JSON.stringify(ja));

    // teclado: Enter abre a janela, Tab anda pelas opções, Enter escolhe
    await pg.focus('.sprb[aria-label^="Sprite de Carteira:"]'); await pg.keyboard.press('Enter'); await pg.waitForSelector('#fSpr'); await pg.waitForTimeout(250);
    const f0 = await pg.evaluate(() => document.activeElement.textContent.trim());
    await pg.keyboard.press('Tab'); const f1 = await pg.evaluate(() => document.activeElement.textContent.trim());
    await pg.keyboard.press('Enter'); await pg.waitForTimeout(400);
    R.ok('pelo teclado: Enter no sprite da Carteira abre a janela (foco em Automático), Tab vai para Mochila e Enter escolhe', f0 === 'Automático' && f1 === 'Mochila' && (await sprDe(pg, 'Carteira')) === 'mochila' && (await fechado(pg)), f0 + ' | ' + f1 + ' | ' + (await sprDe(pg, 'Carteira')));
    await pg.evaluate(() => { const i = S.items.find((x) => x.name === 'Carteira'); delete i.spr; commit(); });

    // ---- uma imagem sua
    await abrirJanela(pg, 'Caderno Inteligente');
    const anel = await desenhar(pg, 'anel');
    await enviar(pg, anel); await esperaPrevia(pg);
    const m1 = await medida(pg), pv = await pg.evaluate(() => ({ src: document.querySelector('#sprPrev img.spr').getAttribute('src').slice(0, 15), o: document.querySelector('#sprWhat').textContent }));
    R.ok('uma imagem com fundo branco vira sprite 128×128 (webp/png leve), com os cantos transparentes e o desenho no meio', m1.w === 128 && m1.h === 128 && m1.cantos === 0 && m1.ocupa >= 35 && m1.ocupa <= 70 && m1.chars <= 40000 && /webp|png/.test(m1.tipo), JSON.stringify(m1));
    R.ok('o vão branco fechado dentro do desenho (o furo do retângulo) também fica transparente: o centro do sprite é vazado', m1.centro === 0, JSON.stringify(m1));
    R.ok('a prévia mostra o sprite pronto e diz "Prévia da imagem enviada."; só aparece o botão "Usar esta imagem" e nada foi guardado ainda', /^data:image/.test(pv.src) && pv.o === 'Prévia da imagem enviada.' && (await sprDe(pg, 'Caderno Inteligente')) === null, JSON.stringify(pv));
    await pg.waitForTimeout(450); await pg.screenshot({ path: path.join(SAIDA, 'pr16', 'sprite-previa.png') });
    await pg.click('label.chip.cb:has(#sprKeep)'); await pg.waitForTimeout(400);
    const m2 = await medida(pg);
    R.ok('"Manter o fundo" refaz a prévia com o fundo branco (centro opaco e bem mais área ocupada)', m2.centro === 255 && m2.ocupa >= m1.ocupa + 10, JSON.stringify([m1.ocupa, m2]));
    await pg.click('label.chip.cb:has(#sprKeep)'); await pg.waitForTimeout(400);
    const m3 = await medida(pg);
    R.ok('desmarcar "Manter o fundo" tira o fundo de novo', m3.centro === 0 && m3.ocupa === m1.ocupa, JSON.stringify(m3));
    // fechar sem usar não muda nada
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(250);
    R.ok('fechar a janela sem "Usar esta imagem" não guarda nada', (await sprDe(pg, 'Caderno Inteligente')) === null && (await fechado(pg)));
    await abrirJanela(pg, 'Caderno Inteligente');
    await enviar(pg, anel); await esperaPrevia(pg);
    await pg.click('#sprUse'); await pg.waitForTimeout(500);
    const cad = await rosto(pg, 'Caderno Inteligente'), tam = await pg.evaluate(() => ({ spr: S.items.find((i) => i.name === 'Caderno Inteligente').spr, json: JSON.stringify(S).length }));
    R.ok('"Usar esta imagem" guarda o sprite no objeto (data:image, até 40 mil caracteres), fecha a janela e a linha mostra a imagem enviada', /^data:image\/(webp|png);base64,/.test(tam.spr) && tam.spr.length <= 40000 && cad.w === 128 && /imagem enviada por você/.test(cad.rot) && (await fechado(pg)) && (await toast(pg)) === 'Sprite de “Caderno Inteligente” atualizado.', JSON.stringify(cad) + ' | ' + tam.spr.length);
    // vale em todo "O que levar"
    const onde = await pg.evaluate(() => {
      const cad = S.items.find((i) => i.name === 'Caderno Inteligente'); ACT['item-move']({ dataset: { id: cad.id, v: 'casa' } });
      const chip = document.querySelector('.olo[aria-label^="Caderno Inteligente,"] img.spr');
      ACT['act-new'](); document.querySelector('#bagIn').value = 'Caderno Inteligente'; ACT['bagx-add']();
      const f = document.querySelector('#bagsel .chip.on img.spr'); const form = f && f.getAttribute('src').slice(0, 15);
      const a = JSON.parse(JSON.stringify(S.acts[0])); Object.assign(a, { id: uid(), slots: [defaultSlot('2026-12-23', '07:00', '08:00')], done: {}, miss: {}, itemIds: [cad.id], extras: [], stow: {}, kitIds: [] }); S.acts.push(a);
      return { chip: chip && chip.getAttribute('src').slice(0, 15), form };
    });
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(250);
    const dia = await pg.evaluate(() => { UI.day = '2026-12-23'; UI.weekStart = '2026-12-21'; UI.view = 'dia'; ACT['tab-go']({ dataset: { v: 'semana' } }); commit(); return { pill: [...document.querySelectorAll('.pill[data-a="pack-check"] img.spr')].map((i) => i.getAttribute('src').slice(0, 15)), card: [...document.querySelectorAll('.nlist.nlc .orow > span img.spr')].map((i) => i.getAttribute('src').slice(0, 15)) }; });
    R.ok('a imagem enviada aparece em todo "O que levar": no cartão dos lugares, no formulário da atividade, em "Para levar neste dia" e na lista do evento', /^data:image/.test(onde.chip || '') && /^data:image/.test(onde.form || '') && dia.pill.some((x) => /^data:image/.test(x)) && dia.card.some((x) => /^data:image/.test(x)), JSON.stringify([onde, dia]));
    await pg.waitForTimeout(450); await pg.screenshot({ path: path.join(SAIDA, 'pr16', 'sprite-proprio-dia.png') });

    // a gravação local guarda imagens grandes à parte (camada Mídia, IndexedDB) e deixa só uma referência "media:ID" no lugar; ao abrir, a imagem volta
    await pg.waitForFunction(() => /"spr":"media:m[0-9a-z]+"/.test(localStorage.getItem(STORE_KEY) || ''), null, { timeout: 8000 }).catch(() => {});
    const ref = await pg.evaluate(() => { const i = JSON.parse(localStorage.getItem(STORE_KEY)).items.find((x) => x.name === 'Caderno Inteligente'); return { spr: i.spr || '', memoria: S.items.find((x) => x.name === 'Caderno Inteligente').spr.length }; });
    R.ok('a gravação local guarda a imagem à parte: no armazenamento fica só a referência "media:ID", e na memória continua a imagem inteira', /^media:m[0-9a-z]+$/.test(ref.spr) && ref.memoria > 1000, JSON.stringify(ref));
    await pg.reload({ waitUntil: 'load' });
    await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
    await pg.waitForFunction(() => /^data:image\//.test(((S.items.find((x) => x.name === 'Caderno Inteligente')) || {}).spr || ''), null, { timeout: 8000 }).catch(() => {});
    const dep = await pg.evaluate(() => { const i = S.items.find((x) => x.name === 'Caderno Inteligente'); return { ok: /^data:image\/(webp|png);base64,/.test(i.spr || ''), len: (i.spr || '').length, igual: normalize(JSON.parse(JSON.stringify(S))).items.find((x) => x.name === 'Caderno Inteligente').spr === i.spr, rosto: !!document.querySelector('.sprb[aria-label^="Sprite de Caderno Inteligente:"] img.spr[src^="data:image"]') || !document.querySelector('.sprb') }; });
    R.ok('depois de recarregar, a imagem enviada volta inteira ao objeto (a referência "media:ID" é trocada pela imagem) e passa pela checagem de dados sem ser apagada', dep.ok && dep.len > 1000 && dep.igual, JSON.stringify(dep));
    await irObjetos(pg);
    const rr = await rosto(pg, 'Caderno Inteligente');
    R.ok('e a linha do objeto mostra a imagem enviada de novo (128 px)', /^data:image/.test(rr.src) && rr.w === 128, JSON.stringify(rr).slice(0, 100));

    // se a imagem não estiver neste aparelho (armazenamento de mídia apagado), nada quebra: a referência fica guardada e o objeto mostra o sprite automático
    const pedidos = []; pg.on('request', (q) => { if (/sprites\/[^?]*media/i.test(decodeURIComponent(q.url()))) pedidos.push(q.url()); });
    await pg.evaluate(() => new Promise((ok, no) => { const r = indexedDB.open('rotina_media', 1); r.onsuccess = () => { const db = r.result, t = db.transaction('m', 'readwrite'); t.objectStore('m').clear(); t.oncomplete = () => { db.close(); ok(); }; t.onerror = () => no(t.error); }; r.onerror = () => no(r.error); }));
    await pg.reload({ waitUntil: 'load' });
    await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
    await pg.waitForTimeout(1500);
    await irObjetos(pg);
    const sm = await pg.evaluate(() => { const i = S.items.find((x) => x.name === 'Caderno Inteligente'), b = document.querySelector('.sprb[aria-label^="Sprite de Caderno Inteligente:"]'); return { ref: /^media:m[0-9a-z]+$/.test(i.spr || ''), sprite: spriteDe(i), auto: spriteDe({ name: 'Jaleco', spr: i.spr }), ph: !!(b && b.querySelector('.spr.ph')), rot: b && b.getAttribute('aria-label'), ls: /"spr":"media:m/.test(localStorage.getItem(STORE_KEY) || '') }; });
    R.ok('sem a imagem guardada neste aparelho o objeto não quebra: a referência continua guardada, o "Caderno Inteligente" fica com o quadradinho neutro e um "Jaleco" nessa situação mostra o sprite do jaleco (automático)', sm.ref && sm.ls && sm.sprite === '' && sm.auto === 'jaleco' && sm.ph && /imagem enviada por você/.test(sm.rot) && pedidos.length === 0, JSON.stringify(sm) + ' | pedidos: ' + pedidos.join());
    R.ok('nenhum erro de página com a imagem faltando', erros.length === 0, erros.join(' | '));
    await abrirJanela(pg, 'Caderno Inteligente');
    await pg.click('#fSpr .sprpick[data-v=""]'); await pg.waitForTimeout(400);
    R.ok('e dá para voltar ao automático, que apaga a referência do objeto', (await sprDe(pg, 'Caderno Inteligente')) === null);

    // outros desenhos
    await irObjetos(pg);
    await abrirJanela(pg, 'Mouse Logitech');
    await enviar(pg, await desenhar(pg, 'transparente')); await esperaPrevia(pg);
    const mt = await medida(pg), tt = await pg.evaluate(() => document.querySelector('#sprWhat').textContent);
    R.ok('uma imagem que já tem fundo transparente fica como é: cantos vazios, centro cheio, sem aviso de fundo', mt.w === 128 && mt.cantos === 0 && mt.centro === 255 && mt.ocupa >= 55 && mt.ocupa <= 75 && tt === 'Prévia da imagem enviada.', JSON.stringify(mt) + ' | ' + tt);
    await enviar(pg, await desenhar(pg, 'gradiente')); await pg.waitForFunction(() => /fundo liso/.test(document.querySelector('#sprWhat').textContent), null, { timeout: 8000 });
    const mg = await medida(pg), tg = await pg.evaluate(() => document.querySelector('#sprWhat').textContent);
    R.ok('uma imagem sem fundo liso (degradê) é mantida inteira e a janela avisa: "Não achei um fundo liso, então mantive a imagem inteira."', mg.ocupa >= 70 && tg === 'Prévia da imagem enviada. Não achei um fundo liso, então mantive a imagem inteira.', JSON.stringify(mg) + ' | ' + tg);
    // tudo branco, não imagem, imagem quebrada
    const antes = await pg.evaluate(() => SPRDLG.url);
    await enviar(pg, await desenhar(pg, 'branca')); await pg.waitForTimeout(600);
    const tb = await toast(pg), hb = await pg.evaluate(() => ({ oculto: document.querySelector('#sprUse').hidden, igual: SPRDLG.url === '' }));
    R.ok('uma imagem toda branca não tem desenho: avisa "Não encontrei nenhum desenho nessa imagem." e o botão de usar some', tb === 'Não encontrei nenhum desenho nessa imagem.' && hb.oculto && hb.igual, tb + ' | ' + JSON.stringify(hb) + ' | antes ' + (antes || '').length);
    await enviar(pg, { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('oi') }); await pg.waitForTimeout(500);
    const tx = await toast(pg);
    await enviar(pg, { name: 'quebrada.png', mimeType: 'image/png', buffer: Buffer.from('isto não é uma imagem de verdade, só texto com nome de png') }); await pg.waitForTimeout(700);
    const tq = await toast(pg);
    R.ok('um arquivo que não é imagem ("Esse arquivo não é uma imagem.") e uma imagem quebrada ("Não consegui ler essa imagem.") só avisam, sem guardar nada', tx === 'Esse arquivo não é uma imagem.' && tq === 'Não consegui ler essa imagem.' && (await sprDe(pg, 'Mouse Logitech')) === null, tx + ' | ' + tq);
    await enviar(pg, await desenhar(pg, 'ruido')); await esperaPrevia(pg);
    const mr = await medida(pg);
    R.ok('uma imagem que quase não comprime (ruído colorido) encolhe (128, 96 ou 64 px) até caber em 40 mil caracteres', [128, 96, 64].includes(mr.w) && mr.w === mr.h && mr.chars <= 40000, JSON.stringify(mr));
    // duas imagens em seguida: vale a última, mesmo quando a primeira é a que termina por último (aqui ela é atrasada de propósito, senão
    // a ordem de chegada costuma coincidir com a de envio e o teste não distingue "vale a última" de "vale a que terminar por último")
    await pg.evaluate(() => { window.__sprOrig = spriteFromFile; let n = 0; spriteFromFile = (f, k) => { const primeira = n++ === 0; return window.__sprOrig(f, k).then((r) => (primeira ? new Promise((ok) => setTimeout(() => ok(r), 900)) : r)); }; });
    await enviar(pg, anel); await enviar(pg, await desenhar(pg, 'transparente')); await pg.waitForTimeout(1800);
    const mu = await medida(pg);
    await pg.evaluate(() => { spriteFromFile = window.__sprOrig; });
    R.ok('se a pessoa troca de imagem enquanto a anterior ainda é processada, vale a última (a do círculo, sem furo), mesmo que a primeira termine depois', mu.centro === 255, JSON.stringify(mu));
    await pg.click('#fSpr .sprpick[data-v=""]'); await pg.waitForTimeout(300);

    // a imagem enviada volta ao automático
    await pg.evaluate(() => { const i = S.items.find((x) => x.name === 'Caderno Inteligente'); i.spr = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='; commit(); });
    await abrirJanela(pg, 'Caderno Inteligente');
    const ow = await pg.evaluate(() => document.querySelector('#sprWhat').textContent);
    await pg.click('#fSpr .sprpick[data-v=""]'); await pg.waitForTimeout(400);
    R.ok('uma imagem enviada aparece na janela como "Imagem enviada por você" e "Automático" a apaga (o objeto volta a ser só o nome)', ow === 'Imagem enviada por você' && (await sprDe(pg, 'Caderno Inteligente')) === null, ow);

    // ---- dados
    const v = await pg.evaluate(() => {
      const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
      const grande = 'data:image/png;base64,' + 'A'.repeat(41000);
      const val = ['-', 'jaleco', png, 'data:image/webp;base64,UklGRg==', 'media:mabc123xyz', 'media:mABC', 'media:m', 'media:x123', 'media:m123;alert(1)', 'foguete', 'javascript:alert(1)', 'data:text/html;base64,AAAA', 'data:image/svg+xml;base64,AAAA', 'data:image/png;base64,AA" onerror="x', grande, 5, {}, null, ''];
      const rot = (i) => { if (!('spr' in i)) return '∅'; const m = /^data:image\/(\w+);/.exec(i.spr); return m ? 'img:' + m[1] : i.spr; };
      return normalize({ items: val.map((s, k) => ({ id: 'z' + k, name: 'Z' + k, spr: s })) }).items.filter((i) => /^z\d+$/.test(i.id)).map(rot).join(' | ');
    });
    R.ok('ao carregar os dados só ficam "-", uma chave da biblioteca, imagens png/webp pequenas e a referência "media:ID" da camada Mídia; o resto (texto solto, javascript:, html, svg, código no meio, referência torta, grande demais, não-texto) é descartado', v === '- | jaleco | img:png | img:webp | media:mabc123xyz' + ' | ∅'.repeat(14), v);
    const xss = await pg.evaluate(async () => {
      window.__x = 0; const n = '<img src=x onerror="window.__x=1">'; S.items.push({ id: 'xss1', name: n, group: 'Pessoais', apps: [], inside: [] }); renderMain();
      const b = [...document.querySelectorAll('.sprb')].find((e) => e.getAttribute('aria-label').indexOf('Sprite de <img') === 0); b.click(); await new Promise((r) => setTimeout(r, 300));
      const h = document.querySelector('#fSpr h2').textContent, inj = document.querySelector('#fSpr h2 img, #fSpr .sprcur img[src="x"]');
      closeModal(); S.items = S.items.filter((i) => i.id !== 'xss1'); renderMain();
      return { h, inj: !!inj, x: window.__x };
    });
    R.ok('um nome com HTML ("<img onerror…>") aparece como texto na janela e nada é executado', xss.h === 'Sprite de “<img src=x onerror="window.__x=1">”' && !xss.inj && xss.x === 0, JSON.stringify(xss));
    // escolha inválida (sprite que não existe, objeto que não existe) e "Usar esta imagem" sem imagem pronta: ignoradas
    await abrirJanela(pg, 'Mouse Logitech');
    await pg.evaluate(() => { const i = S.items.find((x) => x.name === 'Mouse Logitech'); ACT['sprite-pick']({ dataset: { id: i.id, v: 'foguete' } }); ACT['sprite-pick']({ dataset: { id: 'nao-existe', v: 'jaleco' } }); ACT['sprite-save'](); });
    await pg.waitForTimeout(250);
    R.ok('uma escolha inválida (sprite que não existe, objeto que não existe) e "Usar esta imagem" sem imagem pronta são ignoradas: nada muda e a janela continua aberta', (await sprDe(pg, 'Mouse Logitech')) === null && !(await fechado(pg)), String(await sprDe(pg, 'Mouse Logitech')));
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(250);
    const ia = await pg.evaluate(() => { const i = S.items.find((x) => x.name === 'Mouse Logitech'); i.spr = S.items.find((x) => x.name === 'Caderno Inteligente').spr || 'data:image/png;base64,iVBORw0KGgo='; return { txt: iaItens().indexOf('data:image'), tool: JSON.stringify(pgRead('listar_materiais', {})).indexOf('data:image') }; });
    R.ok('a imagem enviada não vai para a IA (nem no texto da lista de objetos, nem na ferramenta listar_materiais)', ia.txt === -1 && ia.tool === -1, JSON.stringify(ia));
    await pg.evaluate(() => { delete S.items.find((x) => x.name === 'Mouse Logitech').spr; });

    // a regra do menu de lugar segue o NOME do recipiente, não o sprite escolhido
    await pg.evaluate(() => { const m = S.items.find((x) => x.name === 'Mochila'), b = S.items.find((x) => x.name === 'Bolsa 1 - Tradicional'); m.spr = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='; b.spr = 'mochila'; renderMain(); });
    await pg.waitForTimeout(300);
    const mn = await menuLugar(pg, 'Mochila'), bn = await menuLugar(pg, 'Bolsa 1 - Tradicional');
    R.ok('trocar o sprite não mexe nas opções de lugar: a Mochila (mesmo com imagem sua) continua sem a opção Mochila, e a "Bolsa 1 - Tradicional" (mesmo com o sprite da mochila) continua podendo ir para a Mochila', mn === 'Bolsa-Pasta,Mobi-Fiat,Casa,Sem local' && bn === 'Bolsa-Pasta,Mochila,Mobi-Fiat,Casa,Sem local', mn + ' | ' + bn);
    R.ok('nenhum erro de página no computador (claro)', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------ computador, tema escuro
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 1280, height: 900 } });
    await abrir(pg, SITE, { tema: 'dark' });
    await irObjetos(pg);
    await abrirJanela(pg, 'Carteira');
    await enviar(pg, await desenhar(pg, 'transparente')); await esperaPrevia(pg);
    await pg.click('#sprUse'); await pg.waitForTimeout(500);
    const f = await pg.evaluate(() => { const im = document.querySelector('.sprb[aria-label^="Sprite de Carteira:"] img.spr'); return { filtro: getComputedStyle(im).filter, src: im.getAttribute('src').slice(0, 11) }; });
    R.ok('no escuro a imagem enviada ganha o mesmo contorno claro dos outros sprites', /drop-shadow/.test(f.filtro) && f.src === 'data:image/', JSON.stringify(f));
    await abrirJanela(pg, 'Jaleco');
    await pg.waitForTimeout(450); await pg.screenshot({ path: path.join(SAIDA, 'pr16', 'sprite-janela-escuro.png') });
    R.ok('nenhum erro de página no computador (escuro)', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------ celular
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await abrir(pg, SITE);
    await irObjetos(pg);
    const b = botao(pg, 'Carteira'); await b.scrollIntoViewIfNeeded(); await pg.waitForTimeout(200); await b.tap(); await pg.waitForSelector('#fSpr'); await pg.waitForTimeout(300);
    const j = await pg.evaluate(() => {
      const sh = document.querySelector('#sheet').getBoundingClientRect(), w = document.documentElement.clientWidth, ps = [...document.querySelectorAll('#fSpr .sprpick')].map((x) => x.getBoundingClientRect());
      const colunas = new Set(ps.map((r) => Math.round(r.left))).size;
      return { dentro: sh.left >= 0 && sh.right <= w + 1, rolagem: document.documentElement.scrollWidth - w, colunas, menor: Math.min(...ps.map((r) => r.height)), fora: ps.filter((r) => r.right > w + 1 || r.left < -1).length };
    });
    R.ok('no celular a janela cabe na largura da tela, a biblioteca tem 3 colunas ou mais, cada opção tem ao menos 40 px de altura e não há rolagem lateral', j.dentro && j.rolagem <= 1 && j.colunas >= 3 && j.menor >= 40 && j.fora === 0, JSON.stringify(j));
    await pg.waitForTimeout(450); await pg.screenshot({ path: path.join(SAIDA, 'pr16', 'sprite-janela-celular.png') });
    await pg.tap('#fSpr [data-a="sprite-browse"]').catch(() => {});
    await enviar(pg, await desenhar(pg, 'anel')); await esperaPrevia(pg);
    await pg.locator('#sprUse').scrollIntoViewIfNeeded(); await pg.waitForTimeout(300);
    // "inteiro na tela" como o navegador entende (IntersectionObserver: conta o corte da própria janela que rola e o da tela); os números
    // entram no detalhe para o caso de falhar
    const u = await pg.evaluate(() => new Promise((ok) => {
      const b = document.querySelector('#sprUse'), r = b.getBoundingClientRect(), sh = document.querySelector('#sheet'), s = sh.getBoundingClientRect(), vv = window.visualViewport;
      const io = new IntersectionObserver((es) => { io.disconnect(); ok({ ratio: es[es.length - 1].intersectionRatio, alto: r.height, botao: [r.top, r.bottom].map(Math.round), janela: [s.top, s.bottom].map(Math.round), rolagem: [sh.scrollTop, sh.scrollHeight, sh.clientHeight], tela: [innerWidth, innerHeight, document.documentElement.clientHeight], visual: vv ? [vv.width, vv.height, vv.scale, vv.offsetTop] : null }); }, { threshold: [0, 1] });
      io.observe(b);
    }));
    R.ok('no celular o botão "Usar esta imagem" aparece inteiro na tela e tem ao menos 40 px de altura', u.ratio >= 0.99 && u.alto >= 40, JSON.stringify(u));
    await pg.tap('#sprUse'); await pg.waitForTimeout(500);
    const cel = await rosto(pg, 'Carteira');
    R.ok('no celular, tocar em "Usar esta imagem" guarda o sprite e a linha o mostra', /^data:image/.test(cel.src) && cel.w === 128, JSON.stringify(cel).slice(0, 120));
    await pg.waitForTimeout(450); await pg.screenshot({ path: path.join(SAIDA, 'pr16', 'sprite-proprio-celular.png') });
    R.ok('nenhum erro de página no celular', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  await nav.close();
  process.exitCode = R.resumo() ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });
