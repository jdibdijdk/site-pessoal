// Focos: "Alinhar ao MedFisher" criava uma área nova para cada foco (centenas de "Cirurgia", "Obstetrícia" e "Outros" nos botões de área)
// e, na segunda rodada, criava os focos de novo. Agora a sincronização cria uma área só por nome, e quem já estava com as áreas repetidas
// tem tudo unificado ao abrir o site: focos, síndromes, vínculos ("toda a subárea" também) e dobras passam para a primeira área, e focos
// iguais na mesma subárea viram um só, com os vínculos juntos. Os dados do site são os de exemplo; o relógio fica em 23/12/2026.
'use strict';
const fs = require('fs');
const path = require('path');
const { SITE, SAIDA, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');
const R = resultados('Focos: áreas sem repetição');

const irFocos = async (pg) => { await pg.evaluate(() => { UI.asSub = 'focos'; ACT['tab-go']({ dataset: { v: 'assuntos' } }); }); await pg.waitForTimeout(400); };
const botoes = (pg) => pg.evaluate(() => [...document.querySelectorAll('[data-k="ftArea"]')].map((b) => b.textContent.trim()));

// a taxonomia de teste do MedFisher: três áreas que o site (nos dados de exemplo) ainda não tem
const TAXONOMIA = { areas: [
  { nome: 'Cirurgia', subareas: [{ nome: 'Hérnias', focos: ['Hérnia inguinal', 'Hérnia umbilical', 'Hérnia incisional'] }, { nome: 'Trauma', focos: ['ATLS', 'Trauma torácico'] }] },
  { nome: 'Obstetrícia', subareas: [{ nome: 'Pré-natal', focos: ['Consulta pré-natal', 'Rastreio de DMG'] }] },
  { nome: 'Outros', subareas: [{ nome: 'Geral', focos: ['Ética', 'Bioestatística'] }] }] };

(async () => {
  fs.mkdirSync(path.join(SAIDA, 'pr11'), { recursive: true });
  const nav = await abrirNavegador();

  // ------------------------------------------------ a sincronização cria uma área só por nome
  {
    const { ctx, pg, erros } = await novaPagina(nav);
    await abrir(pg, SITE);
    const r = await pg.evaluate((tax) => {
      const cont = () => { const o = {}; S.areas.forEach((a) => { o[a.name] = (o[a.name] || 0) + 1; }); return o; };
      MFD.tax = tax; MFD.idx = [{}]; MFD.st = 'ok';
      const a0 = S.areas.length, f0 = S.focos.length;
      const r1 = mfFocosSync(false);
      const n1 = cont(), a1 = S.areas.length, f1 = S.focos.length;
      const r2 = mfFocosSync(false);
      const porArea = {};
      S.focos.forEach((f) => { const a = areaById(f.area); const k = a ? a.name : '?'; porArea[k] = (porArea[k] || 0) + 1; });
      return { a0, f0, r1, n1, a1, f1, r2, a2: S.areas.length, f2: S.focos.length, porArea };
    }, TAXONOMIA);
    R.ok('a primeira rodada cria os 9 focos que faltam', r.r1.created === 9 && r.f1 === r.f0 + 9, JSON.stringify([r.r1.created, r.f0, r.f1]));
    R.ok('…e só 3 áreas novas (Cirurgia, Obstetrícia, Outros), uma para cada nome', r.a1 === r.a0 + 3 && r.n1.Cirurgia === 1 && r.n1['Obstetrícia'] === 1 && r.n1.Outros === 1, JSON.stringify([r.a0, r.a1, r.n1]));
    R.ok('cada foco novo fica na área do seu nome (5 em Cirurgia, 2 em Obstetrícia e 2 em Outros)', r.porArea.Cirurgia === 5 && r.porArea['Obstetrícia'] === 2 && r.porArea.Outros === 2, JSON.stringify(r.porArea));
    R.ok('a segunda rodada não cria nada: nem área, nem foco repetido', r.r2.created === 0 && r.a2 === r.a1 && r.f2 === r.f1, JSON.stringify([r.r2.created, r.a2, r.f2]));
    R.ok('sem erro de página', erros.length === 0, JSON.stringify(erros));
    await ctx.close();
  }

  // ------------------------------------------------ quem já está com as áreas repetidas: tudo é unificado ao abrir
  {
    const { ctx, pg, erros } = await novaPagina(nav);
    await abrir(pg, SITE);
    // monta o estado como ficou no erro: uma área nova por foco (ar_d1…) e, na segunda rodada, cópias dos focos na primeira área do nome
    const montado = await pg.evaluate(() => {
      const nomes = [['Cirurgia', 6], ['Obstetrícia', 3], ['Outros', 2]], foc = { Cirurgia: [['Hérnias', 'Hérnia inguinal'], ['Hérnias', 'Hérnia umbilical'], ['Trauma', 'ATLS'], ['Trauma', 'Trauma torácico'], ['Vias biliares', 'Colecistite'], ['Vias biliares', 'Colangite']], 'Obstetrícia': [['Pré-natal', 'Consulta pré-natal'], ['Pré-natal', 'Rastreio de DMG'], ['Parto', 'Trabalho de parto']], Outros: [['Geral', 'Ética'], ['Geral', 'Bioestatística']] };
      const primeira = {}, orig = {}, copia = {}; let n = 0;
      nomes.forEach(([nome, q]) => {
        for (let i = 0; i < q; i++) {
          const a = { id: 'ar_d' + (++n), name: nome, icon: 'tag', color: '#5B6B85' };
          S.areas.push(a); if (!primeira[nome]) primeira[nome] = a;
          const f = { id: 'fc_o' + n, area: a.id, mod: foc[nome][i][0], name: foc[nome][i][1] }; // o original, na área que ele mesmo criou
          S.focos.push(f); orig[nome + '|' + f.name] = f;
        }
      });
      nomes.forEach(([nome, q]) => { for (let i = 0; i < q; i++) { const f = { id: 'fc_c' + (++n), area: primeira[nome].id, mod: foc[nome][i][0], name: foc[nome][i][1] }; S.focos.push(f); copia[nome + '|' + f.name] = f; } });
      const dup = orig['Cirurgia|Hérnia umbilical']; // original e cópia do mesmo foco; o original tem 2 vínculos e a cópia 1
      const cp = copia['Cirurgia|Hérnia umbilical'];
      const tarefa = S.tasks[0], nota = S.notes[0], doc = S.docs[0];
      tarefa.focoIds = [dup.id]; doc.focoIds = ['mod:' + orig['Cirurgia|Colecistite'].area + '|Vias biliares']; nota.focoIds = [cp.id];
      S.rvplans = S.rvplans || []; S.rvplans.push({ id: 'rp_teste', name: 'Plano', focoIds: [dup.id, copia['Outros|Ética'].id] });
      S.sins = S.sins || []; S.sins.push({ id: 'sn_teste', name: 'Síndrome de teste', area: orig['Obstetrícia|Trabalho de parto'].area, parentId: '', focoIds: [orig['Obstetrícia|Trabalho de parto'].id] });
      S.prefs.ftFold = { ['a:' + orig['Cirurgia|Colecistite'].area]: 1, ['m:' + orig['Cirurgia|ATLS'].area + '|Trauma']: 1, 'a:ar_inexistente': 1 };
      save();
      return { areas: S.areas.length, focos: S.focos.length, ids: { tarefa: tarefa.id, nota: nota.id, doc: doc.id }, dupId: dup.id, cpId: cp.id, primeiraCir: primeira['Cirurgia'].id, primeiraObs: primeira['Obstetrícia'].id, colecistiteArea: orig['Cirurgia|Colecistite'].area, atlsArea: orig['Cirurgia|ATLS'].area, eticaOrig: orig['Outros|Ética'].id, eticaCopia: copia['Outros|Ética'].id, trabOrig: orig['Obstetrícia|Trabalho de parto'].id };
    });
    R.ok('o estado de teste nasce com o defeito (11 áreas repetidas a mais e focos em dobro)', montado.areas >= 6 + 11 && montado.focos > 161 + 11, JSON.stringify([montado.areas, montado.focos]));

    await pg.reload({ waitUntil: 'load' });
    await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
    await pg.waitForTimeout(500);
    await irFocos(pg);
    const b = await botoes(pg);
    R.ok('os botões de área não repetem nome: Todas + as 6 áreas do site + Cirurgia, Obstetrícia e Outros', b.length === 10 && new Set(b).size === 10 && b[0] === 'Todas' && ['Cirurgia', 'Obstetrícia', 'Outros'].every((n) => b.indexOf(n) >= 0), JSON.stringify(b));

    const e = await pg.evaluate((m) => {
      const porNome = (n) => S.areas.filter((a) => a.name === n);
      const foc = (nome, mod, nm) => S.focos.filter((f) => areaById(f.area) && areaById(f.area).name === nome && f.mod === mod && f.name === nm);
      const umb = foc('Cirurgia', 'Hérnias', 'Hérnia umbilical'), etica = foc('Outros', 'Geral', 'Ética');
      const dobra = S.prefs.ftFold || {};
      const sin = S.sins.find((x) => x.id === 'sn_teste'), rp = S.rvplans.find((x) => x.id === 'rp_teste');
      const total = {}; S.focos.forEach((f) => { const k = f.area + '|' + f.mod + '|' + f.name; total[k] = (total[k] || 0) + 1; });
      return {
        cir: porNome('Cirurgia').map((a) => a.id), obs: porNome('Obstetrícia').map((a) => a.id), out: porNome('Outros').map((a) => a.id), nAreas: S.areas.length,
        umb: umb.map((f) => f.id), etica: etica.map((f) => f.id), repetidos: Object.keys(total).filter((k) => total[k] > 1),
        tarefa: S.tasks.find((t) => t.id === m.ids.tarefa).focoIds, nota: S.notes.find((t) => t.id === m.ids.nota).focoIds, doc: S.docs.find((t) => t.id === m.ids.doc).focoIds,
        sinArea: sin.area, sinFoco: sin.focoIds, rp: rp.focoIds, dobra: Object.keys(dobra).sort(), nFocos: S.focos.length,
        orfaos: S.focos.filter((f) => !areaById(f.area)).length, armazenado: JSON.parse(localStorage.getItem('rotina_estudos_v2') || '{}').areas ? true : false
      };
    }, montado);
    R.ok('só uma área de cada nome (a primeira da lista fica), e as repetidas somem', e.cir.length === 1 && e.cir[0] === montado.primeiraCir && e.obs.length === 1 && e.obs[0] === montado.primeiraObs && e.out.length === 1 && e.nAreas === 9, JSON.stringify([e.cir, e.obs, e.out, e.nAreas]));
    R.ok('nenhum foco fica sem área e nenhum fica repetido na mesma subárea', e.orfaos === 0 && e.repetidos.length === 0, JSON.stringify([e.orfaos, e.repetidos]));
    R.ok('foco em dobra vira um só: fica o original (2 vínculos) e não a cópia (1 vínculo)', e.umb.length === 1 && e.umb[0] === montado.dupId, JSON.stringify([e.umb, montado.dupId, montado.cpId]));
    R.ok('…e os vínculos vão todos para ele: a tarefa que já era dele e a nota que era da cópia', e.tarefa.join() === montado.dupId && e.nota.join() === montado.dupId, JSON.stringify([e.tarefa, e.nota]));
    R.ok('vínculo "toda a subárea" acompanha a área que ficou', e.doc.join() === 'mod:' + montado.primeiraCir + '|Vias biliares', JSON.stringify(e.doc));
    R.ok('plano de revisão com dois focos: o original da hérnia e o foco "Ética" que ficou (a cópia, que tinha o vínculo), sem repetir', e.rp.length === 2 && e.rp[0] === montado.dupId && e.etica.length === 1 && e.etica[0] === montado.eticaCopia && e.rp[1] === e.etica[0], JSON.stringify([e.rp, e.etica, montado.eticaOrig, montado.eticaCopia]));
    R.ok('síndrome passa para a área que ficou e o vínculo com o foco continua', e.sinArea === montado.primeiraObs && e.sinFoco.length === 1 && e.sinFoco[0] === montado.trabOrig, JSON.stringify([e.sinArea, e.sinFoco]));
    R.ok('as dobras da lista seguem para a área que ficou (e a de uma área que nunca existiu fica como estava)', e.dobra.join() === ['a:' + montado.primeiraCir, 'a:ar_inexistente', 'm:' + montado.primeiraCir + '|Trauma'].sort().join(), JSON.stringify(e.dobra));
    R.ok('os 3 nomes viram seções na tela, uma de cada', await pg.evaluate(() => { const t = [...document.querySelectorAll('.ftarea .fth .fpill span')].map((x) => x.textContent); return ['Cirurgia', 'Obstetrícia', 'Outros'].every((n) => t.filter((x) => x === n).length === 1); }));
    await pg.screenshot({ path: path.join(SAIDA, 'pr11', 'focos-depois.png') });

    // reabrir de novo não muda mais nada
    const antes = await pg.evaluate(() => JSON.stringify({ a: S.areas, f: S.focos }));
    await pg.reload({ waitUntil: 'load' });
    await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
    const depois = await pg.evaluate(() => JSON.stringify({ a: S.areas, f: S.focos }));
    R.ok('abrir outra vez não muda mais nada (o reparo só age uma vez)', antes === depois);
    R.ok('sem erro de página', erros.length === 0, JSON.stringify(erros));
    await ctx.close();
  }

  // ------------------------------------------------ nomes iguais à mão e área escolhida que sumiu
  {
    const { ctx, pg, erros } = await novaPagina(nav);
    await abrir(pg, SITE);
    await irFocos(pg);
    const n0 = await pg.evaluate(() => S.areas.length);
    await pg.evaluate(() => { ACT['ar-edit']({ dataset: { id: '' } }); });
    await pg.waitForSelector('#fArea');
    await pg.fill('#fArea [name="name"]', ' clínica MÉDICA ');
    await pg.click('#fArea button.primary');
    await pg.waitForTimeout(300);
    const r = await pg.evaluate(() => ({ areas: S.areas.length, formAberto: !!document.querySelector('#fArea'), aviso: document.querySelector('#toast').textContent }));
    R.ok('criar área com nome que já existe (mesmo com outro jeito de escrever) avisa e não cria', r.areas === n0 && r.formAberto && r.aviso === 'Já existe uma área com esse nome.', JSON.stringify(r));
    if (!(await pg.$('#fArea'))) { await pg.evaluate(() => { ACT['ar-edit']({ dataset: { id: '' } }); }); await pg.waitForSelector('#fArea'); }
    await pg.fill('#fArea [name="name"]', 'Genética');
    await pg.click('#fArea button.primary');
    await pg.waitForTimeout(300);
    R.ok('com nome novo, a área é criada e vira um botão', (await pg.evaluate(() => S.areas.length)) === n0 + 1 && (await botoes(pg)).indexOf('Genética') >= 0);
    await pg.evaluate(() => { const a = S.areas.find((x) => x.name === 'Genética'); a.name = 'Pediatria'; save(); });
    await pg.reload({ waitUntil: 'load' });
    await pg.waitForFunction(() => !document.documentElement.classList.contains('boot'), null, { timeout: 15000 }).catch(() => {});
    await irFocos(pg);
    R.ok('se mesmo assim sobrar nome repetido (ex.: vindo da nuvem), ao abrir os dois viram um', (await pg.evaluate(() => S.areas.filter((a) => a.name === 'Pediatria').length)) === 1);

    await pg.evaluate(() => { UI.ftArea = 'ar_que_sumiu'; renderMain(); });
    const lista = await pg.evaluate(() => ({ todas: document.querySelector('[data-k="ftArea"][data-v=""]').classList.contains('on'), secoes: document.querySelectorAll('.ftarea').length, vazio: /Nenhum foco/.test(document.querySelector('#main, main, body').textContent) && !document.querySelectorAll('.ftarea').length }));
    R.ok('área escolhida que deixou de existir volta para "Todas" e a lista continua cheia', lista.todas && lista.secoes > 0 && !lista.vazio, JSON.stringify(lista));
    R.ok('sem erro de página', erros.length === 0, JSON.stringify(erros));
    await ctx.close();
  }

  await nav.close();
  process.exitCode = R.resumo() ? 1 : 0;
})().catch((e) => { console.error('ERRO', e); process.exit(1); });
