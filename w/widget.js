// Widgets da Rotina: cada pasta (w/painel, w/tarefas…) é um mini-app instalável na tela inicial.
// Lê o resumo que o app grava neste aparelho (localStorage "rotina_widgets") e desenha as mesmas linhas do app:
// degradê pela cor da categoria, ícones do site, etiqueta do Foco, tema claro/escuro igual ao escolhido no app.
(function () {
  'use strict';
  const F = document.body.dataset.f || 'painel';
  const KEY = 'rotina_widgets', QKEY = 'rotina_wq';
  const APP = '../../';
  // desenhos do site (traço 1.7); o resumo traz os demais (ícone da categoria, do Foco…) no campo "ic"
  const ICO = {
    home: '<path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><path d="M9 22V12h6v10"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    tasks: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/>',
    sprout: '<path d="M12 21v-9"/><path d="M12 12c0-4 3-6 7-6 0 4-3 6-7 6z"/><path d="M12 15c0-3-2.2-4.5-5.5-4.5 0 3 2.2 4.5 5.5 4.5z"/>',
    note: '<path d="M15 3H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M15 3v5h5M8 13h8M8 17h5"/>',
    wallet: '<path d="M20 12V8a2 2 0 00-2-2H5a2 2 0 010-4h12"/><path d="M4 6v12a2 2 0 002 2h14v-4"/><path d="M18 12a2 2 0 000 4h4v-4z"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pin: '<path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/>',
    user: '<path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    tag: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 01-2.8 0L2 12V2h10l8.6 8.6a2 2 0 010 2.8z"/><circle cx="7" cy="7" r="1.5"/>',
    layers: '<path d="M12 2l10 5-10 5L2 7z"/><path d="M2 17l10 5 10-5M2 12l10 5 10-5"/>',
    bag: '<path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4zM3 6h18M16 10a4 4 0 01-8 0"/>'
  };
  const FRONT_ICON = { painel: 'home', semana: 'calendar', tarefas: 'tasks', habitos: 'sprout', notas: 'note', fin: 'wallet' };
  const TITLE = { painel: 'Hoje', semana: 'Semana', tarefas: 'Tarefas', habitos: 'Hábitos', notas: 'Notas', fin: 'Finanças' };
  let IC = ICO; // mapa de ícones em uso (os do site + os que vieram no resumo)
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svg = (n, s) => {
    n = String(n || '');
    if (/^e:/.test(n)) return '<span class="emo" style="font-size:' + Math.round(s * .95) + 'px;line-height:1" aria-hidden="true">' + esc(n.slice(2)) + '</span>';
    return '<svg class="ic" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[n] || '') + '</svg>';
  };
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const addISO = (s, n) => { const p = s.split('-').map(Number), d = new Date(p[0], p[1] - 1, p[2] + n); return iso(d); };
  const WD = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const dm = (s) => { const p = s.split('-'); return p[2] + '/' + p[1]; };
  const dayLbl = (s, T) => s === T ? 'Hoje' : s === addISO(T, 1) ? 'Amanhã' : WD[new Date(s + 'T12:00').getDay()] + ', ' + dm(s);
  const nowHM = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const mins = (t) => { const p = String(t || '0:0').split(':').map(Number); return p[0] * 60 + (p[1] || 0); };
  const hm = (m) => m < 60 ? m + 'min' : Math.floor(m / 60) + 'h' + (m % 60 ? pad(m % 60) : '');

  function read() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function write(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* armazenamento bloqueado */ } }
  function queue(x) { try { const q = JSON.parse(localStorage.getItem(QKEY) || '[]'); q.push(Object.assign({ at: Date.now() }, x)); localStorage.setItem(QKEY, JSON.stringify(q)); } catch (e) { /* sem fila */ } }

  // tema: o que estiver escolhido no app (claro, escuro ou automático)
  function theme(s) {
    const t = s && s.th, r = document.documentElement;
    if (t === 'dark' || t === 'light') r.dataset.theme = t; else delete r.dataset.theme;
    const dark = t === 'dark' || (t !== 'light' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    const m = document.querySelector('meta[name="theme-color"]:not([media])') || document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', dark ? '#0F1218' : '#F8FAFC');
  }

  // cor da linha: mesma regra do app (cores claras pedem mais cor no degradê)
  function tn(c) {
    if (!/^#[0-9a-f]{6}$/i.test(c || '')) return { cls: '', st: '' };
    const n = parseInt(c.slice(1), 16), l = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
    return { cls: ' tn', st: '--tn:' + c + (l > .82 ? ';--tnl:42%' : l > .68 ? ';--tnl:30%' : '') };
  }
  const fpill = (x) => x && x.fo ? '<span class="fpill" style="--fc:' + esc(x.fc || '#5B6B85') + '" title="' + esc(x.fo) + '">' + svg(x.fi || 'tag', 12) + '<span>' + esc(x.fo) + '</span></span>' : '';
  const mi = (ico, t) => t ? '<span>' + svg(ico, 12) + esc(t) + '</span>' : '';

  function row(o) {
    const t = tn(o.c);
    return '<li class="' + (o.cls || '').trim() + t.cls + '"' + (t.st ? ' style="' + esc(t.st) + '"' : '') + '>' + (o.lead || '') +
      '<div class="bd"><span class="t">' + esc(o.t) + '</span>' + (o.m ? '<span class="m">' + o.m + '</span>' : '') + (o.pill || '') + '</div>' + (o.tail || '') + '</li>';
  }
  const ck = (on, a, id, d) => '<button class="ck' + (on ? ' on' : '') + '" data-a="' + a + '" data-id="' + esc(id) + '"' + (d ? ' data-d="' + d + '"' : '') + ' aria-label="' + (on ? 'Desmarcar' : 'Marcar como feito') + '">' + svg('check', 16) + '</button>';
  const ico = (n) => '<span class="ico">' + svg(n, 17) + '</span>';

  // evento: linha normal; com mais de 3 horas, o cartão completo (igual ao da grade do app)
  function evRow(x, T) {
    if (x.lg) return evFull(x, T);
    return row({
      cls: x.ok ? 'done' : '', c: x.c, lead: ico(x.i || 'calendar'), t: x.t,
      m: mi('clock', x.s + '–' + x.e) + mi('pin', x.p) + (x.cn && !x.p ? mi('tag', x.cn) : ''), pill: fpill(x)
    });
  }
  function evFull(x, T) {
    const t = tn(x.c), d = mins(x.e) - mins(x.s), fl = (n, h) => '<div class="fl">' + svg(n, 14) + '<span>' + h + '</span></div>';
    let b = fl('clock', esc(x.s + ' – ' + x.e) + ' · ' + hm(d) + (x.kd ? ' · ' + esc(x.kd) : '') + (x.wk ? ' · toda semana' : ''));
    if (x.cp || x.cn) b += fl('tag', esc(x.cp || x.cn));
    if (x.dc && String(x.cp || '').indexOf(x.dc) < 0) b += fl('layers', esc(x.dc));
    if (x.p) b += fl('pin', esc(x.p));
    if (x.te) b += fl('user', esc(x.te));
    (x.ob || []).forEach((o) => { b += fl('check', esc(o)); });
    if ((x.lv || []).length) b += fl('bag', '<b>Levar:</b> ' + esc(x.lv.join(', ')));
    return '<li class="full' + (x.ok ? ' done' : '') + t.cls + '"' + (t.st ? ' style="' + esc(t.st) + '"' : '') + '>' + ico(x.i || 'calendar') +
      '<div class="bd"><span class="t">' + esc(x.t) + '</span>' + b + fpill(x) + '</div></li>';
  }
  function dueChip(d, h, T) {
    if (!d) return '';
    const late = d < T, today = d === T;
    return '<span class="due' + (late ? ' late' : today ? ' today' : '') + '">' + svg('clock', 12) + esc(late ? 'Atrasada' : dayLbl(d, T)) + (h ? ' ' + esc(h) : '') + '</span>';
  }

  function body(s, T) {
    let h = '', sub = '', bar = null;
    if (F === 'painel') {
      const today = s.ev.filter((x) => x.d === T), left = today.filter((x) => !x.ok && x.e >= nowHM());
      const hb = s.habits.filter((x) => x.d === T), hbDone = hb.filter((x) => x.ok).length;
      const tk = s.tasks.filter((x) => x.d && x.d <= T);
      const total = today.length + hb.length, done = today.filter((x) => x.ok).length + hbDone;
      bar = total ? done / total : null; sub = total ? done + '/' + total : '';
      h = left.slice(0, 3).map((x) => evRow(x, T)).join('');
      if (tk.length) h += '<li class="sum">' + ico('tasks') + '<div class="bd"><span class="t">' + tk.length + (tk.length === 1 ? ' tarefa para hoje' : ' tarefas para hoje') + '</span></div></li>';
      if (hb.length) h += '<li class="sum">' + ico('sprout') + '<div class="bd"><span class="t">Hábitos: ' + hbDone + ' de ' + hb.length + '</span></div></li>';
      if (!h) h = '<div class="empty">Nada pendente hoje.</div>';
    } else if (F === 'semana') {
      [T, addISO(T, 1)].forEach((d) => {
        const l = s.ev.filter((x) => x.d === d);
        h += '<li class="day">' + dayLbl(d, T) + '</li>' + (l.length ? l.slice(0, 6).map((x) => evRow(x, T)).join('') : '<li class="sum">' + ico('calendar') + '<div class="bd"><span class="t">Sem eventos</span></div></li>');
      });
    } else if (F === 'tarefas') {
      const l = s.tasks.slice(0, 7); sub = s.tasks.length ? String(s.tasks.length) : '';
      h = l.length ? l.map((x) => row({
        cls: x.ok ? 'done' : '', c: x.c, lead: ck(x.ok, 'task', x.id), t: x.t,
        m: dueChip(x.d, x.h, T) + (x.cn ? mi(x.i || 'tag', x.cn) : ''), pill: fpill(x)
      })).join('') : '<div class="empty">Nenhuma tarefa pendente.</div>';
    } else if (F === 'habitos') {
      const l = s.habits.filter((x) => x.d === T), n = l.filter((x) => x.ok).length;
      bar = l.length ? n / l.length : null; sub = l.length ? n + '/' + l.length : '';
      h = l.length ? l.map((x) => row({ cls: 'hb' + (x.ok ? ' done' : ''), lead: ck(x.ok, 'habit', x.id, x.d), t: x.t, m: mi('clock', x.s || (x.m ? x.m + ' min' : '')), tail: ico('sprout') })).join('') : '<div class="empty">Nenhum hábito para hoje.</div>';
    } else if (F === 'notas') {
      h = s.notes.length ? s.notes.slice(0, 6).map((x) => '<a class="row" href="' + APP + '?nota=' + encodeURIComponent(x.id) + '">' + row({
        c: x.c, t: x.t, m: x.u ? mi('clock', dm(iso(new Date(x.u)))) : '', pill: fpill(x), tail: '<span class="ty" title="' + esc(x.k || '') + '">' + svg(x.i || 'note', 17) + '</span>'
      }) + '</a>').join('') : '<div class="empty">Nenhuma nota ainda.</div>';
    } else if (F === 'fin') {
      h = s.bills.length ? s.bills.slice(0, 6).map((x) => row({
        c: x.c, lead: ico('wallet'), t: x.t, m: '<span class="due' + (x.d < T ? ' late' : x.d === T ? ' today' : '') + '">' + svg('clock', 12) + esc(dayLbl(x.d, T)) + '</span>', tail: '<span class="tm"><b>' + esc(x.v) + '</b></span>'
      })).join('') : '<div class="empty">Nenhuma conta nos próximos dias.</div>';
    }
    return { h: h, sub: sub, bar: bar };
  }

  function render() {
    const s = read(), T = iso(new Date()), root = document.getElementById('w');
    theme(s);
    IC = Object.assign({}, ICO, s && s.ic && typeof s.ic === 'object' ? s.ic : {});
    let inner;
    if (!s) inner = '<div class="empty">Abra o app neste aparelho para preparar o widget.</div>';
    else {
      ['ev', 'tasks', 'habits', 'notes', 'bills'].forEach((k) => { if (!Array.isArray(s[k])) s[k] = []; });
      const b = body(s, T);
      inner = (b.bar != null ? '<div class="bar"><i style="width:' + Math.round(b.bar * 100) + '%"></i></div>' : '') + '<ul>' + b.h + '</ul>';
      root.dataset.sub = b.sub;
    }
    const age = s && s.at ? Math.round((Date.now() - s.at) / 60000) : null;
    const upd = age == null ? '' : age < 1 ? 'Atualizado agora' : age < 60 ? 'Atualizado há ' + age + ' min' : age < 1440 ? 'Atualizado há ' + Math.round(age / 60) + ' h' : 'Abra o app para atualizar';
    root.innerHTML = '<div class="wh">' + svg(FRONT_ICON[F], 22) + '<h1>' + TITLE[F] + '</h1><span class="sub">' + esc(root.dataset.sub || '') + '</span></div>' + inner +
      '<div class="ft"><small>' + upd + '</small><a href="' + APP + '?tab=' + F + '">Abrir</a></div>';
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('button.ck');
    if (!b) return;
    const s = read(); if (!s) return;
    if (b.dataset.a === 'task') {
      const t = (s.tasks || []).find((x) => x.id === b.dataset.id); if (!t || t.ok) return;
      t.ok = 1; queue({ a: 'task', id: t.id });
    } else if (b.dataset.a === 'habit') {
      const h = (s.habits || []).find((x) => x.id === b.dataset.id && x.d === b.dataset.d); if (!h) return;
      h.ok = h.ok ? 0 : 1; queue({ a: 'habit', id: h.id, d: h.d, on: !!h.ok });
    }
    write(s); render();
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') render(); });
  window.addEventListener('storage', (e) => { if (e.key === KEY) render(); });
  setInterval(render, 60000);
  render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('../../sw.js', { scope: '../../' }).catch(() => {});
})();
