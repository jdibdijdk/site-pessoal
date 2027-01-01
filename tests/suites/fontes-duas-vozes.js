// Fontes em duas vozes (PR 9): interface em Averia Sans, títulos e textos de leitura em Averia Libre.
//  - o padrão: o corpo sai em Averia Sans e todo h1 a h4, a marca e as notas saem em Averia Libre; varre as 20 abas e confere que
//    nenhum texto cai numa fonte que não seja uma das fontes do site;
//  - as cinco escolhas de "Fonte do site" (padrão, Poppins, Averia, Averia Sans, Averia Gruesa): a escolha vale nas duas vozes, é guardada,
//    e ao recarregar só a fonte escolhida é pré-carregada e baixada (nada de Poppins para quem usa Averia, e vice-versa);
//  - a Crimson Pro (Serifada) vem do próprio site, só baixa quando alguém escolhe a fonte serifada, e nada vai ao Google Fonts;
//  - nota impressa e caderno de questões impresso (MED) mantêm a fonte do documento nos títulos;
//  - a janela "Fontes" mostra as cinco opções, o padrão marcado e a amostra das duas vozes.
'use strict';
const fs = require('fs');
const path = require('path');
const { RAIZ, SITE, SAIDA, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');

const R = resultados('Fontes em duas vozes');
const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
const tam = (f) => fs.statSync(path.join(RAIZ, 'fonts', f)).size;
fs.mkdirSync(path.join(SAIDA, 'fontes'), { recursive: true });

// primeira família do estilo computado de cada seletor de um mapa { nome: seletor }
const FAMS = (pg, mapa) => pg.evaluate((m) => { const o = {}; for (const k of Object.keys(m)) { const e = document.querySelector(m[k]); o[k] = e ? getComputedStyle(e).fontFamily.split(',')[0].replace(/["']/g, '').trim() : null; } return o; }, mapa);
const CARREGADAS = () => [...document.fonts].filter((x) => x.status === 'loaded').map((x) => x.family.replace(/["']/g, '') + ' ' + x.weight + ' ' + x.style).sort();
const PRELOADS = () => [...document.head.querySelectorAll('link[rel="preload"]')].map((l) => l.getAttribute('href').replace('fonts/', '')).sort();

(async () => {
  // ======== 1) o que está escrito no CSS e no sw.js ========
  {
    const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
    R.ok('interface = Averia Sans (--font) e títulos/leitura = Averia Libre (--font-t) no padrão', /--font:var\(--f-avs\);/.test(css) && /--font-t:var\(--f-ave\);/.test(css));
    R.ok('a fonte reserva das Averia e da Montserrat não é mais o Poppins (ele só baixa se for escolhido)', ['--f-ave', '--f-avs', '--f-gru', '--mont'].every((v) => { const m = css.match(new RegExp(v + ":([^;]+);")); return m && !/Poppins/.test(m[1]); }));
    const par = { poppins: '--f-pop', averia: '--f-ave', avsans: '--f-avs', gruesa: '--f-gru' };
    R.ok('cada escolha do site usa uma fonte só nas duas vozes (html[data-sfont])', Object.keys(par).every((k) => css.includes('html[data-sfont="' + k + '"]{--font:var(' + par[k] + ');--font-t:var(' + par[k] + ')}')));
    R.ok('h1 a h4 usam a voz dos títulos; a nota impressa (.prn) e o caderno impresso (.mfdoc) mantêm a fonte do documento', /\nh1,h2,h3,h4\{margin:0;font-family:var\(--font-t\)\}\n/.test(css) && /\.prn h1\{[^}]*font-family:inherit\}/.test(css) && /\.prn h2,\.prn h3,\.prn h4\{[^}]*font-family:inherit\}/.test(html) && /\.mfdoc h1,\.mfdoc h2,\.mfdoc h3,\.mfdoc h4\{font-family:inherit\}/.test(html));
    R.ok('o tamanho de uma pré-carga cabe: as 3 fontes do padrão somam menos de 120 KB', tam('averia-sans-libre-400.woff2') + tam('averia-sans-libre-700.woff2') + tam('averia-libre-700.woff2') < 120 * 1024, (tam('averia-sans-libre-400.woff2') + tam('averia-sans-libre-700.woff2') + tam('averia-libre-700.woff2')) + ' bytes');
  }

  const nav = await abrirNavegador();

  // ======== 2) o padrão, a varredura das 20 abas e a Crimson Pro ========
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 1280, height: 800 } });
    const externos = [], baixadas = [], avisos = [];
    await pg.route(/fonts\.(googleapis|gstatic)\.com/, (r) => { externos.push(r.request().url().slice(0, 100)); r.abort(); });
    pg.on('requestfinished', (r) => { if (/\/fonts\/.+\.woff2/.test(r.url())) baixadas.push(r.url().split('/fonts/')[1]); });
    pg.on('console', (m) => { if (/preload/i.test(m.text())) avisos.push(m.text().slice(0, 140)); });
    await abrir(pg, SITE);
    await pg.waitForTimeout(3500);
    const primeira = await pg.evaluate(CARREGADAS);
    R.ok('primeiro desenho: só Averia Sans 400 e 700 e Averia Libre 700', JSON.stringify(primeira) === JSON.stringify(['Averia Libre 700 normal', 'Averia Sans Libre 400 normal', 'Averia Sans Libre 700 normal']), JSON.stringify(primeira));
    R.ok('o <head> pré-carrega exatamente essas três e mais nenhuma', JSON.stringify(await pg.evaluate(PRELOADS)) === JSON.stringify(['averia-libre-700.woff2', 'averia-sans-libre-400.woff2', 'averia-sans-libre-700.woff2']), JSON.stringify(await pg.evaluate(PRELOADS)));
    R.ok('sem aviso do navegador de pré-carga não usada e sem nenhuma Poppins nem Crimson Pro baixada', avisos.length === 0 && !baixadas.some((f) => /poppins|crimson/.test(f)), JSON.stringify({ avisos, baixadas }));
    const fam = await FAMS(pg, { body: 'body', titulo: 'h2.vt', card: 'h3', marca: '.sb-brand', botao: 'button' });
    R.ok('Painel: corpo e botões em Averia Sans; título da página, título de cartão e marca em Averia Libre', fam.body === 'Averia Sans Libre' && fam.botao === 'Averia Sans Libre' && fam.titulo === 'Averia Libre' && fam.card === 'Averia Libre' && fam.marca === 'Averia Libre', JSON.stringify(fam));
    R.ok('o padrão não deixa atributo nem valor guardado da fonte (é o estado "vazio")', await pg.evaluate(() => document.documentElement.dataset.sfont === undefined && localStorage.getItem('rotina_sfont') === '' && sFont() === 'duo'));

    // notas: a leitura é Averia Libre, títulos da nota também; a Crimson Pro só aparece com a fonte Serifada
    await pg.evaluate(() => {
      const n = { id: uid(), type: 'nota', title: 'Teste de fontes', html: '<h1>Título um</h1><h2>Título dois</h2><p>Texto de leitura com <b>negrito</b> e <i>itálico</i>, acentuação: ação, coração, é, ü.</p>', folderId: '', catId: '', cd: null, created: Date.now(), updated: Date.now() };
      S.notes.push(n); ACT['tab-go']({ dataset: { v: 'notas' } }); UI.nview = { type: 'note', id: n.id, edit: false }; renderMain();
    });
    await pg.waitForTimeout(500);
    const nota = Object.assign(await FAMS(pg, { corpo: '.ned', h1: '.ned h1' }), await pg.evaluate(() => ({ nfx: document.body.classList.contains('nfx'), nff: document.body.style.getPropertyValue('--nff') })));
    R.ok('nota aberta (igual ao site): texto e títulos da nota em Averia Libre (--nff = --font-t)', nota.corpo === 'Averia Libre' && nota.h1 === 'Averia Libre' && nota.nfx && nota.nff === 'var(--font-t)', JSON.stringify(nota));
    R.ok('com a nota aberta no padrão (Averia Libre) ainda nenhuma Crimson Pro foi baixada', !baixadas.some((f) => /crimson/.test(f)), JSON.stringify(baixadas));
    await pg.evaluate(() => { ACT['font-set']({ dataset: { k: 'note', v: 'serif' } }); });
    await pg.waitForTimeout(1200);
    await pg.evaluate(async () => { await document.fonts.load('400 16px "Crimson Pro"'); await document.fonts.load('italic 400 16px "Crimson Pro"'); });
    const serif = Object.assign(await FAMS(pg, { corpo: '.ned' }), await pg.evaluate(() => ({ crimson: [...document.fonts].filter((x) => /Crimson/.test(x.family) && x.status === 'loaded').map((x) => x.style).sort() })));
    R.ok('Serifada: a nota sai em Crimson Pro, normal e itálico, baixadas do próprio site', serif.corpo === 'Crimson Pro' && JSON.stringify(serif.crimson) === JSON.stringify(['italic', 'normal']) && baixadas.includes('crimson-pro.woff2') && baixadas.includes('crimson-pro-italic.woff2'), JSON.stringify({ serif, baixadas: baixadas.filter((f) => /crimson/.test(f)) }));
    await pg.screenshot({ path: path.join(SAIDA, 'fontes', 'nota_serifada.png') });
    await pg.evaluate(() => { ACT['font-set']({ dataset: { k: 'note', v: 'poppins' } }); });
    await pg.evaluate(() => { UI.nview = null; ACT['tab-go']({ dataset: { v: 'painel' } }); });
    // todas as abas: título em Averia Libre, e nenhum texto fora das fontes do site
    const ids = await pg.evaluate(() => TABS.map((t) => t[0]));
    const foraDaVoz = [], titulosFora = [], estranhas = {};
    const PERMITIDAS = ['Averia Sans Libre', 'Averia Libre', 'Averia Gruesa Libre', 'Crimson Pro'];
    for (const id of ids) {
      await pg.evaluate((v) => { ACT['tab-go']({ dataset: { v } }); }, id);
      await pg.waitForTimeout(280);
      const r = await pg.evaluate((perm) => {
        const tit = [], estr = {};
        for (const e of document.querySelectorAll('body *')) {
          if (e.closest('svg') || e.closest('.vn-dlg')) continue;
          const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
          if (r.width < 2 || r.height < 2 || cs.display === 'none' || cs.visibility === 'hidden') continue;
          const f = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
          if (/^H[1-4]$/.test(e.tagName) && f !== 'Averia Libre') tit.push(e.tagName + '.' + e.className + ' ' + f);
          const temTexto = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
          if (temTexto && !perm.includes(f)) { const k = e.tagName.toLowerCase() + '.' + String(e.className).split(' ')[0] + ' ' + f; estr[k] = (estr[k] || 0) + 1; }
        }
        return { tit, estr };
      }, PERMITIDAS);
      r.tit.forEach((x) => titulosFora.push(id + ': ' + x));
      Object.keys(r.estr).forEach((k) => { estranhas[k] = (estranhas[k] || []).concat(id); });
    }
    R.ok('as ' + ids.length + ' abas: todo h1 a h4 visível está em Averia Libre', titulosFora.length === 0, titulosFora.slice(0, 6).join(' | '));
    const lista = Object.keys(estranhas).map((k) => k + ' (' + estranhas[k].slice(0, 3).join(',') + ')');
    R.ok('as ' + ids.length + ' abas: nenhum texto cai numa fonte de fora do site (só as Averia e a Crimson Pro)', lista.length === 0, lista.slice(0, 8).join(' | '));

    R.ok('nenhum pedido ao Google Fonts (fonts.googleapis.com / fonts.gstatic.com) em toda a sessão', externos.length === 0, JSON.stringify(externos));
    R.ok('sem erro de página', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ======== 3) documentos: a nota impressa e o caderno impresso mantêm a fonte do documento nos títulos ========
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 1280, height: 800 } });
    await abrir(pg, SITE);
    const r = await pg.evaluate(() => {
      const f = (e) => getComputedStyle(e).fontFamily.split(',')[0].replace(/["']/g, '').trim();
      const st = document.createElement('style'); st.textContent = MF_CSS_PRINT; document.head.appendChild(st); // o mesmo CSS que o app injeta ao imprimir o caderno de questões
      const box = document.createElement('div');
      box.innerHTML = '<div class="prn" id="t1"><h1>Título</h1><h2>Seção</h2><div class="ned"><h2>No texto</h2><p>Texto</p></div></div>' +
        '<div class="prn fx" id="t2" style="--pff:var(--f-pop)"><h1>Título</h1><h3>Seção</h3><div class="ned"><h2>No texto</h2><p>Texto</p></div></div>' +
        '<div class="mfdoc" id="t3"><section class="pq"><h2>1. Questão</h2></section><h3>Gabarito</h3></div>' +
        '<div id="t4"><h2>Fora de documento</h2></div>';
      document.body.appendChild(box);
      const q = (s) => box.querySelector(s);
      const out = { pad_h1: f(q('#t1 h1')), pad_h2: f(q('#t1 h2')), pad_ned: f(q('#t1 .ned p')), pad_nedh: f(q('#t1 .ned h2')), fx_h1: f(q('#t2 h1')), fx_h3: f(q('#t2 h3')), fx_ned: f(q('#t2 .ned p')), fx_nedh: f(q('#t2 .ned h2')), mf_h2: f(q('#t3 h2')), mf_h3: f(q('#t3 h3')), fora: f(q('#t4 h2')) };
      box.remove(); st.remove();
      return out;
    });
    R.ok('nota impressa "igual ao site": título, seções e texto na voz de leitura (Averia Libre)', r.pad_h1 === 'Averia Libre' && r.pad_h2 === 'Averia Libre' && r.pad_ned === 'Averia Libre' && r.pad_nedh === 'Averia Libre', JSON.stringify(r));
    R.ok('nota impressa com fonte escolhida (Poppins): título, seção e texto seguem a fonte do documento', r.fx_h1 === 'Poppins' && r.fx_h3 === 'Poppins' && r.fx_ned === 'Poppins' && r.fx_nedh === 'Poppins', JSON.stringify(r));
    R.ok('caderno de questões impresso (.mfdoc): títulos herdam o Poppins do documento; fora de documento o título é Averia Libre', r.mf_h2 === 'Poppins' && r.mf_h3 === 'Poppins' && r.fora === 'Averia Libre', JSON.stringify(r));
    R.ok('sem erro de página', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ======== 4) a escolha em Ajustes: janela "Fontes", as cinco opções e o que baixa depois de recarregar ========
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 1280, height: 800 } });
    const avisos = [], baixadas = [];
    pg.on('console', (m) => { if (/preload/i.test(m.text())) avisos.push(m.text().slice(0, 140)); });
    pg.on('requestfinished', (r) => { if (/\/fonts\/.+\.woff2/.test(r.url())) baixadas.push(r.url().split('/fonts/')[1]); });
    await abrir(pg, SITE);
    await pg.evaluate(() => { ACT['font-dlg']({ dataset: {} }); });
    await pg.waitForTimeout(400);
    const dlg = await pg.evaluate(() => {
      const op = [...document.querySelectorAll('#fontdlg .fopt[data-k="site"]')];
      const notas = [...document.querySelectorAll('#fontdlg .fopt[data-k="note"]')];
      const amostra = document.querySelector('#fontdlg .fopt[data-k="site"][data-v="duo"] .fsmt');
      return { ordem: op.map((b) => b.dataset.v), rot: op.map((b) => b.querySelector('.fon').textContent.trim()), marcada: op.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.v), notas: notas.map((b) => b.dataset.v + '=' + b.querySelector('.fon').textContent.trim()), tituloAmostra: amostra ? getComputedStyle(amostra).fontFamily.split(',')[0].replace(/["']/g, '') : null, ajuda: document.querySelectorAll('#fontdlg .hlpb').length };
    });
    R.ok('janela Fontes: cinco opções do site (padrão primeiro), o padrão marcado e rotulado "(padrão)"', JSON.stringify(dlg.ordem) === JSON.stringify(['duo', 'poppins', 'averia', 'avsans', 'gruesa']) && JSON.stringify(dlg.marcada) === JSON.stringify(['duo']) && /\(padrão\)$/.test(dlg.rot[0]) && /Averia Sans/.test(dlg.rot[0]) && /Averia Libre/.test(dlg.rot[0]) && !dlg.rot.slice(1).some((x) => /padrão/.test(x)), JSON.stringify(dlg.rot));
    R.ok('a amostra do padrão mostra as duas vozes (título em Averia Libre)', dlg.tituloAmostra === 'Averia Libre', String(dlg.tituloAmostra));
    R.ok('notas: "Igual ao site (Averia)" (a fonte de leitura de verdade) e o Poppins fixo como outra opção', dlg.notas[0] === 'poppins=Igual ao site (Averia)' && dlg.notas.includes('pop=Poppins'), JSON.stringify(dlg.notas));
    R.ok('continuam dois "?" na janela (site e notas)', dlg.ajuda === 2, String(dlg.ajuda));
    await pg.screenshot({ path: path.join(SAIDA, 'fontes', 'janela_fontes.png') });

    const esperado = { poppins: ['Poppins', 'Poppins'], averia: ['Averia Libre', 'Averia Libre'], avsans: ['Averia Sans Libre', 'Averia Sans Libre'], gruesa: ['Averia Gruesa Libre', 'Averia Gruesa Libre'] };
    const carregadasEsperadas = {
      poppins: ['Poppins 400 normal', 'Poppins 500 normal', 'Poppins 600 normal', 'Poppins 700 normal'],
      averia: ['Averia Libre 400 normal', 'Averia Libre 700 normal'],
      avsans: ['Averia Sans Libre 400 normal', 'Averia Sans Libre 700 normal'],
      gruesa: ['Averia Gruesa Libre 100 900 normal']
    };
    const preloadEsperado = {
      poppins: ['poppins-400.woff2', 'poppins-500.woff2', 'poppins-600.woff2', 'poppins-700.woff2'],
      averia: ['averia-libre-400.woff2', 'averia-libre-700.woff2'],
      avsans: ['averia-sans-libre-400.woff2', 'averia-sans-libre-700.woff2'],
      gruesa: ['averia-gruesa-libre-400.woff2']
    };
    for (const v of ['poppins', 'averia', 'avsans', 'gruesa']) {
      // escolhe pelo botão da janela (clique de verdade)
      await pg.click('#fontdlg .fopt[data-k="site"][data-v="' + v + '"]', { timeout: 8000 });
      await pg.waitForTimeout(500);
      const a = Object.assign(await FAMS(pg, { corpo: 'body', titulo: 'h2', marca: '.sb-brand' }), await pg.evaluate(() => ({ attr: document.documentElement.dataset.sfont, ls: localStorage.getItem('rotina_sfont'), pref: S.prefs.sfont, marcada: document.querySelector('#fontdlg .fopt[data-k="site"][aria-pressed="true"]').dataset.v })));
      R.ok('escolher ' + v + ': atributo, valor guardado e preferência ficam "' + v + '"; corpo e títulos na mesma fonte', a.attr === v && a.ls === v && a.pref === v && a.marcada === v && a.corpo === esperado[v][0] && a.titulo === esperado[v][1] && a.marca === esperado[v][1], JSON.stringify(a));
      // recarrega: só a fonte escolhida é pré-carregada e baixada
      baixadas.length = 0;
      await pg.reload({ waitUntil: 'load' });
      await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
      await pg.waitForTimeout(3500);
      const depois = { attr: await pg.evaluate(() => document.documentElement.dataset.sfont), carregadas: await pg.evaluate(CARREGADAS), pre: await pg.evaluate(PRELOADS), corpo: await pg.evaluate(() => getComputedStyle(document.body).fontFamily.split(',')[0].replace(/["']/g, '')) };
      R.ok('recarregar com ' + v + ': pré-carrega só essa fonte e o primeiro desenho usa só ela', depois.attr === v && JSON.stringify(depois.pre) === JSON.stringify(preloadEsperado[v]) && JSON.stringify(depois.carregadas) === JSON.stringify(carregadasEsperadas[v]) && depois.corpo === esperado[v][0], JSON.stringify(depois));
      R.ok('recarregar com ' + v + ': nenhum arquivo de outra fonte é baixado', baixadas.length === preloadEsperado[v].length && baixadas.every((f) => preloadEsperado[v].includes(f)), JSON.stringify(baixadas));
      await pg.evaluate(() => { ACT['font-dlg']({ dataset: {} }); });
      await pg.waitForTimeout(300);
    }
    // de volta ao padrão: atributo some, valor guardado fica vazio e as duas vozes voltam
    await pg.click('#fontdlg .fopt[data-k="site"][data-v="duo"]', { timeout: 8000 });
    await pg.waitForTimeout(500);
    const d = Object.assign(await FAMS(pg, { corpo: 'body', titulo: 'h2' }), await pg.evaluate(() => ({ attr: document.documentElement.dataset.sfont, ls: localStorage.getItem('rotina_sfont'), pref: S.prefs.sfont })));
    R.ok('voltar ao padrão: sem atributo, valor guardado vazio, corpo em Averia Sans e título em Averia Libre', d.attr === undefined && d.ls === '' && d.pref === '' && d.corpo === 'Averia Sans Libre' && d.titulo === 'Averia Libre', JSON.stringify(d));
    // quem já tinha escolhido Averia Sans (uma fonte só) continua com uma fonte só; "Poppins padrão" antigo (vazio) vira o novo padrão
    const leg = {};
    for (const [nome, valor] of [['avsans', 'avsans'], ['vazio', ''], ['invalido', 'qualquercoisa']]) {
      await pg.evaluate((v) => { S.prefs.sfont = v; applyLook(); }, valor);
      const x = await FAMS(pg, { corpo: 'body', titulo: 'h2' });
      leg[nome] = [x.corpo, x.titulo].concat(nome === 'invalido' ? [await pg.evaluate(() => sFont())] : []);
    }
    await pg.evaluate(() => { S.prefs.sfont = ''; applyLook(); });
    R.ok('preferências antigas: "avsans" continua fonte única; vazio e valor inválido viram o padrão', JSON.stringify(leg.avsans) === JSON.stringify(['Averia Sans Libre', 'Averia Sans Libre']) && JSON.stringify(leg.vazio) === JSON.stringify(['Averia Sans Libre', 'Averia Libre']) && JSON.stringify(leg.invalido) === JSON.stringify(['Averia Sans Libre', 'Averia Libre', 'duo']), JSON.stringify(leg));
    R.ok('nenhum aviso de pré-carga não usada em todas as recargas', avisos.length === 0, JSON.stringify(avisos));
    R.ok('sem erro de página', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // ======== 5) celular: o padrão cabe (sem rolagem lateral) e os títulos continuam em Averia Libre ========
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await abrir(pg, SITE);
    const ids = ['painel', 'semana', 'tarefas', 'notas', 'fin'];
    const largos = [];
    for (const id of ids) {
      await pg.evaluate((v) => { ACT['tab-go']({ dataset: { v } }); }, id);
      await pg.waitForTimeout(350);
      const w = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: innerWidth }));
      if (w.sw > w.vw + 1) largos.push(id + ' ' + w.sw + '>' + w.vw);
    }
    R.ok('celular (390 px): painel, semana, tarefas, notas e finanças sem rolagem lateral com as novas fontes', largos.length === 0, largos.join(' | '));
    await pg.evaluate(() => { ACT['tab-go']({ dataset: { v: 'painel' } }); });
    await pg.waitForTimeout(300);
    await pg.screenshot({ path: path.join(SAIDA, 'fontes', 'celular_painel.png') });
    R.ok('sem erro de página', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  await nav.close();
  process.exitCode = R.resumo() ? 1 : 0;
// se algo travar no meio (um botão que não existe mais, por exemplo), as verificações que já rodaram aparecem no resumo junto com o erro
})().catch((e) => { R.ok('a suíte foi até o fim sem erro', false, String(e && e.message).split('\n')[0].slice(0, 200)); R.resumo(); process.exit(1); });
