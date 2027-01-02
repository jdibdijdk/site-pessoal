// Vinil: aba nova no grupo Execução (depois de Tarefas) com o toca-discos do Spotify. A música continua ao sair da aba, e um disco
// girando aparece no cabeçalho em qualquer outra aba: tocar nele pausa e mostra o botão que volta para a aba.
// O Spotify é simulado (login, API e player), então o teste não precisa de conta nem de internet.
'use strict';
const { SITE, LAUNCH, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');
const R = resultados('Vinil: aba, disco no cabeçalho e conexão com o Spotify');

const ORIGEM = new URL(SITE).origin;
const VOLTA = ORIGEM + new URL(SITE).pathname.replace(/index\.html$/, '');
const CLIENT_ID = '0123456789abcdef0123456789abcdef';
const ICONE = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#c96f3b"/></svg>');

// ---- o Spotify de mentira ----
const faixa = (n, ms) => ({ uri: 'spotify:track:t' + n, id: 't' + n, name: 'Faixa ' + n, artists: [{ name: 'Artista Teste' }], duration_ms: ms || 180000, external_urls: {} });
const ALBUNS = ['Um', 'Dois', 'Tres'].map((nome, i) => ({
  added_at: '2026-0' + (i + 1) + '-10T00:00:00Z',
  album: { id: 'alb' + i, uri: 'spotify:album:alb' + i, name: 'Álbum ' + nome, artists: [{ name: 'Artista Teste' }], release_date: '199' + i + '-05-01', images: [{ url: ICONE }], total_tracks: 4, external_urls: { spotify: 'https://open.spotify.com/album/alb' + i }, tracks: { total: 4, items: [1, 2, 3, 4].map((n) => faixa(i * 10 + n, 200000)) } }
}));
const SPOTIFY_JS = `window.Spotify={Player:class{constructor(o){window.__spot={nome:o.name,pausas:0,vol:null};this.h={};}
  addListener(e,f){(this.h[e]=this.h[e]||[]).push(f);return true}
  connect(){setTimeout(()=>(this.h.ready||[]).forEach((f)=>f({device_id:'dev123'})),30);return Promise.resolve(true)}
  activateElement(){return Promise.resolve()} pause(){window.__spot.pausas++;return Promise.resolve()}
  setVolume(v){window.__spot.vol=v;return Promise.resolve()} disconnect(){}}};
if(window.onSpotifyWebPlaybackSDKReady)window.onSpotifyWebPlaybackSDKReady();`;

// Liga as rotas falsas no contexto. `reg` guarda o que o site pediu ao "Spotify".
async function spotifyFalso(ctx, reg) {
  await ctx.route(/accounts\.spotify\.com|api\.spotify\.com|sdk\.scdn\.co/, async (rota) => {
    const req = rota.request(), u = new URL(req.url()), json = (o, st) => rota.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(o) });
    reg.push(req.method() + ' ' + u.hostname + u.pathname + u.search);
    if (u.hostname === 'sdk.scdn.co') return rota.fulfill({ status: 200, contentType: 'text/javascript', body: SPOTIFY_JS });
    if (u.hostname === 'accounts.spotify.com' && u.pathname === '/authorize') {
      reg.authorize = Object.fromEntries(u.searchParams);
      // endereço de retorno que não está no app: o Spotify mostra a página de erro dele e NÃO devolve a pessoa ao site
      if (reg.recusa) return rota.fulfill({ status: 400, contentType: 'text/html; charset=utf-8', body: '<!doctype html><title>Spotify</title><h1>INVALID_CLIENT</h1><p>redirect_uri: Not matching configuration</p>' });
      // a pessoa tocou em "Cancelar" no Spotify: ele devolve ao site com ?error=
      if (reg.cancela) return rota.fulfill({ status: 302, headers: { location: VOLTA + '?error=access_denied&state=' + u.searchParams.get('state') }, body: '' });
      // o Spotify devolve o usuário ao endereço do site com o código e o mesmo "state" que recebeu
      return rota.fulfill({ status: 302, headers: { location: VOLTA + '?code=CODIGO_FALSO&state=' + (reg.estadoErrado ? 'outro' : u.searchParams.get('state')) }, body: '' });
    }
    if (u.pathname === '/api/token') { reg.token = req.postData() || ''; return json({ access_token: 'TOKEN_FALSO', refresh_token: 'RENOVA_FALSO', expires_in: 3600 }); }
    reg.auth = req.headers()['authorization'];
    if (u.pathname === '/v1/me') return json({ display_name: 'Ouvinte Teste', id: 'u1' });
    if (u.pathname === '/v1/me/albums') return json({ items: ALBUNS, next: null });
    if (u.pathname === '/v1/me/playlists') return json({ items: [{ id: 'pl1', uri: 'spotify:playlist:pl1', name: 'Playlist Teste', owner: { display_name: 'Ouvinte Teste' }, images: [{ url: ICONE }], tracks: { total: 2 }, external_urls: {}, snapshot_id: 's1' }], next: null });
    if (u.pathname === '/v1/me/tracks') return json({ items: [{ added_at: '2026-04-01T00:00:00Z', track: Object.assign(faixa(99, 150000), { album: { id: 'alb0', name: 'Álbum Um', release_date: '1990-05-01', images: [{ url: ICONE }] } }) }], next: null });
    if (u.pathname === '/v1/me/player/devices') return json({ devices: [{ id: 'dev123', name: 'Lado A' }, { id: 'cel1', name: 'Celular Teste' }] });
    if (u.pathname === '/v1/playlists/pl1/items') return json({ total: 2, items: [{ item: faixa(51) }, { item: faixa(52) }] });
    if (u.pathname === '/v1/me/player/play') { reg.play = { url: u.search, corpo: JSON.parse(req.postData() || '{}') }; return rota.fulfill({ status: 204, body: '' }); }
    return rota.fulfill({ status: 204, body: '' });
  });
}

const estado = (pg) => pg.evaluate(() => {
  const e = VN.estado;
  return { agulha: e.agulha, gira: e.gira, idx: e.idx, toca: e.toca, rec: e.rec && e.rec.id, titulo: e.rec && e.rec.title, total: e.total, giro: e.giro, miniPausa: e.miniPausa,
    pos: e.rec && e.ini.length ? e.ini[e.idx] + e.ms + (e.toca ? performance.now() - e.t0 : 0) : 0, faixas: e.rec && e.rec.tracks ? e.rec.tracks.length : 0, lib: e.lib.length };
});
const mini = (pg) => pg.evaluate(() => {
  const b = document.getElementById('vnMini'), d = b && b.querySelector('.vnm-disc'), g = b && b.querySelector('.vnm-go'), r = b && b.querySelector('.vnm-rec');
  const vis = (e) => { if (!e) return false; const c = e.getBoundingClientRect(), s = getComputedStyle(e); return !e.closest('[hidden]') && s.display !== 'none' && s.visibility !== 'hidden' && c.width > 0 && c.height > 0; };
  const rc = d && d.getBoundingClientRect();
  return { existe: !!b, visivel: vis(d), pausado: !!b && b.classList.contains('pausado'), vai: vis(g), rotulo: d ? d.getAttribute('aria-label') : '', giro: r ? r.style.transform : '',
    dentro: !!rc && rc.left >= 0 && rc.right <= innerWidth && rc.top >= 0 && rc.bottom <= innerHeight, caixa: rc ? [Math.round(rc.left), Math.round(rc.top), Math.round(rc.width), Math.round(rc.height)] : null };
});
// "em quantos graus por segundo gira" (varia por segundo, então mede dois instantes)
async function velocidade(pg, sel) {
  const a = await pg.evaluate((s) => ({ t: performance.now(), m: getComputedStyle(document.querySelector(s)).transform }), sel);
  await pg.waitForTimeout(1000);
  const b = await pg.evaluate((s) => ({ t: performance.now(), m: getComputedStyle(document.querySelector(s)).transform }), sel);
  const ang = (m) => { const n = (/matrix\(([^)]+)\)/.exec(m) || [])[1]; if (!n) return 0; const [x, y] = n.split(',').map(Number); return Math.atan2(y, x) * 180 / Math.PI; };
  let d = ang(b.m) - ang(a.m); if (d < 0) d += 360;
  return d / ((b.t - a.t) / 1000);
}
const naAba = (pg) => pg.evaluate(() => UI.tab === 'vinil' && !!document.querySelector('#main .vn'));
const tocando = (pg) => pg.waitForFunction(() => VN.estado.agulha === 'disco' && VN.estado.gira, null, { timeout: 9000 });
const pronto = (pg) => pg.waitForFunction(() => VN.estado.rec && VN.estado.total > 0 && document.getElementById('vn-tit') && document.getElementById('vn-tit').textContent, null, { timeout: 9000 });
const irPara = (pg, aba) => pg.evaluate((a) => { ACT['tab-go']({ dataset: { v: a } }); }, aba);

(async () => {
  const nav = await abrirNavegador();
  try {

  // =========================================================== computador, estante de amostra
  {
    const { ctx, pg, erros } = await novaPagina(nav);
    await abrir(pg, SITE);

    // ---- onde fica a aba
    const lugar = await pg.evaluate(() => ({ tabs: TABS.map((t) => t[0]), grupo: SB_GROUPS[0], item: TABS.find((t) => t[0] === 'vinil'), rot: [...document.querySelectorAll('.sbi')].map((b) => b.textContent.trim()) }));
    R.ok('a aba Vinil está no grupo Execução, depois de Tarefas', JSON.stringify(lugar.grupo) === JSON.stringify(['Execução', ['painel', 'semana', 'tarefas', 'vinil']]), JSON.stringify(lugar.grupo));
    R.ok('Vinil tem rótulo e ícone próprios', lugar.item && lugar.item[1] === 'Vinil' && lugar.item[2] === 'disc' && (await pg.evaluate(() => ic('disc').indexOf('<circle') > 0)));
    R.ok('na barra lateral, Vinil é um dos 7 módulos fixos (o último, depois de Questões)', lugar.rot.indexOf('Vinil') === lugar.rot.indexOf('Questões') + 1 && lugar.rot.indexOf('Questões') >= 0, lugar.rot.join('|'));
    const antes = await mini(pg);
    R.ok('o disco do cabeçalho existe e está escondido enquanto nada toca', antes.existe && !antes.visivel);

    await pg.click('.sbi:has-text("Vinil")');
    await pronto(pg);
    R.ok('clicar em Vinil abre a aba (a barra lateral marca como atual)', (await naAba(pg)) && (await pg.evaluate(() => { const b = [...document.querySelectorAll('.sbi')].find((x) => x.textContent.trim() === 'Vinil'); return b.classList.contains('on'); })));
    R.ok('o título "Vinil" e o balão de ajuda usam o padrão das outras abas', await pg.evaluate(() => { const t = document.querySelector('#main .vn .ptitle'); return !!t && t.querySelector('b').textContent === 'Vinil' && !!t.querySelector('button'); }));
    const peca = await pg.evaluate(() => ({ lomb: document.querySelectorAll('.vn-trilho .lomb').length, divi: [...document.querySelectorAll('.vn-trilho .divi')].map((d) => d.textContent), abas: [...document.querySelectorAll('#vn-abas button')].map((b) => b.firstChild.textContent), nota: !document.getElementById('vn-amostra').hidden, conta: document.getElementById('vn-btnConta').textContent, lista: document.querySelectorAll('#vn-lista li').length }));
    R.ok('a estante de amostra tem discos nas três seções', peca.lomb > 5 && peca.abas.join('|') === 'Álbuns|Playlists|Músicas', JSON.stringify(peca));
    R.ok('sem Spotify conectado: aviso de amostra e botão "Conectar Spotify"', peca.nota && peca.conta === 'Conectar Spotify');
    R.ok('o disco de amostra já está no prato, com as faixas listadas', peca.lista >= 7, peca.lista);
    R.ok('sem rolagem para o lado', await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    R.ok('a estante é do site: usa os cartões e o tema, não a página original', await pg.evaluate(() => document.querySelectorAll('#main .vn .card').length === 2 && !document.querySelector('#main .vn dialog')));

    // ---- agulha
    let e = await estado(pg);
    R.ok('começa com a agulha no descanso', e.agulha === 'repouso' && !e.gira && e.faixas >= 7, JSON.stringify(e));
    await pg.click('#vn-agulha');
    await tocando(pg);
    e = await estado(pg);
    R.ok('"Colocar a agulha" põe o disco para girar e a música para tocar', e.agulha === 'disco' && e.gira && e.toca, JSON.stringify(e));
    R.ok('o botão passa a dizer "Tirar a agulha"', (await pg.textContent('#vn-agulha')) === 'Tirar a agulha');
    await pg.waitForTimeout(1700);
    const t1 = (await estado(pg)).pos;
    R.ok('o tempo anda (relógio do disco)', t1 > 1000, t1);
    R.ok('o relógio da tela acompanha', /0:0[1-9]|0:[1-5]\d/.test(await pg.textContent('#vn-tempo')), await pg.textContent('#vn-tempo'));
    R.ok('o disco do prato gira de verdade', Math.abs((await velocidade(pg, '#vn-cDisco')) - 72) < 20);

    // ---- velocidade do giro
    const v100 = await velocidade(pg, '#vn-cDisco');
    await pg.fill('#vn-giro', '50');
    await pg.dispatchEvent('#vn-giro', 'input');
    await pg.waitForTimeout(2500);
    const v50 = await velocidade(pg, '#vn-cDisco');
    e = await estado(pg);
    R.ok('o controle "Giro" diminui a rotação do vinil (50% gira a metade)', v100 > 40 && Math.abs(v50 / v100 - 0.5) < 0.15, v100.toFixed(1) + ' → ' + v50.toFixed(1) + ' graus/s');
    R.ok('o giro aparece escrito e fica guardado', e.giro === 50 && (await pg.textContent('#vn-giroN')) === 'Giro 50%' && (await pg.evaluate(() => localStorage.getItem('vinil.giro'))) === '50');
    R.ok('a música não muda com o giro (continua tocando)', e.agulha === 'disco' && e.toca);
    await pg.fill('#vn-giro', '100');
    await pg.dispatchEvent('#vn-giro', 'input');

    // ---- posição da agulha no disco: clicar no sulco leva a agulha até lá
    const geo = await pg.evaluate(() => { const d = document.getElementById('vn-deck').getBoundingClientRect(); return { x: d.left, y: d.top, w: d.width, h: d.height }; });
    const sv = (sx, sy) => [geo.x + sx / 640 * geo.w, geo.y + sy / 500 * geo.h];
    const [cx, cy] = sv(250 + 134, 246); // 134 de 250: mais ou menos o meio do disco (de 188 a 80)
    await pg.mouse.click(cx, cy);
    await pg.waitForFunction(() => VN.estado.idx >= 2, null, { timeout: 6000 }).catch(() => {});
    await pg.waitForTimeout(1500);
    e = await estado(pg);
    R.ok('clicar no meio do disco leva a agulha até lá (faixa e tempo do meio)', e.idx >= 2 && Math.abs(e.pos / e.total - 0.5) < 0.12 && e.agulha === 'disco', JSON.stringify({ idx: e.idx, p: (e.pos / e.total).toFixed(2) }));

    // ---- arrastar o braço (a agulha vai para onde for solta)
    const L = 325, P = { x: 530, y: 112 }, C = { x: 250, y: 246 }, D = Math.hypot(P.x - C.x, P.y - C.y), BASE = Math.atan2(C.y - P.y, C.x - P.x);
    const angDe = (r) => BASE - Math.acos((L * L + D * D - r * r) / (2 * L * D));
    const atual = await pg.evaluate(() => document.getElementById('vn-braco').getAttribute('transform'));
    const aAtual = parseFloat(/rotate\(([-\d.]+)\)/.exec(atual)[1]) * Math.PI / 180;
    const sobreBraco = (a) => sv(P.x + Math.cos(a) * 200, P.y + Math.sin(a) * 200);
    const [dx0, dy0] = sobreBraco(aAtual), [dx1, dy1] = sobreBraco(angDe(98)); // 98: perto do fim do disco
    await pg.mouse.move(dx0, dy0);
    await pg.mouse.down();
    await pg.mouse.move((dx0 + dx1) / 2, (dy0 + dy1) / 2, { steps: 6 });
    await pg.mouse.move(dx1, dy1, { steps: 6 });
    const noAr = await estado(pg);
    R.ok('ao pegar o braço, a música para (agulha na mão)', noAr.agulha === 'mao' && !noAr.toca, JSON.stringify(noAr));
    await pg.mouse.up();
    await pg.waitForFunction(() => VN.estado.agulha === 'disco', null, { timeout: 6000 }).catch(() => {});
    e = await estado(pg);
    R.ok('soltar o braço perto do fim do disco continua dali (faixa e tempo do fim)', e.agulha === 'disco' && e.idx >= e.faixas - 4 && Math.abs(e.pos / e.total - 0.83) < 0.06, JSON.stringify({ idx: e.idx, f: e.faixas, p: (e.pos / e.total).toFixed(2) }));
    // volta ao começo para o resto do teste
    await pg.click('#vn-ant'); await pg.waitForTimeout(300);

    // ---- sair da aba: a música continua e o disco aparece no cabeçalho
    await pg.evaluate(() => { document.querySelector('#main .vn').__marca = 'mesmo-elemento'; });
    const posAntes = (await estado(pg)).pos;
    await irPara(pg, 'painel');
    await pg.waitForTimeout(1200);
    let m = await mini(pg);
    R.ok('em outra aba o disco aparece no cabeçalho', m.visivel && !m.pausado && m.dentro, JSON.stringify(m));
    R.ok('o disco do cabeçalho não mostra o botão de voltar enquanto toca', !m.vai);
    R.ok('o disco do cabeçalho diz que toca nele para pausar', /^Pausar/.test(m.rotulo) && /Telhado de Zinco/.test(m.rotulo), m.rotulo);
    const g1 = m.giro; await pg.waitForTimeout(400);
    R.ok('o disco do cabeçalho gira', (await mini(pg)).giro !== g1 && g1 !== '', g1);
    e = await estado(pg);
    R.ok('a música continua tocando fora da aba (a posição anda)', e.agulha === 'disco' && e.toca && e.pos > posAntes + 800, e.pos + ' > ' + posAntes);
    R.ok('o painel da outra aba aparece normalmente', await pg.evaluate(() => UI.tab === 'painel' && !document.querySelector('#main .vn')));
    const rodou = await velocidade(pg, '#vnMini .vnm-rec');
    R.ok('o disco do cabeçalho gira na mesma velocidade do disco da aba', Math.abs(rodou - 72) < 25, rodou.toFixed(1));

    // ---- tocar no disco do cabeçalho pausa e mostra o botão que leva à aba
    await pg.click('#vnMini .vnm-disc');
    await pg.waitForFunction(() => VN.estado.agulha === 'repouso', null, { timeout: 5000 });
    m = await mini(pg);
    const parou = await estado(pg);
    R.ok('tocar no disco pausa a música', !parou.gira && !parou.toca && parou.agulha === 'repouso', JSON.stringify(parou));
    R.ok('o disco continua no cabeçalho, parado e sem giro', m.visivel && m.pausado);
    R.ok('aparece o botão "Vinil" para voltar à aba', m.vai && /Continuar/.test(m.rotulo), JSON.stringify({ vai: m.vai, r: m.rotulo }));
    const posPausa = parou.pos;
    await pg.waitForTimeout(900);
    R.ok('pausado, a posição não anda mais', Math.abs((await estado(pg)).pos - posPausa) < 50);
    R.ok('o disco parou de girar', (await velocidade(pg, '#vnMini .vnm-rec')) < 3);

    // ---- tocar de novo no disco: continua do mesmo ponto
    await pg.click('#vnMini .vnm-disc');
    await tocando(pg);
    e = await estado(pg);
    R.ok('tocar no disco de novo retoma do ponto onde parou', e.agulha === 'disco' && e.toca && e.pos >= posPausa - 100 && e.pos < posPausa + 4000, e.pos + ' vs ' + posPausa);
    R.ok('ao retomar, some o botão de voltar', !(await mini(pg)).vai);
    await pg.click('#vnMini .vnm-disc');
    await pg.waitForFunction(() => VN.estado.agulha === 'repouso', null, { timeout: 5000 });

    // ---- o botão leva de volta, e o disco do cabeçalho some
    await pg.click('#vnMini .vnm-go');
    await pg.waitForTimeout(500);
    m = await mini(pg);
    R.ok('o botão "Vinil" do cabeçalho leva para a aba', await naAba(pg));
    R.ok('dentro da aba o disco do cabeçalho some (o disco grande já está à vista)', !m.visivel && !m.vai);
    R.ok('o toca-discos é o mesmo de antes (não foi refeito): mesmo elemento, mesmo disco, mesma posição', await pg.evaluate(() => document.querySelector('#main .vn').__marca === 'mesmo-elemento') && (await estado(pg)).titulo === 'Telhado de Zinco' && Math.abs((await estado(pg)).pos - posPausa) < 4000);
    R.ok('a estante volta para onde estava', await pg.evaluate(() => document.querySelectorAll('.vn-trilho .lomb').length > 5 && VN.estado.rolo >= 0));
    R.ok('a lista de faixas marca a faixa atual', await pg.evaluate(() => !!document.querySelector('#vn-lista [aria-current]')));

    // ---- tocando e voltando sem pausar
    await pg.click('#vn-agulha');
    await tocando(pg);
    await irPara(pg, 'semana');
    await pg.waitForTimeout(600);
    R.ok('em Semana o disco do cabeçalho aparece de novo', (await mini(pg)).visivel);
    await irPara(pg, 'vinil');
    await pg.waitForTimeout(500);
    e = await estado(pg);
    R.ok('voltando sem pausar, continua tocando e o disco do cabeçalho some', e.agulha === 'disco' && e.toca && !(await mini(pg)).visivel);
    // tirar a agulha de dentro da aba é uma escolha: ao sair, o disco do cabeçalho não aparece
    await pg.click('#vn-agulha');
    await pg.waitForFunction(() => VN.estado.agulha === 'repouso', null, { timeout: 5000 });
    await irPara(pg, 'painel');
    await pg.waitForTimeout(400);
    R.ok('se a agulha foi tirada de propósito dentro da aba, o cabeçalho não mostra disco', !(await mini(pg)).visivel);
    await irPara(pg, 'vinil');
    await pg.waitForTimeout(400);

    // ---- espaço liga e desliga a agulha só dentro da aba
    await pg.evaluate(() => document.activeElement && document.activeElement.blur());
    await pg.keyboard.press('Space');
    await tocando(pg);
    R.ok('a barra de espaço põe a agulha dentro da aba', (await estado(pg)).agulha === 'disco');
    await pg.keyboard.press('Space');
    await pg.waitForFunction(() => VN.estado.agulha === 'repouso', null, { timeout: 5000 });
    R.ok('e tira de novo', (await estado(pg)).agulha === 'repouso');
    await irPara(pg, 'painel');
    await pg.keyboard.press('Space');
    await pg.waitForTimeout(400);
    R.ok('fora da aba a barra de espaço não mexe no disco', (await estado(pg)).agulha === 'repouso');
    await irPara(pg, 'vinil');
    await pg.waitForTimeout(300);

    // ---- tirar o disco da estante (voa até o prato)
    const antesId = (await estado(pg)).rec;
    const alvo = await pg.evaluate((atual) => { const n = [...document.querySelectorAll('.vn-trilho .lomb:not(.fora)')].find((x) => x.getAttribute('aria-label') && !/Telhado/.test(x.getAttribute('aria-label')) && x.getBoundingClientRect().left > 0); n.setAttribute('data-alvo', '1'); return n.getAttribute('aria-label'); }, antesId);
    await pg.click('.vn-trilho .lomb[data-alvo="1"]');
    let viuVoo = false;
    for (let i = 0; i < 20 && !viuVoo; i++) { viuVoo = await pg.evaluate(() => !!document.getElementById('vn-voo')); if (!viuVoo) await pg.waitForTimeout(60); }
    R.ok('ao escolher um disco, ele voa da estante até o prato', viuVoo);
    await pg.waitForFunction((id) => VN.estado.rec && VN.estado.rec.id !== id && VN.estado.agulha !== 'repouso', antesId, { timeout: 9000 }).catch(() => {});
    await tocando(pg).catch(() => {});
    e = await estado(pg);
    R.ok('o disco novo vai para o prato, com título e faixas, e a agulha pousa sozinha', e.rec !== antesId && e.agulha === 'disco' && alvo.indexOf(e.titulo) === 0, JSON.stringify(e) + ' / ' + alvo);
    R.ok('o voo sai da tela quando termina', await pg.evaluate(() => !document.getElementById('vn-voo')));
    R.ok('a lombada do disco no prato some da estante (está no prato)', await pg.evaluate(() => document.querySelectorAll('.vn-trilho .lomb.fora').length >= 1));
    R.ok('o título da aba acompanha o disco', (await pg.textContent('#vn-tit')) === e.titulo);
    await pg.click('#vn-agulha');
    await pg.waitForFunction(() => VN.estado.agulha === 'repouso', null, { timeout: 5000 });

    // ---- guarda de segurança do service worker: o código do login nunca vai para o cache
    const sw = require('fs').readFileSync(require('path').join(require('../lib').RAIZ, 'sw.js'), 'utf8');
    const ia = sw.indexOf("searchParams.has('code')"), ib = sw.indexOf('networkFirst(req)', sw.indexOf("addEventListener('fetch'"));
    R.ok('sw.js: a volta do login do Spotify (?code=&state=) passa direto, sem cache', ia > 0 && ib > ia && /respondWith\(fetch\(req\)/.test(sw.slice(ia, ib)));
    R.ok('sem erros de página', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // =========================================================== conectar o Spotify (login, biblioteca e tocar)
  {
    const reg = [];
    const { ctx, pg, erros } = await novaPagina(nav);
    await spotifyFalso(ctx, reg);
    await abrir(pg, SITE);
    await irPara(pg, 'vinil');
    await pronto(pg);
    await pg.click('#vn-btnConta');
    await pg.waitForSelector('#sheet .vn-dlg', { timeout: 4000 });
    const dlg = await pg.evaluate(() => ({ h: document.querySelector('#sheet h2').textContent, uri: document.querySelector('#sheet code').textContent, campo: !!document.querySelector('#sheet input[aria-label="Client ID"]'), modal: !document.getElementById('modal').hidden, dentro: !!document.querySelector('#sheet .vn-dlg a[href^="https://developer.spotify.com"]') }));
    R.ok('"Conectar Spotify" abre uma janela do site com o passo a passo', dlg.modal && /Conectar/.test(dlg.h) && dlg.campo && dlg.dentro, JSON.stringify(dlg));
    R.ok('a janela mostra o endereço de retorno que vai no painel do Spotify', dlg.uri === VOLTA, dlg.uri + ' vs ' + VOLTA);
    // Client ID inválido: avisa e não sai da página
    await pg.fill('#sheet input[aria-label="Client ID"]', 'copiei-errado');
    await pg.click('#sheet button[type="submit"]');
    await pg.waitForTimeout(300);
    R.ok('Client ID fora do formato é recusado com aviso, sem sair da página', (await pg.evaluate(() => { const er = document.querySelector('#sheet .vn-err'); return !er.hidden && /32/.test(er.textContent); })) && reg.authorize === undefined);

    // login de mentira: o Spotify "responde" mandando de volta para o site com o código
    await pg.fill('#sheet input[aria-label="Client ID"]', CLIENT_ID);
    await Promise.all([pg.waitForNavigation({ waitUntil: 'load', timeout: 15000 }), pg.click('#sheet button[type="submit"]')]);
    await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
    await pg.waitForFunction(() => UI.tab === 'vinil' && document.getElementById('vn-btnConta') && document.getElementById('vn-btnConta').textContent === 'Conta', null, { timeout: 15000 });
    const a = reg.authorize || {};
    R.ok('o pedido de login usa PKCE, o Client ID digitado e o endereço certo', a.client_id === CLIENT_ID && a.response_type === 'code' && a.code_challenge_method === 'S256' && a.redirect_uri === VOLTA && /^[\w-]{43}$/.test(a.code_challenge || ''), JSON.stringify(a));
    R.ok('pede só o que o player precisa (biblioteca, playlists, tocar, estado do player)', ['user-library-read', 'playlist-read-private', 'streaming', 'user-modify-playback-state', 'user-read-playback-state'].every((s) => (a.scope || '').split(' ').includes(s)), a.scope);
    const tk = new URLSearchParams(reg.token || '');
    R.ok('a troca do código usa o "verifier" do mesmo pedido, sem segredo do app', tk.get('grant_type') === 'authorization_code' && tk.get('code') === 'CODIGO_FALSO' && tk.get('client_id') === CLIENT_ID && tk.get('code_verifier') && tk.get('code_verifier').length >= 43 && !tk.has('client_secret'), reg.token);
    const url = await pg.evaluate(() => location.search);
    R.ok('o código some do endereço depois da troca (não fica no histórico)', !/code=|state=/.test(url), url);
    R.ok('a volta do login leva direto para a aba Vinil', await naAba(pg));
    R.ok('depois de entrar, o registro de "saiu para o Spotify" some e a janela não reabre sozinha', (await pg.evaluate(() => localStorage.getItem('vinil.tentou'))) === null && !(await pg.evaluate(() => !document.getElementById('modal').hidden)));
    R.ok('o token fica guardado só neste aparelho (não vai para a nuvem do site)', await pg.evaluate(() => { const t = JSON.parse(localStorage.getItem('vinil.token') || 'null'); return !!t && t.a === 'TOKEN_FALSO' && JSON.stringify(S).indexOf('TOKEN_FALSO') < 0; }));
    R.ok('só o Client ID acompanha as preferências do site (para o celular não pedir de novo)', await pg.evaluate((id) => S.prefs.vnCid === id, CLIENT_ID));

    await pg.waitForFunction(() => VN.estado.lib.length >= 5 && !document.getElementById('vn-status').textContent.startsWith('Sincronizando'), null, { timeout: 15000 });
    const bib = await pg.evaluate(() => ({ n: VN.estado.lib.map((r) => r.kind + ':' + r.title), nota: document.getElementById('vn-amostra').hidden, status: document.getElementById('vn-status').textContent, lomb: [...document.querySelectorAll('.vn-trilho .lomb')].map((x) => x.getAttribute('aria-label')), demo: VN.estado.lib.some((r) => r.demo) }));
    R.ok('a estante passa a ser a biblioteca do Spotify (álbuns, playlists e músicas salvos)', bib.n.filter((x) => x.startsWith('album:')).length === 3 && bib.n.includes('playlist:Playlist Teste') && bib.n.some((x) => x.startsWith('musica:')) && !bib.demo, JSON.stringify(bib.n));
    R.ok('os discos de amostra e o aviso somem', bib.nota && !bib.demo && bib.lomb.every((x) => /Álbum|Playlist|Faixa/.test(x)), JSON.stringify(bib.lomb));
    R.ok('o status diz de quem é a estante', /Estante de Ouvinte Teste/.test(bib.status), bib.status);
    R.ok('as consultas ao Spotify usam o token da conta', reg.auth === 'Bearer TOKEN_FALSO', reg.auth);
    R.ok('o player do Spotify é ligado com o nome "Lado A" (nada pessoal vai no nome do aparelho)', await pg.waitForFunction(() => window.__spot && window.__spot.nome === 'Lado A', null, { timeout: 8000 }).then(() => true, () => false));
    await pronto(pg);

    // tocar um álbum: o pedido de play leva o álbum e a faixa certos, no aparelho "Lado A" (este navegador)
    const primeiro = await pg.evaluate(() => VN.estado.rec.id);
    await pg.click('#vn-agulha');
    await tocando(pg);
    await pg.waitForTimeout(600);
    R.ok('a agulha pede ao Spotify o álbum inteiro, da primeira faixa, neste navegador', !!reg.play && reg.play.url.indexOf('device_id=dev123') > 0 && /^spotify:album:alb\d$/.test(reg.play.corpo.context_uri || '') && reg.play.corpo.offset && reg.play.corpo.offset.position === 0, JSON.stringify(reg.play));
    // pular de faixa pede a faixa seguinte (posição dentro do álbum)
    await pg.click('#vn-prox');
    await pg.waitForFunction(() => VN.estado.idx === 1, null, { timeout: 6000 });
    await pg.waitForTimeout(1800);
    R.ok('"próxima faixa" pede a faixa 2 do mesmo álbum', !!reg.play && reg.play.corpo.offset && reg.play.corpo.offset.position === 1, JSON.stringify(reg.play));

    // sair da aba: o disco do cabeçalho; pausar manda pausar o player
    await irPara(pg, 'painel');
    await pg.waitForTimeout(700);
    R.ok('com o Spotify também: o disco aparece no cabeçalho', (await mini(pg)).visivel);
    const pausas0 = await pg.evaluate(() => window.__spot.pausas);
    await pg.click('#vnMini .vnm-disc');
    await pg.waitForFunction(() => VN.estado.agulha === 'repouso', null, { timeout: 5000 });
    R.ok('pausar pelo cabeçalho pausa o player do Spotify', (await pg.evaluate(() => window.__spot.pausas)) > pausas0);
    await pg.click('#vnMini .vnm-go');
    await pg.waitForTimeout(400);
    R.ok('o botão leva de volta à aba, com o mesmo disco', (await naAba(pg)) && (await estado(pg)).rec === primeiro);

    // conta aberta: escolher onde tocar e sair
    await pg.click('#vn-btnConta');
    await pg.waitForSelector('#sheet .vn-dlg select', { timeout: 4000 });
    await pg.waitForFunction(() => document.querySelectorAll('#sheet select option').length >= 2, null, { timeout: 4000 });
    const op = await pg.evaluate(() => [...document.querySelectorAll('#sheet select option')].map((o) => o.textContent));
    R.ok('com a conta ligada, a janela deixa escolher o aparelho (este navegador ou outro) e sincronizar', op[0] === 'Este navegador' && op.includes('Celular Teste') && !op.includes('Lado A') && (await pg.locator('#sheet button:has-text("Sincronizar agora")').count()) === 1 && (await pg.locator('#sheet button:has-text("Sair da conta")').count()) === 1, op.join('|'));
    await pg.click('#sheet [data-a="modal-close"]');
    R.ok('sem erros de página', erros.length === 0, erros.join(' | '));

    // state diferente do enviado = ignorado (proteção contra login forjado)
    await pg.evaluate(() => { for (const k of ['token', 'eu', 'sinc']) localStorage.removeItem('vinil.' + k); localStorage.setItem('vinil.pkce', JSON.stringify({ v: 'x'.repeat(60), st: 'esperado' })); });
    reg.token = undefined;
    await pg.goto(VOLTA + '?code=FORJADO&state=outro', { waitUntil: 'load' });
    await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
    await pg.waitForTimeout(800);
    R.ok('uma volta de login com "state" diferente é ignorada: nada de token, e o código sai do endereço', reg.token === undefined && (await pg.evaluate(() => localStorage.getItem('vinil.token'))) === null && !/code=/.test(await pg.evaluate(() => location.search)));
    await ctx.close();
  }

  // =========================================================== o Spotify recusa o endereço de retorno ("redirect_uri: Not matching configuration")
  {
    const reg = [];
    const { ctx, pg, erros } = await novaPagina(nav);
    await spotifyFalso(ctx, reg);
    await abrir(pg, SITE);
    await irPara(pg, 'vinil');
    await pronto(pg);
    await pg.click('#vn-btnConta');
    await pg.waitForSelector('#sheet .vn-dlg', { timeout: 4000 });
    const aj = await pg.evaluate(() => {
      const d = document.querySelector('#sheet details.vn-ajuda');
      return d && { aberto: d.open, resumo: d.querySelector('summary').textContent, uri: d.querySelector('code').textContent, texto: d.textContent, passos: document.querySelector('#sheet ol').textContent, volta: !!document.querySelector('#sheet .vn-volta') };
    });
    R.ok('a janela de conexão traz o quadro de ajuda para o erro "redirect_uri: Not matching configuration", fechado na primeira vez', !!aj && !aj.aberto && /redirect_uri: Not matching configuration/.test(aj.resumo) && !aj.volta, JSON.stringify(aj));
    R.ok('o quadro repete o endereço exato que o site manda ao Spotify e manda clicar em Add e em Save', !!aj && aj.uri === VOLTA && /Add/.test(aj.texto) && /Save/.test(aj.texto), JSON.stringify(aj));
    R.ok('os passos pedem "Add" no endereço e "Save" no app', !!aj && /Add/.test(aj.passos) && /Save/.test(aj.passos), aj && aj.passos);

    // o Spotify recusa: a pessoa fica na página de erro dele (sem código, sem token)
    reg.recusa = true;
    await pg.fill('#sheet input[aria-label="Client ID"]', CLIENT_ID);
    await Promise.all([pg.waitForNavigation({ waitUntil: 'load', timeout: 15000 }), pg.click('#sheet button[type="submit"]')]);
    R.ok('com o endereço recusado, a pessoa fica na página de erro do Spotify e nada é guardado como conectado', new URL(pg.url()).hostname === 'accounts.spotify.com' && reg.token === undefined, pg.url());
    R.ok('o pedido levou o mesmo endereço que a janela mostrou', !!reg.authorize && reg.authorize.redirect_uri === VOLTA, JSON.stringify(reg.authorize));

    // volta ao site (botão Voltar, ou abrindo de novo): a janela abre sozinha, uma vez, com o aviso
    await pg.goto(VOLTA + '?tab=vinil', { waitUntil: 'load' });
    await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
    await pg.waitForSelector('#sheet .vn-dlg .vn-volta', { timeout: 9000 });
    const v = await pg.evaluate(() => ({ aviso: document.querySelector('#sheet .vn-volta').textContent, aberto: document.querySelector('#sheet details.vn-ajuda').open, cid: document.querySelector('#sheet input[aria-label="Client ID"]').value, aba: UI.tab, tentou: localStorage.getItem('vinil.tentou') }));
    R.ok('ao voltar do Spotify sem entrar, a janela abre sozinha com o aviso e o quadro de ajuda aberto', /redirect_uri: Not matching configuration/.test(v.aviso) && v.aberto && v.aba === 'vinil', JSON.stringify(v));
    R.ok('o Client ID digitado já vem preenchido (só falta acertar o painel e entrar de novo)', v.cid === CLIENT_ID, v.cid);
    R.ok('o registro de "saiu para o Spotify" é usado uma vez só', v.tentou === null, String(v.tentou));
    await pg.click('#sheet [data-a="modal-close"]');
    await pg.reload({ waitUntil: 'load' });
    await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
    await pg.waitForFunction(() => UI.tab === 'vinil' && VN.estado.rec, null, { timeout: 15000 });
    await pg.waitForTimeout(2500);
    R.ok('na visita seguinte a janela não abre de novo sozinha', await pg.evaluate(() => document.getElementById('modal').hidden));

    // botão "Voltar" do navegador: a página volta do cache, sem recarregar (evento pageshow com persisted)
    await pg.evaluate(() => { localStorage.setItem('vinil.tentou', String(Date.now())); window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false })); });
    await pg.waitForTimeout(500);
    R.ok('uma exibição normal da página (sem volta do cache) não abre a janela sozinha', await pg.evaluate(() => document.getElementById('modal').hidden));
    await pg.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    await pg.waitForSelector('#sheet .vn-dlg .vn-volta', { timeout: 4000 });
    R.ok('voltando pelo botão "Voltar" do navegador (página restaurada do cache) a janela de ajuda abre sozinha, aberta no quadro', await pg.evaluate(() => document.querySelector('#sheet details.vn-ajuda').open && localStorage.getItem('vinil.tentou') === null));
    await pg.click('#sheet [data-a="modal-close"]');

    // "Cancelar" no Spotify: avisa que foi cancelado e não abre a janela de ajuda
    reg.recusa = false;
    reg.cancela = true;
    await pg.click('#vn-btnConta');
    await pg.waitForSelector('#sheet .vn-dlg', { timeout: 4000 });
    await pg.fill('#sheet input[aria-label="Client ID"]', CLIENT_ID);
    await Promise.all([pg.waitForNavigation({ waitUntil: 'load', timeout: 15000 }), pg.click('#sheet button[type="submit"]')]);
    await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
    await pg.waitForFunction(() => /cancelado/.test(document.getElementById('toast').textContent), null, { timeout: 9000 });
    await pg.waitForTimeout(2500);
    R.ok('cancelar no Spotify avisa "cancelado", limpa o endereço e não abre a janela de ajuda', await pg.evaluate(() => document.getElementById('modal').hidden && !/error=/.test(location.search) && localStorage.getItem('vinil.tentou') === null && localStorage.getItem('vinil.token') === null));
    R.ok('sem erros de página', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // =========================================================== celular
  {
    const { ctx, pg, erros } = await novaPagina(nav, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await abrir(pg, SITE);
    await irPara(pg, 'vinil');
    await pronto(pg);
    const sem = await pg.evaluate(() => ({ esp: document.documentElement.scrollWidth - innerWidth, deck: document.getElementById('vn-deck').getBoundingClientRect().width, vn: document.querySelector('#main .vn').getBoundingClientRect().width, rolo: document.getElementById('vn-rolo').scrollWidth > document.getElementById('vn-rolo').clientWidth }));
    R.ok('no celular não rola para o lado e o toca-discos ocupa a largura', sem.esp <= 1 && sem.deck > 300 && sem.deck <= sem.vn + 1, JSON.stringify(sem));
    R.ok('a estante rola por dentro (as lombadas passam da largura)', sem.rolo);
    await pg.tap('#vn-agulha');
    await tocando(pg);
    await irPara(pg, 'painel');
    await pg.waitForTimeout(900);
    const m = await mini(pg);
    R.ok('no celular o disco do cabeçalho cabe na tela e não cobre os outros botões', m.visivel && m.dentro && await pg.evaluate(() => { const r = document.querySelector('#vnMini .vnm-disc').getBoundingClientRect(); return [...document.querySelectorAll('.actions > *:not(#vnMini)')].filter((x) => x.offsetParent !== null).every((x) => { const c = x.getBoundingClientRect(); return c.right <= r.left + 1 || c.left >= r.right - 1 || c.bottom <= r.top + 1 || c.top >= r.bottom - 1; }); }), JSON.stringify(m));
    R.ok('no celular o cabeçalho continua sem rolar para o lado', await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await pg.tap('#vnMini .vnm-disc');
    await pg.waitForFunction(() => VN.estado.agulha === 'repouso', null, { timeout: 5000 });
    const m2 = await mini(pg);
    R.ok('no celular, depois de pausar, o botão para voltar à aba aparece e cabe', m2.vai && (await pg.evaluate(() => { const g = document.querySelector('#vnMini .vnm-go').getBoundingClientRect(); return g.right <= innerWidth && g.width >= 30; })), JSON.stringify(m2));
    R.ok('sem erros de página', erros.length === 0, erros.join(' | '));
    await ctx.close();
  }

  // =========================================================== álbum ou playlist com muitas músicas
  // A lista de faixas tem altura própria: não estica o palco (no layout de três colunas, 40 faixas deixavam o palco com 1.700 px e 300 com
  // 12 mil), rola por dentro, tem a barra de rolagem visível ao lado e a faixa que toca continua à vista. Os discos vêm da estante de
  // amostra mais um disco de teste com tantas faixas quanto o caso pedir.
  {
    const abreLongo = async (pg, n, titulo) => {
      await pg.evaluate(([n, ti, capa]) => {
        const tracks = []; for (let j = 0; j < n; j++) tracks.push({ uri: 'd:z:' + j, t: 'Faixa ' + (j + 1) + ' de um disco com muitas músicas', a: 'Artista Longo', d: (120 + (j * 7) % 90) * 1000, pos: j });
        VN.estado.lib.push({ id: 'zl' + n, kind: 'playlist', title: ti, artist: 'Sua playlist', color: '#c96f3b', alt: '#f5d9c0', img: capa, n, added: 5000 + n, demo: 1, tracks });
        const b = document.getElementById('vn-busca'); b.value = ti; b.dispatchEvent(new Event('input'));
      }, [n, titulo, ICONE]);
      await pg.waitForTimeout(400);
      await pg.locator('.vn-trilho .lomb[aria-label^="' + titulo + '"]').first().click();
      await pg.waitForFunction(([id, n]) => VN.estado.rec && VN.estado.rec.id === id && document.getElementById('vn-lista').children.length === n, ['zl' + n, n], { timeout: 9000 });
      await pg.waitForTimeout(500);
    };
    const mede = (pg) => pg.evaluate(() => {
      const p = document.querySelector('.vn-palco').getBoundingClientRect(), l = document.getElementById('vn-lista'), r = l.getBoundingClientRect();
      return { palco: Math.round(p.height), lista: Math.round(r.height), dentro: r.top >= p.top - 1 && r.bottom <= p.bottom + 1, rola: l.scrollHeight - l.clientHeight, barra: l.offsetWidth - l.clientWidth, pagina: document.documentElement.scrollHeight, n: l.children.length };
    });
    const atual = (pg) => pg.evaluate(() => { const l = document.getElementById('vn-lista'), b = l.querySelector('[aria-current]'), r = b && b.getBoundingClientRect(), lr = l.getBoundingClientRect(); return { idx: VN.estado.idx, marcada: b ? [...l.children].indexOf(b.parentNode) : -1, dentro: !!r && r.top >= lr.top - 1 && r.bottom <= lr.bottom + 1 }; });
    const aoFim = async (pg) => { for (let i = 0; i < 8; i++) { const t = await pg.evaluate(() => { const l = document.getElementById('vn-lista'); const a = l.scrollTop; l.scrollTop = l.scrollHeight; return a; }); await pg.waitForTimeout(250); if ((await pg.evaluate(() => document.getElementById('vn-lista').scrollTop)) === t) break; } };
    const ultimaVista = (pg) => pg.evaluate(() => { const l = document.getElementById('vn-lista'), r = l.lastElementChild.querySelector('button').getBoundingClientRect(), lr = l.getBoundingClientRect(); return { dentro: r.top >= lr.top - 1 && r.bottom <= lr.bottom + 1, rolagem: [Math.round(l.scrollTop), l.scrollHeight, l.clientHeight] }; });
    const rgb = (c) => (/rgba?\((\d+), (\d+), (\d+)/.exec(c) || []).slice(1, 4).map(Number);
    const lum = (c) => { const [r, g, b] = rgb(c).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const contraste = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

    // ---- computador, três colunas
    {
      const { ctx, pg, erros } = await novaPagina(nav);
      await abrir(pg, SITE);
      await irPara(pg, 'vinil');
      await pronto(pg);
      await abreLongo(pg, 8, 'Zzz Curta');
      const curta = await mede(pg);
      await abreLongo(pg, 300, 'Zzz Enorme');
      const longa = await mede(pg);
      R.ok('com 300 faixas o palco tem a mesma altura que com 8 (a lista não estica o palco) e a página não cresce', Math.abs(longa.palco - curta.palco) <= 2 && Math.abs(longa.pagina - curta.pagina) <= 2 && longa.palco < 700, JSON.stringify({ curta, longa }));
      R.ok('a lista das 300 faixas rola por dentro, sem sair do palco', longa.n === 300 && longa.rola > 5000 && longa.dentro && longa.lista >= 200, JSON.stringify(longa));
      const est = await pg.evaluate(() => { const l = document.getElementById('vn-lista'), um = l.querySelector('li'); return { estimada: l.scrollHeight, real: 300 * um.getBoundingClientRect().height }; });
      R.ok('a altura que a lista calcula para as linhas ainda não desenhadas fica a menos de 2% da real (a barra de rolagem não mente)', Math.abs(est.estimada - est.real) / est.real < 0.02, JSON.stringify(est));
      R.ok('a lista curta (8 faixas) não rola e continua dentro do palco', curta.n === 8 && curta.rola <= 1 && curta.dentro, JSON.stringify(curta));
      // a última faixa se alcança rolando, e dá para tocar nela
      await aoFim(pg);
      const fim = await ultimaVista(pg);
      await pg.locator('#vn-lista li:last-child button').click();
      await pg.waitForFunction(() => VN.estado.idx === 299, null, { timeout: 5000 }).catch(() => {});
      R.ok('a última faixa (a 300ª) aparece ao rolar até o fim e dá para tocar nela', fim.dentro && (await pg.evaluate(() => VN.estado.idx)) === 299, JSON.stringify(fim));
      // a faixa atual volta à vista sozinha: a pessoa rola a lista para o alto e a música passa para a faixa anterior (a 299ª, lá embaixo)
      await pg.evaluate(() => { document.getElementById('vn-lista').scrollTop = 0; });
      await pg.waitForTimeout(300);
      await pg.click('#vn-ant');
      await pg.waitForFunction(() => VN.estado.idx === 298, null, { timeout: 5000 }).catch(() => {});
      await pg.waitForTimeout(2000);
      const vol = await atual(pg);
      R.ok('a lista leva a faixa que está tocando de volta à vista, mesmo lá no fim de 300', vol.idx === 298 && vol.marcada === 298 && vol.dentro, JSON.stringify(vol));
      R.ok('sem erros de página (lista longa, computador)', erros.length === 0, erros.join(' | '));
      await ctx.close();
    }

    // ---- linhas mais altas que a estimativa (outra fonte, letra maior): o salto até a faixa atual continua certeiro
    {
      const { ctx, pg, erros } = await novaPagina(nav);
      await abrir(pg, SITE);
      await irPara(pg, 'vinil');
      await pronto(pg);
      await pg.addStyleTag({ content: '.vn-lista button{min-height:64px}' });
      await abreLongo(pg, 300, 'Zzz Enorme');
      await aoFim(pg);
      await pg.locator('#vn-lista li:last-child button').click();
      await pg.waitForFunction(() => VN.estado.idx === 299, null, { timeout: 5000 }).catch(() => {});
      await pg.evaluate(() => { document.getElementById('vn-lista').scrollTop = 0; });
      await pg.waitForTimeout(300);
      await pg.click('#vn-ant');
      await pg.waitForFunction(() => VN.estado.idx === 298, null, { timeout: 5000 }).catch(() => {});
      await pg.waitForTimeout(2500);
      const vol2 = await atual(pg);
      R.ok('com linhas de 64 px (bem mais altas que o estimado), a faixa que toca volta à vista lá no fim de 300', vol2.idx === 298 && vol2.marcada === 298 && vol2.dentro, JSON.stringify(vol2));
      R.ok('sem erros de página (linhas altas)', erros.length === 0, erros.join(' | '));
      await ctx.close();
    }

    // ---- barra de rolagem: um navegador que desenha as barras (o de teste as esconde), nos dois temas
    {
      const navB = await require('playwright').chromium.launch(Object.assign({ ignoreDefaultArgs: ['--hide-scrollbars'] }, LAUNCH));
      try {
        for (const tema of ['claro', 'escuro']) {
          const { ctx, pg, erros } = await novaPagina(navB);
          await abrir(pg, SITE, tema === 'escuro' ? { tema: 'dark' } : {});
          await irPara(pg, 'vinil');
          await pronto(pg);
          await abreLongo(pg, 5, 'Zzz Poucas');
          const poucas = await mede(pg);
          await abreLongo(pg, 300, 'Zzz Enorme');
          const muitas = await mede(pg);
          const cores = await pg.evaluate(() => { const l = document.getElementById('vn-lista'); return { thumb: getComputedStyle(l, '::-webkit-scrollbar-thumb').backgroundColor, track: getComputedStyle(l, '::-webkit-scrollbar-track').backgroundColor }; });
          R.ok('(' + tema + ') com muitas faixas há uma barra de rolagem visível ao lado da lista (10 px); com poucas não há', muitas.barra >= 8 && poucas.barra === 0, JSON.stringify({ poucas: poucas.barra, muitas: muitas.barra }));
          R.ok('(' + tema + ') o cursor da barra se destaca do trilho (contraste de 3 para 1, o mínimo para elementos de interface)', contraste(cores.thumb, cores.track) >= 3, JSON.stringify(cores) + ' ' + contraste(cores.thumb, cores.track).toFixed(2));
          R.ok('(' + tema + ') rolar a lista mexe na barra: o cursor desce junto', await pg.evaluate(async () => { const l = document.getElementById('vn-lista'); l.scrollTop = 0; await new Promise((r) => setTimeout(r, 100)); l.scrollTop = 3000; await new Promise((r) => setTimeout(r, 200)); return l.scrollTop > 2900; }));
          R.ok('(' + tema + ') sem erros de página', erros.length === 0, erros.join(' | '));
          await ctx.close();
        }
      } finally { await navB.close(); }
      const css = require('fs').readFileSync(require('path').join(require('../lib').RAIZ, 'index.html'), 'utf8');
      R.ok('o Firefox, que não tem ::-webkit-scrollbar, usa scrollbar-width e scrollbar-color com as mesmas cores', /@supports not selector\(::-webkit-scrollbar\)\{\.vn-lista\{scrollbar-width:thin;scrollbar-color:var\(--mut2\) var\(--line2\)\}\}/.test(css));
    }

    // ---- layouts de uma e duas colunas: a lista tem teto de altura (300 px e 260 px)
    for (const [nome, vp, teto] of [['aba média', { width: 1100, height: 700 }, 300], ['celular', { width: 390, height: 844 }, 260]]) {
      const { ctx, pg, erros } = await novaPagina(nav, Object.assign({ viewport: vp }, vp.width < 600 ? { hasTouch: true, isMobile: true } : {}));
      await abrir(pg, SITE);
      await irPara(pg, 'vinil');
      await pronto(pg);
      await abreLongo(pg, 300, 'Zzz Enorme');
      const m = await mede(pg);
      R.ok('(' + nome + ') com 300 faixas a lista para em ' + teto + ' px e rola por dentro, sem esticar o palco', m.n === 300 && m.lista <= teto + 1 && m.lista >= teto - 2 && m.rola > 5000 && m.palco < 1000 && (vp.width >= 600 || (await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))), JSON.stringify(m));
      await aoFim(pg);
      const fimV = await ultimaVista(pg);
      R.ok('(' + nome + ') rolando até o fim aparece a última faixa inteira', fimV.dentro, JSON.stringify(fimV));
      R.ok('(' + nome + ') sem erros de página', erros.length === 0, erros.join(' | '));
      await ctx.close();
    }
  }

  } finally { await nav.close(); }
  R.resumo();
})().catch((err) => { console.error(err); process.exitCode = 1; });
