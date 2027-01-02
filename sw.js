// Service worker do Site do Luís | Organização: guarda o app para abrir sem internet, mostra os avisos enviados pelo
// servidor (Web Push), trata os botões das notificações e entrega os dados dos widgets.
const PROJECT = 'site-pessoal-b4b19';
const API_KEY = 'AIzaSyBU4owCJwloUlcfTP-cOeHjEo5hyzMH2tU';
const FB_KEY = 'hRM2z3YEF6yPtTwKQyFMIAQs551d6Jwh';
const BASE = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/rotina/';

const VERSION = 'v139';
const CACHE = 'rotina-app-' + VERSION;
// Fontes (fonts/*.woff2): cache próprio que NÃO é recriado a cada versão do app, então uma atualização não baixa tudo de novo.
// Se algum arquivo de fonte for substituído, troque o número abaixo.
const FONTS = 'rotina-fonts-1';
const FONT_BASE = new URL('fonts/', self.registration.scope).href; // só a pasta fonts/ do app (w/fonts/ dos widgets continua no cache versionado)
// o que o site usa por padrão (Averia Sans na interface e Averia Libre nos títulos) fica guardado já na instalação; o resto (Poppins, Montserrat, Crimson Pro, itálicos…) entra no cache na primeira vez que é usado
const FONT_NOW = ['averia-sans-libre-400', 'averia-sans-libre-700', 'averia-libre-400', 'averia-libre-700'].map((n) => 'fonts/' + n + '.woff2');
const META = 'rotina-meta'; // dados dos widgets e avisos recebidos com o app fechado
const FRONTS = ['painel', 'semana', 'tarefas', 'habitos', 'notas', 'fin'];
// sprites dos objetos (sprites/*.webp): pequenos, ficam guardados na instalação
const SPRITE_FILES = ['mochila', 'pasta', 'carro', 'casa', 'cracha', 'cracha-hms', 'jaleco', 'ssd', 'tab', 'notebook', 'estetoscopio', 'fones', 'celular'].map((n) => 'sprites/' + n + '.webp');
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'favicon.svg', 'icons/favicon-light.svg', 'icons/favicon-dark.svg', 'icons/favicon-32.png', 'icons/favicon-32-dark.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/badge-96.png',
  'w/widget.css', 'w/widget.js', 'w/card.json', 'w/fonts/poppins-400.woff2', 'w/fonts/poppins-500.woff2', 'w/fonts/poppins-600.woff2'].concat(FRONTS.map((f) => 'w/' + f + '/')).concat(SPRITE_FILES);

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
  const f = await caches.open(FONTS);
  await Promise.all(FONT_NOW.map(async (u) => { if (!(await f.match(u))) await f.add(u).catch(() => {}); }));
  // na primeira instalação assume na hora; nas seguintes espera o usuário tocar em "Atualizar"
  if (!self.registration.active) self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if ((k.startsWith('rotina-app-') && k !== CACHE) || (k.startsWith('rotina-fonts-') && k !== FONTS)) await caches.delete(k);
  await self.clients.claim();
})()));

/* ----- cache: páginas pela rede primeiro (sempre a versão nova), arquivos estáticos do cache ----- */
async function networkFirst(req) {
  const c = await caches.open(CACHE);
  try {
    const r = await fetch(req);
    if (r && r.ok) c.put(req, r.clone());
    return r;
  } catch (err) {
    return (await c.match(req, { ignoreSearch: true })) || (await c.match('index.html')) || Response.error();
  }
}
// fontes: o que está no cache não muda (o nome do arquivo é fixo), então não baixa de novo; se faltar, busca e guarda
async function fontFirst(req) {
  const c = await caches.open(FONTS), hit = (await c.match(req)) || (await caches.match(req));
  if (hit) return hit;
  const r = await fetch(req);
  if (r && r.ok) c.put(req, r.clone());
  return r;
}
async function cacheFirst(req) {
  const c = await caches.open(CACHE), hit = await c.match(req);
  // os apps compilados (pdfcraft/, deckcraft/) têm o hash no nome do arquivo: o que está no cache não muda, então não baixa de novo
  if (hit && /\/(pdfcraft|deckcraft)\/.+-[0-9a-f]{8,}[._]/.test(req.url)) return hit;
  if (hit) { fetch(req).then((r) => { if (r && r.ok) c.put(req, r); }).catch(() => {}); return hit; }
  const r = await fetch(req);
  if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone());
  return r;
}
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  // dados dos widgets do Windows: respondidos a partir do último resumo enviado pelo app
  const wd = u.origin === location.origin && u.pathname.match(/\/w\/data\/(\w+)\.json$/);
  if (wd) { e.respondWith(widgetData(wd[1]).then((d) => new Response(JSON.stringify(d), { headers: { 'content-type': 'application/json' } }))); return; }
  if (u.origin === location.origin) {
    // volta do login do Spotify (?code=...&state=...): código de uso único, não pode ir para o cache
    if (req.mode === 'navigate' && ((u.searchParams.has('code') && u.searchParams.has('state')) || u.searchParams.has('error'))) {
      e.respondWith(fetch(req).catch(() => caches.match('index.html').then((r) => r || Response.error())));
      return;
    }
    if (req.url.startsWith(FONT_BASE) && /\.woff2$/.test(u.pathname)) { e.respondWith(fontFirst(req)); return; }
    if (req.mode === 'navigate' || /\.(html|webmanifest)$/.test(u.pathname) || u.pathname.endsWith('/')) e.respondWith(networkFirst(req));
    else e.respondWith(cacheFirst(req));
    return;
  }
  // fontes do Google: guardadas para funcionar sem internet; Firestore, Storage e Drive nunca entram no cache
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com' || (u.hostname === 'cdnjs.cloudflare.com' && (u.pathname.indexOf('/jszip/') >= 0 || u.pathname.indexOf('/pdf.js/') >= 0))) e.respondWith(cacheFirst(req));
});

/* ----- mensagens do app ----- */
self.addEventListener('message', (e) => {
  const m = e.data || {};
  if (m.type === 'skip') self.skipWaiting();
  if (m.type === 'widgets' && m.data) e.waitUntil(caches.open(META).then((c) => c.put('widgets.json', new Response(m.data, { headers: { 'content-type': 'application/json' } }))).then(updateWinWidgets));
});

/* ----- widgets do Windows 11 (Adaptive Cards) ----- */
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
async function widgetData(tag) {
  let s = {};
  try { const r = await (await caches.open(META)).match('widgets.json'); if (r) s = await r.json(); } catch (err) { /* sem resumo ainda */ }
  const T = iso(new Date()), rows = [];
  if (tag === 'tarefas') (s.tasks || []).slice(0, 5).forEach((t) => rows.push({ text: t.t, sub: t.d ? (t.d === T ? 'Hoje' : t.d.split('-').reverse().slice(0, 2).join('/')) : '' }));
  else if (tag === 'habitos') (s.habits || []).filter((h) => h.d === T).slice(0, 5).forEach((h) => rows.push({ text: (h.ok ? '✓ ' : '○ ') + h.t, sub: h.s || '' }));
  else (s.ev || []).filter((x) => x.d === T && !x.ok).slice(0, 5).forEach((x) => rows.push({ text: x.t, sub: x.s + '–' + x.e }));
  const title = { painel: 'Hoje', tarefas: 'Tarefas', habitos: 'Hábitos' }[tag] || 'Site do Luís';
  return { title: title, rows: rows.length ? rows : [{ text: 'Nada pendente', sub: '' }], url: './?tab=' + (tag === 'painel' ? 'painel' : tag) };
}
async function updateWinWidgets() {
  if (!self.widgets || !self.widgets.updateByTag) return;
  const tpl = await (await fetch('w/card.json')).text();
  for (const tag of ['painel', 'tarefas', 'habitos']) {
    try { await self.widgets.updateByTag(tag, { template: tpl, data: JSON.stringify(await widgetData(tag)) }); } catch (err) { /* widget não instalado */ }
  }
}
self.addEventListener('widgetinstall', (e) => e.waitUntil(updateWinWidgets()));
self.addEventListener('widgetresume', (e) => e.waitUntil(updateWinWidgets()));
self.addEventListener('widgetclick', (e) => { if (e.action === 'open') e.waitUntil(openOrFocus('./?tab=' + (e.widget && e.widget.definition ? e.widget.definition.tag : 'painel'))); });

/* ----- Web Push ----- */
async function sha(text) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
}
function actionsFor(k) {
  const p = String(k || '').split('|')[0];
  if (p === 'tk') return [{ action: 'done', title: 'Concluir' }, { action: 'snooze', title: 'Adiar 1h' }];
  if (p === 'hb') return [{ action: 'done', title: 'Feito' }, { action: 'snooze', title: 'Adiar 1h' }];
  if (p === 'ev' || p === 'pp') return [{ action: 'open', title: 'Abrir' }, { action: 'snooze', title: 'Adiar 10 min' }];
  return [];
}
// guarda os avisos que chegaram com o app fechado para a central de avisos mostrar depois
async function keepHistory(list) {
  try {
    const c = await caches.open(META), r = await c.match('nthist.json'), old = r ? await r.json() : [];
    await c.put('nthist.json', new Response(JSON.stringify(old.concat(list).slice(-50)), { headers: { 'content-type': 'application/json' } }));
  } catch (err) { /* sem cache */ }
}
const PUSH_PUB = 'BJtVT5ExeKLoPBxb_mq8wY6YBCpLKJeyo1BlvviTAfXzmy1X2RwK-DBTtwgGYvmTzjK14vat8R0Z5KjIqSku-oI';
function urlB64(s) { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
async function broadcast(msg) { for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage(msg); }

self.addEventListener('push', (e) => e.waitUntil((async () => {
  let shown = 0;
  const got = [];
  try {
    const sub = await self.registration.pushManager.getSubscription();
    const url = BASE + FB_KEY + '_push_' + (await sha(sub.endpoint)) + '?key=' + API_KEY;
    const d = await (await fetch(url)).json();
    const pend = JSON.parse((d.fields && d.fields.pending && d.fields.pending.stringValue) || '[]');
    for (const it of pend) {
      await self.registration.showNotification(it.t, { body: it.b, tag: it.k, icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', data: { u: it.u || './', k: it.k }, actions: actionsFor(it.k) });
      got.push({ k: it.k, t: it.t, b: it.b, u: it.u || '', at: Date.now() });
      shown++;
    }
    if (pend.length) {
      await fetch(url + '&updateMask.fieldPaths=pending', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { pending: { stringValue: '[]' } } }) });
    }
  } catch (err) { /* sem rede: cai no aviso genérico */ }
  if (!shown) {
    await self.registration.showNotification('Site do Luís', { body: 'Você tem avisos pendentes.', tag: 'geral', icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', data: { u: './' } });
  }
  if (got.length) { await keepHistory(got); await broadcast({ type: 'pushed' }); }
  try { if (self.navigator.setAppBadge && got.length) await self.navigator.setAppBadge(got.length); } catch (err) { /* sem selo */ }
})()));

// o navegador trocou o endereço de entrega do aparelho: cadastra o novo e leva os avisos agendados junto, sem abrir o app
self.addEventListener('pushsubscriptionchange', (e) => e.waitUntil((async () => {
  try {
    const old = e.oldSubscription;
    const sub = e.newSubscription || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64(PUSH_PUB) });
    const oldId = old ? await sha(old.endpoint) : '', newId = await sha(sub.endpoint);
    const J = { 'Content-Type': 'application/json' };
    let items = [];
    if (oldId) { const r = await fetch(BASE + FB_KEY + '_push_' + oldId + '?key=' + API_KEY); if (r.ok) { const d = await r.json(); try { items = JSON.parse(d.fields.json.stringValue).items || []; } catch (x) { /* sem dados */ } } }
    await fetch(BASE + FB_KEY + '_push_' + newId + '?key=' + API_KEY + '&updateMask.fieldPaths=json', { method: 'PATCH', headers: J, body: JSON.stringify({ fields: { json: { stringValue: JSON.stringify({ sub: sub.toJSON(), items: items }) } } }) });
    const ix = BASE + FB_KEY + '_pushidx?key=' + API_KEY, r2 = await fetch(ix);
    let ids = []; if (r2.ok) { const d2 = await r2.json(); try { ids = JSON.parse(d2.fields.ids.stringValue); } catch (x) { /* sem lista */ } }
    if (ids.indexOf(newId) < 0) { ids.push(newId); await fetch(ix + '&updateMask.fieldPaths=ids', { method: 'PATCH', headers: J, body: JSON.stringify({ fields: { ids: { stringValue: JSON.stringify(ids) } } }) }); }
    await broadcast({ type: 'resub' });
  } catch (err) { /* o app refaz o cadastro na próxima abertura */ }
})()));

async function openOrFocus(u, msg) {
  const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const c of list) {
    if ('focus' in c) { await c.focus(); c.postMessage(msg || { type: 'open', u: u }); return; }
  }
  return self.clients.openWindow(u);
}
self.addEventListener('notificationclick', (e) => {
  const n = e.notification, d = n.data || {}, k = d.k || n.tag, u = d.u || './';
  n.close();
  if (e.action === 'done' || e.action === 'snooze') {
    const msg = { type: 'action', a: e.action, k: k, t: n.title, b: n.body };
    const q = './?do=' + e.action + '&k=' + encodeURIComponent(k) + '&t=' + encodeURIComponent(n.title || '') + '&b=' + encodeURIComponent(n.body || '');
    e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => {
      if (l.length) { l.forEach((c) => c.postMessage(msg)); return; }
      return self.clients.openWindow(q);
    }));
    return;
  }
  e.waitUntil(openOrFocus(u));
});
