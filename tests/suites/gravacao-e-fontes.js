// Gravação local e fontes (itens 29 e 31 do plano de limpeza):
//  - as fontes em fonts/*.woff2 (fora do HTML, sem servidor de fontes de terceiros), só a fonte em uso pré-carregada (Averia Sans
//    na interface e Averia Libre nos títulos, no padrão), cache próprio no service worker, funcionando sem internet e sem
//    baixar tudo de novo a cada versão do app;
//  - aviso fixo quando o navegador não deixa gravar neste aparelho (armazenamento cheio ou bloqueado).
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { RAIZ, SITE, SAIDA, abrirNavegador, novaPagina, abrir, resultados, servidor, lerSw } = require('../lib');

const R = resultados('Gravação local e fontes');
const sw = lerSw();
const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
const nomesFonte = sw.FONT_NOW.map((u) => u.split('/').pop()).sort();
// o que o padrão desenha no primeiro quadro: Averia Sans 400 e 700 (interface) e Averia Libre 700 (títulos), as três pré-carregadas pelo <head>
const PRIMEIRA = ['Averia Libre 700 normal', 'Averia Sans Libre 400 normal', 'Averia Sans Libre 700 normal'];
const CARREGADAS = () => [...document.fonts].filter((x) => x.status === 'loaded').map((x) => x.family.replace(/["']/g, '') + ' ' + x.weight + ' ' + x.style).sort();
fs.mkdirSync(path.join(SAIDA, 'gravacao'), { recursive: true });

// grava o que o navegador faria com a cota cheia: só a chave principal do app falha
const ENCHER = () => { const o = Storage.prototype.setItem; window.__setItem = o; Storage.prototype.setItem = function (k, v) { if (k === 'rotina_estudos_v2') throw new DOMException('cheio', 'QuotaExceededError'); return o.apply(this, arguments); }; };
const ESVAZIAR = () => { Storage.prototype.setItem = window.__setItem; };

(async () => {
  const nav = await abrirNavegador();

  // ======== fontes: arquivos e HTML ========
  R.ok('index.html sem fontes em base64 (data:font)', !/data:font\//.test(html));
  const woff = fs.readdirSync(path.join(RAIZ, 'fonts')).filter((f) => /\.woff2$/.test(f));
  R.ok('os ' + woff.length + ' arquivos woff2 (Montserrat, Poppins, Averia e Crimson Pro) começam com "wOF2"', woff.length >= 20 && ['crimson-pro', 'crimson-pro-italic', 'poppins-400', 'averia-sans-libre-400'].every((f) => woff.includes(f + '.woff2')) && woff.every((f) => { try { return fs.readFileSync(path.join(RAIZ, 'fonts', f)).slice(0, 4).toString() === 'wOF2'; } catch (e) { return false; } }), woff.length + ' arquivos');
  const faces = html.match(/@font-face\{[^}]*\}/g) || [];
  R.ok('todos os @font-face apontam para fonts/*.woff2', faces.length >= 20 && faces.every((x) => /src:url\(fonts\/[a-z0-9-]+\.woff2\)/.test(x)), faces.length + ' blocos');
  const cabeca = html.slice(0, html.indexOf('</head>'));
  R.ok('nenhuma pré-carga fixa no HTML: o script do <head> pré-carrega só a fonte que está em uso', !/<link rel="preload"/.test(cabeca) && /_l\.rel="preload"/.test(cabeca) && /_l\.crossOrigin="anonymous"/.test(cabeca));
  R.ok('o HTML não pede nada aos servidores de fontes de terceiros (Google Fonts)', !/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(html));
  R.ok('a Crimson Pro é servida pelo próprio site (normal e itálico, peso variável, só o latim)', /@font-face\{font-family:'Crimson Pro';font-style:normal;font-weight:200 900;[^}]*src:url\(fonts\/crimson-pro\.woff2\)[^}]*unicode-range:U\+0000-00FF/.test(html) && /@font-face\{font-family:'Crimson Pro';font-style:italic;font-weight:200 900;[^}]*src:url\(fonts\/crimson-pro-italic\.woff2\)[^}]*unicode-range:U\+0000-00FF/.test(html));
  R.ok('licença das fontes registrada', ['OFL-Montserrat-Poppins.txt', 'OFL-Averia.txt', 'OFL-CrimsonPro.txt'].every((f) => fs.existsSync(path.join(RAIZ, 'fonts', f))));

  // ======== fontes: carregamento no navegador (sem service worker) ========
  {
    const { ctx, pg, erros } = await novaPagina(nav);
    const baixadas = [], avisos = [];
    pg.on('requestfinished', (r) => { if (/\/fonts\/.+\.woff2/.test(r.url())) baixadas.push(r.url().split('/fonts/')[1]); });
    pg.on('console', (m) => { if (/preload/i.test(m.text())) avisos.push(m.text().slice(0, 140)); });
    await abrir(pg, SITE);
    await pg.waitForTimeout(3000);
    const f = await pg.evaluate(CARREGADAS);
    R.ok('o primeiro desenho usa só Averia Sans 400 e 700 e Averia Libre 700 (os pré-carregados)', JSON.stringify(f) === JSON.stringify(PRIMEIRA), JSON.stringify(f));
    R.ok('cada fonte baixou uma vez só (a pré-carga é reaproveitada)', JSON.stringify([...new Set(baixadas)].sort()) === JSON.stringify(['averia-libre-700.woff2', 'averia-sans-libre-400.woff2', 'averia-sans-libre-700.woff2']) && baixadas.length === 3, JSON.stringify(baixadas));
    R.ok('sem aviso do navegador de pré-carga não usada', avisos.length === 0, JSON.stringify(avisos));
    R.ok('o corpo da página usa Averia Sans e os títulos usam Averia Libre', await pg.evaluate(() => /^"?Averia Sans Libre/.test(getComputedStyle(document.body).fontFamily) && /^"?Averia Libre/.test(getComputedStyle(document.querySelector('h2')).fontFamily)));
    const mont = await pg.evaluate(async () => { const a = await document.fonts.load('400 16px Montserrat'), i = await document.fonts.load('italic 400 16px Montserrat'); return [a.length && a[0].status, i.length && i[0].status]; });
    R.ok('Montserrat (normal e itálico) carrega sob demanda do arquivo', mont[0] === 'loaded' && mont[1] === 'loaded', JSON.stringify(mont));
    const wid = await pg.evaluate(async () => { await Promise.all(['400 20px Poppins', '700 20px Poppins', '400 20px Montserrat'].map((x) => document.fonts.load(x))); const probe = (fam, w, st) => { const s = document.createElement('span'); s.textContent = 'Hematologia e Cardiologia 0123456789'; s.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font-size:20px;font-family:"' + fam + '",serif;font-weight:' + w + ';font-style:' + st; document.body.appendChild(s); const r = s.getBoundingClientRect().width; s.remove(); return Math.round(r); }; return { p4: probe('Poppins', 400, 'normal'), p7: probe('Poppins', 700, 'normal'), m: probe('Montserrat', 400, 'normal'), as: probe('Averia Sans Libre', 400, 'normal'), al: probe('Averia Libre', 700, 'normal'), reserva: probe('NaoExiste', 400, 'normal') }; });
    R.ok('os textos saem em Averia, Poppins e Montserrat de verdade (larguras diferentes da fonte reserva)', wid.as !== wid.reserva && wid.al !== wid.reserva && wid.p4 !== wid.reserva && wid.m !== wid.reserva && wid.p7 > wid.p4, JSON.stringify(wid));
    R.ok('sem erro de página', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ======== fontes: service worker, cache próprio, sem internet e troca de versão ========
  // cópia do site numa pasta temporária (o teste troca o sw.js para simular uma atualização) e servidor que registra os pedidos
  {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'site-sw-'));
    for (const f of ['index.html', 'sw.js', 'manifest.webmanifest', 'favicon.svg', 'icons', 'fonts', 'w']) fs.cpSync(path.join(RAIZ, f), path.join(tmp, f), { recursive: true });
    const srv = await servidor(tmp);
    const { ctx, pg } = await novaPagina(nav, { serviceWorkers: 'allow' });
    await abrir(pg, srv.url, { amostra: false });
    await pg.evaluate(() => navigator.serviceWorker.ready);
    await pg.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => {});
    await pg.waitForTimeout(1500);
    const emFontes = () => pg.evaluate(async (n) => (await (await caches.open(n)).keys()).map((r) => r.url.split('/fonts/')[1]).sort(), sw.FONTS);
    const nomesCaches = () => pg.evaluate(async () => (await caches.keys()).sort());
    const c1 = await emFontes();
    R.ok('a instalação cria o cache de fontes com os arquivos padrão (Averia Sans e Averia Libre, 400 e 700)', JSON.stringify(c1) === JSON.stringify(nomesFonte), JSON.stringify(c1));
    R.ok('o cache do app continua versionado (' + sw.CACHE + ')', (await nomesCaches()).includes(sw.CACHE));
    R.ok('a página controlada pelo service worker usa as 3 fontes do primeiro desenho', JSON.stringify(await pg.evaluate(CARREGADAS)) === JSON.stringify(PRIMEIRA));
    // sem internet de verdade: o servidor derruba as conexões
    srv.cair(true);
    await pg.reload({ waitUntil: 'load' }).catch(() => {});
    await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
    await pg.waitForTimeout(1500);
    const off = { t: await pg.evaluate(() => document.title), f: await pg.evaluate(CARREGADAS) };
    R.ok('sem internet: a página abre e as 3 fontes carregam do cache', /Site do Luís/.test(off.t) && JSON.stringify(off.f) === JSON.stringify(PRIMEIRA), JSON.stringify(off));
    srv.cair(false);
    // fonte fora do pacote padrão (Poppins): baixada uma vez, guardada
    srv.log.length = 0;
    await pg.evaluate(async () => { await document.fonts.load('400 16px Poppins'); });
    await pg.waitForTimeout(800);
    const c2 = await emFontes();
    R.ok('a fonte usada depois (Poppins) entra no cache de fontes', c2.includes('poppins-400.woff2') && c2.length === nomesFonte.length + 1, JSON.stringify(c2));
    R.ok('a Poppins foi baixada uma única vez', srv.log.filter((p) => p === '/fonts/poppins-400.woff2').length === 1, JSON.stringify(srv.log));
    // atualização do app: o sw.js ganha outra versão
    fs.writeFileSync(path.join(tmp, 'sw.js'), fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8').replace(/const VERSION = '[^']+';/, "const VERSION = 'vTESTE';"));
    srv.log.length = 0;
    await pg.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
    await pg.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); for (let i = 0; i < 80 && !r.waiting; i++) await new Promise((x) => setTimeout(x, 250)); });
    // o app recarrega a página sozinho quando o service worker novo assume (controllerchange): espera o recarregamento antes de olhar os caches
    const navegou = pg.waitForEvent('framenavigated', { predicate: (f) => f === pg.mainFrame(), timeout: 20000 }).catch(() => null);
    const enviou = await pg.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); if (r.waiting) { r.waiting.postMessage({ type: 'skip' }); return true; } return false; });
    R.ok('a atualização: o worker novo fica em espera até o usuário tocar em "Atualizar"', enviou);
    R.ok('a atualização: o app recarrega sozinho quando o service worker novo assume', !!(await navegou));
    await pg.waitForLoadState('load').catch(() => {});
    await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
    await pg.waitForTimeout(800);
    const ks = await nomesCaches();
    const c3 = await emFontes();
    R.ok('a atualização: o cache do app é trocado e o de fontes continua com os mesmos arquivos', ks.includes(CACHE_DE('vTESTE')) && !ks.includes(sw.CACHE) && ks.includes(sw.FONTS) && c3.length === nomesFonte.length + 1, JSON.stringify({ ks, n: c3.length }));
    R.ok('a atualização: nenhuma fonte da pasta fonts/ foi baixada de novo', !srv.log.some((p) => /^\/fonts\//.test(p)), JSON.stringify(srv.log.filter((p) => /fonts/.test(p))));
    R.ok('a atualização: o HTML foi baixado de novo (o cache do app é recriado)', srv.log.includes('/index.html') || srv.log.includes('/'), srv.log.length + ' pedidos');
    R.ok('a atualização: as fontes dos widgets (w/fonts) ficam no cache do app, que é recriado', srv.log.filter((p) => /^\/w\/fonts\//.test(p)).length === 3, JSON.stringify(srv.log.filter((p) => /^\/w\/fonts\//.test(p))));
    srv.log.length = 0;
    await pg.reload({ waitUntil: 'load' }).catch(() => {});
    await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
    await pg.waitForTimeout(1500);
    const f2 = await pg.evaluate(CARREGADAS);
    R.ok('depois da atualização, recarregar usa as fontes do cache sem pedir nada à rede', JSON.stringify(f2) === JSON.stringify(PRIMEIRA) && !srv.log.some((p) => /^\/fonts\//.test(p)), JSON.stringify(srv.log.filter((p) => /fonts/.test(p))));
    await ctx.close();
    await srv.fechar();
  }

  // ======== aviso quando a gravação local falha (item 29) ========
  {
    const { ctx, pg, erros } = await novaPagina(nav);
    await abrir(pg, SITE);
    await pg.addStyleTag({ content: '#toast,#sync{display:none!important}' });
    const st = () => pg.evaluate(() => { const w = document.getElementById('storeWarn'); const r = w.getBoundingClientRect(), cs = getComputedStyle(w); return { hidden: w.hidden, cls: document.body.classList.contains('has-storewarn'), role: w.getAttribute('role'), bg: cs.backgroundColor, color: cs.color, pos: cs.position, top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), vw: innerWidth, vh: innerHeight, text: w.innerText.replace(/\s+/g, ' ').trim(), fail: Store.fail }; });
    const s0 = await st();
    R.ok('antes de falhar: aviso escondido e Store.fail falso', s0.hidden && !s0.cls && s0.fail === false);
    await pg.evaluate(ENCHER);
    await pg.evaluate(() => { S.tasks[0].title = S.tasks[0].title + ' (editada)'; save(); });
    await pg.waitForTimeout(250);
    const s1 = await st();
    R.ok('falha ao gravar: o aviso aparece na hora (role=alert) e Store.fail fica verdadeiro', !s1.hidden && s1.cls && s1.role === 'alert' && s1.fail === true, JSON.stringify([s1.hidden, s1.role, s1.fail]));
    R.ok('o aviso usa o laranja do Caderno com texto branco e fica fixo dentro da tela', s1.bg === 'rgb(252, 79, 0)' && s1.color === 'rgb(255, 255, 255)' && s1.pos === 'fixed' && s1.left >= 0 && s1.right <= s1.vw && s1.bottom <= s1.vh && s1.top > 0, JSON.stringify([s1.bg, s1.color, s1.pos, s1.left, s1.right, s1.bottom]));
    R.ok('o texto explica o problema e o que fazer', /Não deu para salvar/.test(s1.text) && /Baixe uma cópia/.test(s1.text), s1.text);
    await pg.screenshot({ path: path.join(SAIDA, 'gravacao', 'aviso_desktop.png') });
    for (const t of ['tarefas', 'fin', 'notas']) { await pg.evaluate((t) => { ACT['tab-go']({ dataset: { v: t } }); }, t); await pg.waitForTimeout(250); }
    const s2 = await st();
    R.ok('o aviso continua visível ao trocar de aba', !s2.hidden && s2.bottom <= s2.vh);
    const [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 8000 }).catch(() => null), pg.click('#storeWarn [data-a="data-export"]')]);
    let dj = null;
    if (dl) { try { dj = JSON.parse(fs.readFileSync(await dl.path(), 'utf8')); } catch (e) {} }
    R.ok('"Baixar cópia" baixa o backup em JSON com os dados atuais', dl && /^rotina-backup-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()) && dj && Array.isArray(dj.tasks) && /\(editada\)/.test(JSON.stringify(dj.tasks)), dl && dl.suggestedFilename());
    await pg.evaluate(() => { UI.ajTab = 'dados'; ACT['tab-go']({ dataset: { v: 'ajustes' } }); }); await pg.waitForTimeout(400);
    R.ok('Ajustes › Dados mantém o aviso antigo', await pg.evaluate(() => /bloqueou o armazenamento local/.test(document.getElementById('main').innerText)));
    await pg.click('#storeWarn [data-a="store-warn-x"]'); await pg.waitForTimeout(200);
    const s3 = await st();
    R.ok('dispensar esconde o aviso', s3.hidden && !s3.cls);
    await pg.evaluate(() => { save(); }); await pg.waitForTimeout(200);
    R.ok('nova falha em seguida não reabre (10 minutos de sossego)', (await st()).hidden);
    await pg.evaluate(() => { storeWarn.until = 0; save(); }); await pg.waitForTimeout(200);
    const s5 = await st();
    R.ok('passado o prazo, a próxima falha mostra o aviso de novo', !s5.hidden && s5.cls);
    await pg.evaluate(ESVAZIAR); await pg.evaluate(() => { save(); }); await pg.waitForTimeout(250);
    const s6 = await st();
    const gravou = await pg.evaluate(() => /\(editada\)/.test(localStorage.getItem('rotina_estudos_v2') || ''));
    R.ok('voltando a gravar, o aviso some sozinho e os dados chegam ao armazenamento', s6.hidden && !s6.cls && s6.fail === false && gravou, JSON.stringify([s6.hidden, s6.fail, gravou]));
    R.ok('sem erro de página', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ======== aviso no celular e no escuro; empilhamento com "Nova versão" e toast ========
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await abrir(pg, SITE);
    await pg.evaluate(ENCHER);
    await pg.evaluate(() => { save(); PWA.banner(); toast('Mensagem de teste'); });
    await pg.waitForTimeout(500);
    const medir = () => pg.evaluate(() => { const r = (e) => e.getBoundingClientRect(), w = r(document.getElementById('storeWarn')), u = r(document.getElementById('updbar')), t = r(document.getElementById('toast')); return { vw: innerWidth, hidden: document.getElementById('storeWarn').hidden, wL: Math.round(w.left), wR: Math.round(w.right), wTop: Math.round(w.top), wB: Math.round(w.bottom), wH: Math.round(w.height), uBottom: Math.round(u.bottom), uTop: Math.round(u.top), tBottom: Math.round(t.bottom), tShow: document.getElementById('toast').classList.contains('show'), mb: parseFloat(getComputedStyle(document.querySelector('main')).marginBottom), sh: document.documentElement.scrollHeight, swh: parseInt(document.body.style.getPropertyValue('--sw-h')) || 0, rolagemLateral: document.documentElement.scrollWidth > innerWidth, vh: innerHeight }; });
    const a = await medir();
    R.ok('celular (390 px): o aviso cabe na tela, sem rolagem lateral', !a.hidden && a.wL >= 0 && a.wR <= a.vw && a.wB <= a.vh && !a.rolagemLateral && a.wH < 160, JSON.stringify(a));
    R.ok('celular: "Nova versão disponível" e o toast ficam acima do aviso e não se sobrepõem entre si', a.tShow && a.uBottom <= a.wTop && a.tBottom <= a.wTop && a.tBottom <= a.uTop, JSON.stringify(a));
    R.ok('celular: a página ganha espaço no fim (margem maior que o aviso) e --sw-h acompanha a altura', a.mb >= a.wH + 30 && Math.abs(a.swh - a.wH) <= 1, JSON.stringify([a.mb, a.wH, a.swh]));
    await pg.screenshot({ path: path.join(SAIDA, 'gravacao', 'aviso_empilhado_celular.png') });
    await pg.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await pg.waitForTimeout(250);
    await pg.screenshot({ path: path.join(SAIDA, 'gravacao', 'aviso_celular_escuro.png') });
    await pg.setViewportSize({ width: 1280, height: 800 }); await pg.waitForTimeout(500);
    await pg.evaluate(() => { toast('Outra mensagem'); }); await pg.waitForTimeout(400);
    const d = await medir();
    R.ok('desktop (redimensionado): a altura medida do aviso foi atualizada sozinha e nada se sobrepõe', Math.abs(d.swh - d.wH) <= 1 && d.uBottom <= d.wTop && d.tBottom <= d.wTop && d.tBottom <= d.uTop, JSON.stringify(d));
    await pg.click('#storeWarn [data-a="store-warn-x"]'); await pg.waitForTimeout(300);
    const e = await pg.evaluate(() => ({ u: Math.round(innerHeight - document.getElementById('updbar').getBoundingClientRect().bottom), mb: parseFloat(getComputedStyle(document.querySelector('main')).marginBottom), sh: document.documentElement.scrollHeight }));
    R.ok('ao dispensar, o "Nova versão disponível" volta ao rodapé e o espaço extra some', e.u < 40 && e.mb === 0 && e.sh < d.sh, JSON.stringify([e, d.sh]));
    R.ok('sem erro de página', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  await nav.close();
  R.resumo();
})().catch((e) => { console.error('FALHA o teste parou com erro:', e); process.exit(1); });

function CACHE_DE(versao) { return 'rotina-app-' + versao; }
