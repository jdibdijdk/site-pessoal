// "Criar slides desta nota": a nota vira uma apresentação no modelo Aula Laranja (slides-templates/aula-laranja.pptx), sem escolher matéria.
// Tudo é automático: capa com o título da nota, roteiro e divisores numerados (Título 1), slides de texto com até 3 ideias ✓ (Título 2 e 3),
// esquema em etapas com um slide de foco por etapa (lista numerada curta), tabela, pontos-chave e referências (notas de rodapé).
// A conversão (slAula) é testada pelo que ela decide; o arquivo (pptxFromNote), pelo que o PowerPoint, o Google Slides e o editor do site leem:
// partes e relações do pacote, layouts do modelo, espaços reservados que existem no layout, formas dentro do slide de 720 x 405 pt e texto que cabe.
// O relógio da página fica em 23/12/2026 (é a data que a capa mostra).
'use strict';
const { SITE, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');
const R = resultados('Criar slides desta nota: modelo Aula Laranja');

// nota de exemplo com um pouco de tudo: título, objetivos (fora), dois Títulos 1, Título 2 e 3, lista, lista numerada com subitens, tabela, notas de rodapé
const REF1 = 'Braunwald. Tratado de Doenças Cardiovasculares. 12ª ed. Rio de Janeiro: Elsevier, 2022.';
const REF2 = 'Diretriz Brasileira de Insuficiência Cardíaca Crônica e Aguda. Arq Bras Cardiol, 2018.';
const RICA = [
  '<h1>Insuficiência cardíaca</h1>',
  '<div class="obj"><b>Objetivos</b> ficam de fora</div>',
  '<h1>Conceitos gerais</h1>',
  '<h2>Definição</h2>',
  '<p>Síndrome clínica em que o coração <b>não consegue bombear</b> sangue suficiente para as necessidades metabólicas do corpo<sup class="fnm" data-k="ref" data-t="' + REF1 + '">1</sup>.</p>',
  '<ul><li>Causa mais comum: <b>doença arterial coronariana</b> e hipertensão arterial sistêmica</li><li>Pode ser <i>sistólica</i> (fração de ejeção reduzida) ou diastólica</li><li>Mais frequente após os <mark>65 anos</mark></li><li>Cada internação piora o prognóstico</li></ul>',
  '<h2>Fisiopatologia</h2>',
  '<ol><li>Lesão miocárdica<ul><li>Infarto, miocardite ou sobrecarga crônica.</li><li>Perda de contratilidade.</li></ul></li><li>Queda do débito<ul><li>Menor perfusão dos órgãos.</li></ul></li><li>Ativação neuro-hormonal<ul><li>SRAA e sistema simpático</li><li>Retenção de sódio e água</li></ul></li><li>Remodelamento ventricular</li></ol>',
  '<h2>Classificação funcional</h2>',
  '<table><tbody><tr><th>Classe NYHA</th><th>Limitação</th><th>Sintomas</th></tr><tr><td>I</td><td>Nenhuma</td><td>Atividade habitual sem sintomas</td></tr><tr><td>II</td><td>Leve</td><td>Sintomas com esforço habitual</td></tr><tr><td>III</td><td>Acentuada</td><td>Sintomas com esforço menor que o habitual</td></tr><tr><td>IV</td><td>Grave</td><td>Sintomas em repouso</td></tr></tbody></table>',
  '<h1>Diagnóstico e tratamento</h1>',
  '<h2>Diagnóstico</h2>',
  '<h3>Critérios de Framingham</h3>',
  '<ul><li>Dois critérios maiores ou um maior e dois menores.</li><li>Maiores: dispneia paroxística noturna, estase jugular, estertores, cardiomegalia, edema agudo de pulmão, B3 e refluxo hepatojugular.</li><li>Menores: edema de tornozelo, tosse noturna, dispneia aos esforços, hepatomegalia, derrame pleural e taquicardia.</li></ul>',
  '<h2>Tratamento</h2>',
  '<ul><li>Medidas gerais: restrição de sódio, vacinas e reabilitação cardíaca supervisionada para todos os pacientes estáveis<sup class="fnm" data-k="ref" data-t="' + REF1 + '">3</sup><sup class="fnm" data-k="exp" data-t="Nota explicativa que não é referência.">4</sup></li><li>Inibidor de SRAA, betabloqueador, antagonista da aldosterona e inibidor de SGLT2 reduzem a mortalidade na fração de ejeção reduzida e devem ser iniciados em doses baixas e titulados até a dose-alvo. Diuréticos aliviam sintomas, mas não mudam a sobrevida.</li></ul>',
  '<h2>Pontos-chave</h2>',
  '<ul><li>IC é síndrome, não diagnóstico final</li><li>Classificar pela fração de ejeção</li><li>Quatro pilares do tratamento<sup class="fnm" data-k="ref" data-t="' + REF2 + '">2</sup></li></ul>'
].join('\n');

// palavras para montar notas grandes sem depender de sorte
const PAL = 'estudo clínico conduta exame achado sinal sintoma diagnóstico tratamento paciente doença mecanismo resposta medida controle risco fator causa efeito prova critério'.split(' ');
const frase = (n, semente) => { const o = []; for (let i = 0; i < n; i++) o.push(PAL[(i * 7 + semente * 3) % PAL.length]); const s = o.join(' '); return s[0].toUpperCase() + s.slice(1); };

// a conversão: o que o site decide fazer com a nota (sem montar o arquivo)
const conv = (pg, html, extra) => pg.evaluate(([html, extra]) => {
  const cat = (S.cats || [])[0];
  const n = Object.assign({ id: 'nx', type: 'nota', title: 'Insuficiência cardíaca', catId: cat ? cat.id : '', html: html }, extra || {});
  const a = slAula(n);
  return a ? { titulo: a.titulo, cat: cat ? cat.name : '', slides: a.slides } : null;
}, [html, extra]);
// o arquivo gerado, lido pelo lado de fora: partes do pacote, layout de cada slide, espaços reservados, formas e textos
const arquivo = (pg, html, extra) => pg.evaluate(async ([html, extra]) => {
  const cat = (S.cats || [])[0];
  const n = Object.assign({ id: 'nx', type: 'nota', title: 'Insuficiência cardíaca', catId: cat ? cat.id : '', html: html }, extra || {});
  const o = await pptxFromNote(n);
  if (!o) return null;
  const files = await zipRead(o.buf), td = new TextDecoder(), dp = new DOMParser();
  const txt = (k) => td.decode(files.get(k));
  const ruins = [];
  files.forEach((v, k) => { if (/\.(xml|rels)$/.test(k) && dp.parseFromString(td.decode(v), 'application/xml').querySelector('parsererror')) ruins.push(k); });
  const nomeLay = (arq) => { const m = /<p:cSld name="([^"]*)"/.exec(txt('ppt/slideLayouts/' + arq)); return m ? m[1].replace(/&amp;/g, '&') : ''; };
  const phs = (doc) => [...doc.getElementsByTagName('p:ph')].map((p) => (p.getAttribute('type') || 'body') + '|' + (p.getAttribute('idx') || ''));
  const slides = [];
  for (let i = 1; i <= o.n; i++) {
    const doc = dp.parseFromString(txt('ppt/slides/slide' + i + '.xml'), 'application/xml');
    const arq = /slideLayouts\/(slideLayout\d+\.xml)/.exec(txt('ppt/slides/_rels/slide' + i + '.xml.rels'))[1];
    const lay = new Set(phs(dp.parseFromString(txt('ppt/slideLayouts/' + arq), 'application/xml')));
    const meus = phs(doc);
    const formas = [...doc.getElementsByTagName('p:spTree')[0].children].filter((e) => /^p:(sp|cxnSp|graphicFrame)$/.test(e.tagName));
    const fora = [], rots = []; let maxY = 0;
    formas.forEach((e) => {
      const off = e.getElementsByTagName('a:off')[0], ext = e.getElementsByTagName('a:ext')[0], xf = e.getElementsByTagName('a:xfrm')[0];
      if (!off || !ext) return;
      const x = +off.getAttribute('x') / 12700, y = +off.getAttribute('y') / 12700, w = +ext.getAttribute('cx') / 12700, h = +ext.getAttribute('cy') / 12700;
      const rot = xf && +xf.getAttribute('rot') ? +xf.getAttribute('rot') / 60000 : 0;
      if (rot === 270 || rot === 90) {
        // faixa vertical da capa: a caixa de 200 x 14 pt é a do modelo e pode passar do slide; o que vale é o texto, centralizado, caber
        const t = [...e.getElementsByTagName('a:t')].map((n) => n.textContent).join('');
        rots.push({ t: t, cx: Math.round(x + w / 2), cy: Math.round(y + h / 2), esp: Math.round(h), larg: Math.round(slLarg(t, 'b', 12)), caixa: [Math.round(x), Math.round(y), Math.round(w), Math.round(h)] });
        return;
      }
      if (x < -0.5 || y < -0.5 || x + w > 720.5 || y + h > 405.5) fora.push([e.tagName, Math.round(x), Math.round(y), Math.round(w), Math.round(h)]);
      if (!/^p:cxnSp$/.test(e.tagName)) maxY = Math.max(maxY, y + h);
    });
    const rp = doc.getElementsByTagName('a:rPr')[0];
    slides.push({
      sz0: rp && rp.getAttribute('sz') ? +rp.getAttribute('sz') / 100 : 0,
      layout: nomeLay(arq), primeiro: (doc.getElementsByTagName('a:t')[0] || {}).textContent || '', phsSemLayout: meus.filter((p) => !lay.has(p)), phs: meus.length,
      fora: fora, maxY: Math.round(maxY), formas: formas.length, tabela: !!doc.getElementsByTagName('a:tbl')[0], estiloTabela: (doc.getElementsByTagName('a:tableStyleId')[0] || {}).textContent || '',
      rot: rots.length, rots: rots, textos: [...doc.getElementsByTagName('a:t')].map((t) => t.textContent),
      marcas: [...doc.getElementsByTagName('a:buChar')].map((b) => b.getAttribute('char') + '@' + ((b.previousElementSibling && b.previousElementSibling.getAttribute('typeface')) || ''))
    });
  }
  const ct = txt('[Content_Types].xml'), pres = txt('ppt/presentation.xml'), rels = txt('ppt/_rels/presentation.xml.rels');
  const saida = await pptxOutline(o.buf);
  const relMap = {}; (rels.match(/<Relationship [^>]*>/g) || []).forEach((r) => { const i = /Id="([^"]*)"/.exec(r), a = /Target="([^"]*)"/.exec(r); if (i && a) relMap[i[1]] = a[1]; });
  const ids = (pres.match(/<p:sldId [^>]*>/g) || []).map((x) => /r:id="([^"]*)"/.exec(x)[1]);
  const idsOk = ids.length === o.n && ids.every((id, k) => relMap[id] === 'slides/slide' + (k + 1) + '.xml' && files.has('ppt/slides/slide' + (k + 1) + '.xml'));
  return {
    n: o.n, idsOk: idsOk, ruins: ruins, slides: slides, bytes: o.buf.byteLength, partes: [...files.keys()].length,
    ctSlides: (ct.match(/PartName="\/ppt\/slides\/slide\d+\.xml"/g) || []).length, sldIds: (pres.match(/<p:sldId /g) || []).length,
    relSlides: (rels.match(/relationships\/slide"/g) || []).length, sobras: [...files.keys()].filter((k) => /^ppt\/slides\/slide(\d+)\.xml$/.test(k) && +/slide(\d+)/.exec(k)[1] > o.n),
    contagem: pptxSlideCount(o.buf), outline: saida.map((s) => s.linhas[0] || '')
  };
}, [html, extra]);

const txtRuns = (r) => r.map((x) => x.t).join('');
const itensTxt = (s) => s.itens.map((i) => txtRuns(i.r || i));

(async () => {
  const nav = await abrirNavegador();
  try {
    // =========================================================== o modelo
    {
      const { ctx, pg, erros } = await novaPagina(nav);
      await abrir(pg, SITE);
      const m = await pg.evaluate(async () => {
        const r = await fetch('slides-templates/aula-laranja.pptx', { cache: 'no-store' });
        const buf = await r.arrayBuffer(), files = await zipRead(buf), td = new TextDecoder();
        const nomes = []; files.forEach((v, k) => { if (/^ppt\/slideLayouts\/slideLayout\d+\.xml$/.test(k)) { const t = /<p:cSld name="([^"]*)"/.exec(td.decode(v)); if (t) nomes.push(t[1].replace(/&amp;/g, '&')); } });
        const tema = [...files.keys()].filter((k) => /^ppt\/theme\/theme\d+\.xml$/.test(k)).map((k) => td.decode(files.get(k)))[0] || '';
        const pres = td.decode(files.get('ppt/presentation.xml'));
        const antigos = [];
        for (const t of ['cardiologia', 'endocrinologia', 'neurologia', 'pneumologia']) antigos.push((await fetch('slides-templates/resumo-' + t + '.pptx', { cache: 'no-store' })).status);
        return {
          ok: r.ok, bytes: buf.byteLength, nomes: nomes, slides: [...files.keys()].filter((k) => /^ppt\/slides\/slide/.test(k)).length, tema: {
            maior: (/<a:majorFont><a:latin typeface="([^"]*)"/.exec(tema) || [])[1], menor: (/<a:minorFont><a:latin typeface="([^"]*)"/.exec(tema) || [])[1],
            laranja: (/<a:accent1><a:srgbClr val="([^"]*)"/.exec(tema) || [])[1], pessego: (/<a:accent2><a:srgbClr val="([^"]*)"/.exec(tema) || [])[1], apoio: (/<a:accent3><a:srgbClr val="([^"]*)"/.exec(tema) || [])[1], esmaecido: (/<a:accent4><a:srgbClr val="([^"]*)"/.exec(tema) || [])[1]
          },
          tam: (/<p:sldSz cx="(\d+)" cy="(\d+)"/.exec(pres) || []).slice(1, 3).map(Number), lista: /<p:sldIdLst\/>/.test(pres), antigos: antigos
        };
      });
      const USADOS = ['1. ABERTURA: capa', '1.1. Roteiro da aula', '1.2. Divisor de seção', '2.1.1. Texto: conceito', '2.2.1. Esquema: visão geral', '2.2.2. Esquema: foco na etapa', '2.4. Tabela comparativa', '9.1. Pontos-chave', '9.2. Referências'];
      R.ok('o modelo slides-templates/aula-laranja.pptx existe, é pequeno (só tema e layouts, sem slides) e tem 60 layouts', m.ok && m.bytes < 200000 && m.nomes.length === 60 && m.slides === 0 && m.lista, JSON.stringify({ ok: m.ok, bytes: m.bytes, layouts: m.nomes.length, slides: m.slides }));
      R.ok('os nove layouts que a conversão usa estão no modelo, com o nome do menu "Layout"', USADOS.every((u) => m.nomes.includes(u)), JSON.stringify(USADOS.filter((u) => !m.nomes.includes(u))));
      R.ok('o tema é o da Aula Laranja: Roboto Condensed Black nos títulos, Averia Sans Libre Light no texto e as cores laranja, pêssego, apoio e esmaecido', m.tema.maior === 'Roboto Condensed Black' && m.tema.menor === 'Averia Sans Libre Light' && m.tema.laranja === 'FC4F00' && m.tema.pessego === 'FFD3BF' && m.tema.apoio === 'FFF1EA' && m.tema.esmaecido === 'FFBB9C', JSON.stringify(m.tema));
      R.ok('o slide mede 720 x 405 pt (16:9), como os números do gerador assumem', m.tam[0] === 9144000 && m.tam[1] === 5143500, JSON.stringify(m.tam));
      R.ok('os modelos das quatro matérias continuam lá (a "Nova apresentação" ainda usa)', m.antigos.every((s) => s === 200), JSON.stringify(m.antigos));
      R.ok('sem erros de página (modelo)', erros.length === 0, erros.join(' | '));
      await ctx.close();
    }

    // =========================================================== a conversão
    {
      const { ctx, pg, erros } = await novaPagina(nav);
      await abrir(pg, SITE);
      const a = await conv(pg, RICA);
      const T = a.slides.map((s) => s.t);
      R.ok('nota completa: capa, roteiro, divisor 01, Definição em dois slides, fluxo com três focos, tabela, divisor 02, Framingham, Tratamento, pontos-chave e referências', JSON.stringify(T) === JSON.stringify(['capa', 'roteiro', 'secao', 'texto', 'texto', 'fluxo', 'foco', 'foco', 'foco', 'tabela', 'secao', 'texto', 'texto', 'pontos', 'refs']), T.join(' '));
      const [capa, rot, s01, d1, d2, fluxo, f0, f1, f2, tab, s02, fra, trat, pts, refs] = a.slides;
      R.ok('capa: título da nota, categoria (na faixa vertical) e a data de hoje', capa.titulo === 'Insuficiência cardíaca' && capa.disc === a.cat && capa.disc !== '' && capa.aula === '23/12/2026', JSON.stringify(capa));
      R.ok('roteiro: um item por Título 1 (o bloco de objetivos fica de fora)', JSON.stringify(rot.itens) === JSON.stringify(['Conceitos gerais', 'Diagnóstico e tratamento']), JSON.stringify(rot.itens));
      R.ok('divisores numerados 01 e 02 com o nome da seção', s01.num === '01' && s01.titulo === 'Conceitos gerais' && s02.num === '02' && s02.titulo === 'Diagnóstico e tratamento');
      R.ok('Definição: a ideia do parágrafo e as quatro do marcador viram dois slides, de 3 e 2 ideias, com o mesmo título', d1.titulo === 'Definição' && d2.titulo === 'Definição' && d1.itens.length === 3 && d2.itens.length === 2, itensTxt(d1).length + ' + ' + itensTxt(d2).length);
      R.ok('cada item começa em maiúscula, termina em ";" e o último de cada slide em "." (a nota de rodapé não entra no texto)', itensTxt(d1).join('|') === 'Síndrome clínica em que o coração não consegue bombear sangue suficiente para as necessidades metabólicas do corpo;|Causa mais comum: doença arterial coronariana e hipertensão arterial sistêmica;|Pode ser sistólica (fração de ejeção reduzida) ou diastólica.' && itensTxt(d2).join('|') === 'Mais frequente após os 65 anos;|Cada internação piora o prognóstico.', itensTxt(d1).join('|') + ' // ' + itensTxt(d2).join('|'));
      const r0 = d1.itens[0].r, r1 = d1.itens[2].r, r2 = d2.itens[0].r;
      R.ok('negrito e itálico da nota continuam; o destaque (marca-texto) vira laranja e o ";" fica fora dele', r0.some((x) => x.b && x.t === 'não consegue bombear') && r1.some((x) => x.i && x.t === 'sistólica') && r2.some((x) => x.o && x.t === '65 anos') && r2[r2.length - 1].t === ';' && !r2[r2.length - 1].o, JSON.stringify([r0, r1, r2]));
      R.ok('lista numerada curta (4 etapas) vira esquema em etapas, com um foco para cada etapa que tem subitens (três focos, a 4ª não tem)', fluxo.etapas.length === 4 && [f0, f1, f2].map((f) => f.ativo).join() === '0,1,2' && f0.etapas.join() === fluxo.etapas.join(), JSON.stringify(fluxo.etapas));
      R.ok('foco: o detalhe é a lista de subitens, com ";" e o último em "."', f0.detalhe.map(txtRuns).join('|') === 'Infarto, miocardite ou sobrecarga crônica;|Perda de contratilidade.' && f2.detalhe.map(txtRuns).join('|') === 'SRAA e sistema simpático;|Retenção de sódio e água.', JSON.stringify([f0.detalhe, f2.detalhe]));
      R.ok('tabela do modelo: cabeçalho e 4 linhas, primeira coluna de 22% e as outras duas dividindo o resto', tab.linhas.length === 5 && tab.linhas[0].join() === 'Classe NYHA,Limitação,Sintomas' && Math.abs(tab.col[0] - 145.2) < 0.01 && Math.abs(tab.col[1] - 257.4) < 0.01 && Math.abs(tab.col.reduce((x, y) => x + y, 0) - 660) < 0.01, JSON.stringify(tab.col));
      R.ok('Título 3 vira o título do slide e o Título 2 que o contém vai numa linha cinza acima do texto', fra.titulo === 'Critérios de Framingham' && fra.sub === 'Diagnóstico');
      R.ok('frase comprida: cada sentença vira uma ideia (o item de duas frases do Tratamento fica em duas)', trat.itens.length === 3 && itensTxt(trat)[1].endsWith('dose-alvo;') && itensTxt(trat)[2] === 'Diuréticos aliviam sintomas, mas não mudam a sobrevida.', itensTxt(trat).join(' | '));
      R.ok('"Pontos-chave" com poucos itens vira os cartões numerados, cada um fechado com ";" e o último com "."', pts.itens.map(txtRuns).join('|') === 'IC é síndrome, não diagnóstico final;|Classificar pela fração de ejeção;|Quatro pilares do tratamento.', JSON.stringify(pts.itens));
      R.ok('as notas de rodapé de referência, na ordem e sem repetição, formam o slide Referências', refs.itens.join('|') === REF1 + '|' + REF2, JSON.stringify(refs.itens));

      // sem títulos na nota: só a capa e os slides de texto, com o título da nota
      const b = await conv(pg, '<p>Primeira ideia solta</p><p>Segunda ideia solta</p><ul><li>Terceira</li><li>Quarta</li></ul>', { title: 'Só texto' });
      R.ok('nota sem títulos: capa e um slide de texto com o título da nota e as quatro ideias curtas (sem roteiro e sem divisor)', b.slides.map((s) => s.t).join() === 'capa,texto' && b.slides[1].titulo === 'Só texto' && b.slides[0].titulo === 'Só texto' && b.slides[1].itens.length === 4, b.slides.map((s) => s.t).join());
      const b2 = await conv(pg, '<p>' + frase(12, 1) + '</p><p>' + frase(12, 2) + '</p><ul><li>' + frase(12, 3) + '</li><li>' + frase(12, 4) + '</li></ul>', { title: 'Só texto' });
      R.ok('nota sem títulos e com ideias longas: quatro ideias viram dois slides de texto (3 + 1), com o título da nota nos dois', b2.slides.map((s) => s.t).join() === 'capa,texto,texto' && b2.slides[1].itens.length === 3 && b2.slides[2].itens.length === 1 && b2.slides[2].titulo === 'Só texto', b2.slides.map((s) => s.t + (s.itens ? s.itens.length : '')).join());
      R.ok('texto solto e linhas em <div> também entram (só marcas de parágrafo não fazem falta)', (await conv(pg, 'Texto solto<div>Em div com <b>negrito</b></div>')).slides[1].itens.length === 2);
      // parágrafos dentro do item de lista (colados vira "PrimeiroSegundo"): viram um texto só, com espaço, sem espaço duplo
      const pli = await conv(pg, '<h2>Itens com parágrafo</h2><ul><li><p>Primeiro</p><p>Segundo <b>negrito</b> <i>itálico</i></p></li><li><div>Terceiro</div></li></ul>');
      R.ok('item de lista com parágrafos dentro: o texto fica separado por espaço (nunca "PrimeiroSegundo") e sem espaço duplo', itensTxt(pli.slides[1]).join('|') === 'Primeiro Segundo negrito itálico;|Terceiro.', itensTxt(pli.slides[1]).join('|'));
      // Títulos 2 sem Título 1: o roteiro lista os Títulos 2 (de 2 a 7)
      const h2 = (n) => Array.from({ length: n }, (_, k) => '<h2>Assunto ' + (k + 1) + '</h2><ul><li>Ideia ' + (k + 1) + '</li></ul>').join('');
      const c3 = await conv(pg, h2(3)), c8 = await conv(pg, h2(8)), c1 = await conv(pg, h2(1));
      R.ok('com 3 Títulos 2 e nenhum Título 1 há roteiro com os três e nenhum divisor', c3.slides.map((s) => s.t).join() === 'capa,roteiro,texto,texto,texto' && c3.slides[1].itens.length === 3);
      R.ok('com 8 Títulos 2 não há roteiro (o roteiro vai de 2 a 7 itens); com 1 também não', !c8.slides.some((s) => s.t === 'roteiro') && !c1.slides.some((s) => s.t === 'roteiro') && c8.slides.filter((s) => s.t === 'texto').length === 8);
      // mais de 5 ideias por slide nunca: 11 ideias de 8 palavras viram 4 slides de até 3
      const lista = '<h2>Lista longa</h2><ul>' + Array.from({ length: 11 }, (_, k) => '<li>' + frase(8, k) + '</li>').join('') + '</ul>';
      const l = await conv(pg, lista);
      R.ok('11 ideias de 8 palavras viram 4 slides de até 3 ideias, todos com o mesmo título; só o último fecha com "."', l.slides.filter((s) => s.t === 'texto').length === 4 && l.slides.filter((s) => s.t === 'texto').every((s) => s.itens.length <= 3 && s.titulo === 'Lista longa') && txtRuns(l.slides[l.slides.length - 1].itens.slice(-1)[0].r).endsWith('.'), l.slides.map((s) => s.t + (s.itens ? s.itens.length : '')).join());
      // ideias curtas (até 4 palavras) cabem 5 por slide
      const curtas = await conv(pg, '<h2>Curtas</h2><ul>' + Array.from({ length: 5 }, (_, k) => '<li>Item curto ' + (k + 1) + '</li>').join('') + '</ul>');
      R.ok('cinco ideias de até 4 palavras cabem num só slide', curtas.slides.filter((s) => s.t === 'texto').length === 1 && curtas.slides[1].itens.length === 5);
      // item enorme sem ponto final: o texto encolhe (12 e 11 pt) e, se ainda não couber, é cortado com "…"
      const enorme = await conv(pg, '<h2>Enorme</h2><ul><li>' + Array.from({ length: 30 }, (_, k) => frase(12, k)).join(', ') + '</li></ul>');
      const e1 = enorme.slides[1];
      R.ok('um item gigante (360 palavras) continua num slide só, já no tamanho 11 pt e cortado com "…"', e1.t === 'texto' && e1.tam === 11 && txtRuns(e1.itens[0].r).endsWith('…'), JSON.stringify({ tam: e1.tam, fim: txtRuns(e1.itens[0].r).slice(-20) }));
      const cabe = await pg.evaluate((sl) => sl.every((s) => s.t !== 'texto' || 94 + slAltura(s.itens, s.tam) <= 397 - 6 + 0.01), l.slides.concat(a.slides, enorme.slides));
      R.ok('todo slide de texto (nota completa, lista longa e item gigante) cabe na altura útil do modelo: 94 pt de cabeçalho mais as linhas, no máximo 391 pt, no tamanho que a conversão escolheu', cabe);
      // tabelas: larga demais vira lista; grande demais continua em outro slide com o cabeçalho repetido
      const larga = await conv(pg, '<h2>Larga</h2><table>' + Array.from({ length: 3 }, (_, i) => '<tr>' + Array.from({ length: 7 }, (_, j) => '<td>C' + i + j + '</td>').join('') + '</tr>').join('') + '</table>');
      R.ok('tabela com 7 colunas vira lista (uma ideia por linha, células unidas por " — ")', !larga.slides.some((s) => s.t === 'tabela') && itensTxt(larga.slides[1])[0].startsWith('C00 — C01 — C02'), JSON.stringify(larga.slides.map((s) => s.t)));
      const linhas = Array.from({ length: 18 }, (_, k) => '<tr><td>Linha ' + (k + 1) + '</td><td>' + frase(k % 3 ? 5 : 22, k) + '</td></tr>').join('');
      const grande = await conv(pg, '<h2>Grande</h2><table><tr><th>Item</th><th>Descrição</th></tr>' + linhas + '</table>');
      const tabs = grande.slides.filter((s) => s.t === 'tabela');
      R.ok('tabela de 18 linhas continua em mais de um slide, cada um com o cabeçalho e sem perder linha', tabs.length >= 2 && tabs.every((s) => s.linhas[0].join() === 'Item,Descrição') && tabs.reduce((n, s) => n + s.linhas.length - 1, 0) === 18, tabs.map((s) => s.linhas.length).join());
      // lista numerada: 8 etapas ou textos longos não viram esquema
      const n8 = await conv(pg, '<h2>Oito</h2><ol>' + Array.from({ length: 8 }, (_, k) => '<li>Etapa ' + (k + 1) + '</li>').join('') + '</ol>');
      const nl = await conv(pg, '<h2>Longas</h2><ol><li>Primeira etapa com um texto bem mais longo que trinta e quatro letras</li><li>Segunda</li></ol>');
      R.ok('lista numerada com 8 etapas, ou com etapa de mais de 34 letras, fica como lista ✓ (não vira esquema)', !n8.slides.some((s) => s.t === 'fluxo') && !nl.slides.some((s) => s.t === 'fluxo') && n8.slides.some((s) => s.t === 'texto') && nl.slides.some((s) => s.t === 'texto'));
      // títulos: uma linha em maiúsculas; encolhe até 17 pt e só então corta
      const tits = await pg.evaluate(() => ({ curto: slTitulo('Definição'), medio: slTitulo('Um título de slide bem mais comprido do que o normal para caber'), longo: slTitulo('Um título de seção muito muito longo que passa de uma linha no slide inteiro e precisa encolher ou cortar de qualquer jeito'), larg: slLarg(slTitulo('Um título de seção muito muito longo que passa de uma linha no slide inteiro e precisa encolher ou cortar de qualquer jeito').t, 't', slTitulo('Um título de seção muito muito longo que passa de uma linha no slide inteiro e precisa encolher ou cortar de qualquer jeito').tam) }));
      R.ok('título de slide: maiúsculas em 25,2 pt quando cabe; encolhe até 17 pt quando é grande; passando disso, corta com "…" e nunca passa da largura', tits.curto.t === 'DEFINIÇÃO' && tits.curto.tam === 25.2 && tits.medio.tam < 25.2 && tits.medio.tam >= 17 && !tits.medio.t.endsWith('…') && tits.longo.tam === 17 && tits.longo.t.endsWith('…') && tits.larg * 1.02 <= 572, JSON.stringify(tits));
      // tamanho do texto: uma ideia sozinha e longa fica em 14 pt se cabe, em 12 pt se só assim cabe e em 11 pt quando é bem grande
      const ideiaLonga = (n) => Array.from({ length: n }, (_, k) => ['cardíaca', 'pressão', 'volume', 'sistólica', 'débito', 'ventrículo', 'perfusão'][k % 7]).join(' ');
      const tams = [];
      for (const n of [100, 145, 190]) tams.push((await conv(pg, '<h2>Tema</h2><ul><li>' + ideiaLonga(n) + '</li></ul>')).slides.filter((x) => x.t === 'texto').map((x) => x.tam).join('/'));
      R.ok('tamanho do texto: uma ideia longa fica em 14 pt se cabe, em 12 pt se só assim cabe e em 11 pt quando é bem grande (um slide em cada caso)', tams.join('|') === '14|12|11', tams.join('|'));
      // "Pontos-chave": até 5 itens viram cartões; com 6 ou mais segue como lista ✓
      const pk = async (n) => (await conv(pg, '<h2>Pontos-chave</h2><ul>' + Array.from({ length: n }, (_, k) => '<li>Ponto ' + (k + 1) + '</li>').join('') + '</ul>')).slides.map((x) => x.t).join();
      const [p5, p6, p9] = [await pk(5), await pk(6), await pk(9)];
      R.ok('"Pontos-chave" com até 5 itens vira cartões numerados; com 6 ou mais segue como lista ✓ em slides de texto', p5 === 'capa,pontos' && /texto/.test(p6) && !/pontos/.test(p6) && !/pontos/.test(p9), [p5, p6, p9].join(' | '));
      // capa: título grande encolhe até 36 pt e fica em, no máximo, 2 linhas
      const capaGrande = await conv(pg, '<p>x</p>', { title: 'Título extremamente longo de uma nota de estudo que continua por muitas palavras para testar o encolhimento da capa e o corte com reticências quando isso for necessário de verdade' });
      const capaArq = await arquivo(pg, '<p>x</p>', { title: 'Título extremamente longo de uma nota de estudo que continua por muitas palavras para testar o encolhimento da capa e o corte com reticências quando isso for necessário de verdade' });
      const tCapa = capaArq.slides[0].textos[0];
      R.ok('capa com título gigante: cabe em até duas linhas em maiúsculas (termina em "…")', capaGrande.slides[0].t === 'capa' && tCapa === tCapa.toUpperCase() && tCapa.endsWith('…') && tCapa.length < 150, tCapa);
      const capaLin = await pg.evaluate(([t, tam]) => slLin([{ t: t }], 645, tam, 't'), [tCapa, capaArq.slides[0].sz0]);
      R.ok('a capa, medida com a fonte dos títulos (Roboto Condensed Black), ocupa no máximo 2 linhas, entre 36 e 50,9 pt', capaLin <= 2 && capaArq.slides[0].sz0 >= 36 && capaArq.slides[0].sz0 <= 50.9, JSON.stringify({ linhas: capaLin, pt: capaArq.slides[0].sz0 }));
      const longo = 'Título de uma seção muito longa que continua por muitas palavras para testar o divisor numerado e o encolhimento do texto até caber em duas linhas';
      const div = await arquivo(pg, '<h1>Nota</h1><h1>' + longo + '</h1><p>x</p><h1>Outro</h1><p>y</p>');
      const dv = div.slides.find((x) => x.layout === '1.2. Divisor de seção'), dLin = await pg.evaluate(([t, tam]) => slLin([{ t: t }], 640, tam, 't'), [dv.textos[0], dv.sz0]);
      R.ok('o divisor numerado com título gigante fica em até 2 linhas (fonte dos títulos) e entre 32 e 44 pt', dLin <= 2 && dv.sz0 >= 32 && dv.sz0 <= 44 && dv.textos[0].endsWith('…'), JSON.stringify({ linhas: dLin, pt: dv.sz0, t: dv.textos[0] }));
      // a medida dos títulos é a da fonte dos títulos (Roboto Condensed Black, mais estreita que a do texto): o que cabe em 2 linhas nela não é cortado
      const medio = 'Abordagem ST hipertensão coronariana ST tratamento diagnóstico';
      const dmed = await arquivo(pg, '<h1>Nota</h1><h1>' + medio + '</h1><p>x</p><h1>Outro</h1><p>y</p>');
      const dmv = dmed.slides.find((x) => x.layout === '1.2. Divisor de seção');
      const lm = await pg.evaluate((t) => [slLin([{ t: t }], 640, 32, 't'), slLin([{ t: t }], 640, 32)], medio.toUpperCase());
      R.ok('divisor com título que cabe em 2 linhas na fonte dos títulos (e passaria de 2 na do texto) sai inteiro, em 32 pt e sem "…"', lm[0] === 2 && lm[1] === 3 && dmv.textos[0] === medio.toUpperCase() && dmv.sz0 === 32, JSON.stringify({ linhas: lm, t: dmv.textos[0], pt: dmv.sz0 }));
      const lin = await pg.evaluate(() => ({ longa: slLin([{ t: 'A'.repeat(400) }], 636, 14), normal: slLin([{ t: 'duas palavras' }], 636, 14) }));
      R.ok('uma palavra sem espaços maior que a caixa conta as linhas que ocupa quebrada por letras (400 letras em 636 pt: 4 ou mais), e texto curto continua em 1', lin.longa >= 4 && lin.normal === 1, JSON.stringify(lin));
      // caso clínico em modo SOAP: as seções S, O, A e P viram Título 2 (como já era), com uma frase por ideia
      const caso = { type: 'caso', title: 'Caso 1', s: '<p>Dor torácica há duas horas. Piora ao esforço.</p>', o: '<p>PA 150 por 90. Ritmo regular.</p>', a: '<p>Síndrome coronariana aguda.</p>', p: '<p>AAS e encaminhar ao hospital.</p>' };
      const soap = await conv(pg, '', Object.assign({ soapOn: true }, caso)), sem = await conv(pg, '<p>Só o texto</p>', Object.assign({ soapOn: false }, caso));
      R.ok('caso clínico em modo SOAP: roteiro com Subjetivo, Objetivo, Avaliação e Plano, e um slide de texto para cada, com uma frase por ideia', soap && soap.slides.map((s) => s.t).join() === 'capa,roteiro,texto,texto,texto,texto' && soap.slides[1].itens.join() === 'Subjetivo,Objetivo,Avaliação,Plano' && soap.slides[2].titulo === 'Subjetivo' && itensTxt(soap.slides[2]).join('|') === 'Dor torácica há duas horas;|Piora ao esforço.', soap ? soap.slides.map((s) => s.t).join() + ' ' + JSON.stringify(soap.slides[2].itens) : 'null');
      R.ok('sem o modo SOAP ligado, os campos S, O, A e P ficam de fora', sem && sem.slides.map((s) => s.t).join() === 'capa,texto' && itensTxt(sem.slides[1]).join() === 'Só o texto.', sem ? sem.slides.map((s) => s.t).join() : 'null');
      // nota vazia
      R.ok('nota vazia (ou só com um título) não vira slides', (await conv(pg, '')) === null && (await conv(pg, '<p><br></p>')) === null);
      R.ok('palavra sem espaços maior que a largura do slide não trava nem sai do slide', await pg.evaluate(() => { const n = { id: 'nx', type: 'nota', title: 'Teste', html: '<h2>Longa</h2><ul><li>' + 'A'.repeat(400) + '</li></ul>' }; return slAula(n).slides.some((s) => s.t === 'texto'); }));
      // caracteres especiais
      const esp = await arquivo(pg, '<h2>E &amp; “aspas” &lt;tag&gt;</h2><ul><li>Café, ação, ç, ü, 5 &lt; 7 &amp; 3 &gt; 1, "aspas", \'apóstrofo\' e emoji 🫀</li></ul>', { title: 'Caracteres & <especiais>' });
      R.ok('caracteres especiais (&, <, >, aspas, acentos, emoji) no título e no texto geram XML válido', esp && esp.ruins.length === 0 && esp.slides[1].textos.join(' ').indexOf('🫀') >= 0 && esp.slides[1].textos.join(' ').indexOf('5 < 7 & 3 > 1') >= 0, esp && esp.ruins.join());
      // nota grande: rápido
      const tempo = await pg.evaluate((html) => { const t0 = performance.now(); const a = slAula({ id: 'g', type: 'nota', title: 'Grande', html: html }); return { ms: Math.round(performance.now() - t0), slides: a.slides.length }; }, Array.from({ length: 60 }, (_, k) => '<h2>Assunto ' + (k + 1) + '</h2><ul>' + Array.from({ length: 6 }, (_, j) => '<li>' + frase(10, k + j) + '</li>').join('') + '</ul>').join(''));
      R.ok('uma nota de 60 assuntos e 360 ideias é convertida em menos de 1 segundo', tempo.ms < 1000 && tempo.slides >= 120, JSON.stringify(tempo));
      R.ok('sem erros de página (conversão)', erros.length === 0, erros.join(' | '));
      await ctx.close();
    }

    // =========================================================== o arquivo
    {
      const { ctx, pg, erros } = await novaPagina(nav);
      await abrir(pg, SITE);
      const f = await arquivo(pg, RICA);
      R.ok('o pacote tem um slide por slide da conversão, todos declarados em [Content_Types].xml, na lista de slides e nas relações da apresentação', f.n === 15 && f.ctSlides === 15 && f.sldIds === 15 && f.relSlides === 15 && f.sobras.length === 0 && f.contagem === 15, JSON.stringify({ n: f.n, ct: f.ctSlides, ids: f.sldIds, rels: f.relSlides, sobras: f.sobras, contagem: f.contagem }));
      R.ok('todas as partes XML do pacote são válidas (nenhuma com erro de leitura)', f.ruins.length === 0, f.ruins.join());
      R.ok('a lista de slides da apresentação aponta, na ordem, para slides/slide1.xml até slide15.xml pelas relações certas', f.idsOk === true, String(f.idsOk));
      R.ok('cada slide usa o layout do seu tipo, pelo nome do menu Layout', f.slides.map((s) => s.layout).join('|') === ['1. ABERTURA: capa', '1.1. Roteiro da aula', '1.2. Divisor de seção', '2.1.1. Texto: conceito', '2.1.1. Texto: conceito', '2.2.1. Esquema: visão geral', '2.2.2. Esquema: foco na etapa', '2.2.2. Esquema: foco na etapa', '2.2.2. Esquema: foco na etapa', '2.4. Tabela comparativa', '1.2. Divisor de seção', '2.1.1. Texto: conceito', '2.1.1. Texto: conceito', '9.1. Pontos-chave', '9.2. Referências'].join('|'), f.slides.map((s) => s.layout).join('|'));
      R.ok('só há espaço reservado (<p:ph>) que o layout do slide tem, e cada slide usa pelo menos o título', f.slides.every((s) => s.phsSemLayout.length === 0) && f.slides.every((s) => s.phs >= 1), JSON.stringify(f.slides.map((s) => s.phsSemLayout)));
      R.ok('nenhuma forma sai do slide de 720 x 405 pt', f.slides.every((s) => s.fora.length === 0), JSON.stringify(f.slides.map((s, i) => [i + 1, s.fora]).filter((x) => x[1].length)));
      R.ok('as faixas verticais da capa (matéria e data) têm as medidas do modelo (caixa de 200 x 14 pt) e o texto, centralizado, fica dentro do slide', f.slides[0].rots.length === 2 && f.slides[0].rots.every((r) => r.caixa[2] === 200 && r.esp === 14 && r.cx - 7 >= 0 && r.cx + 7 <= 720 && r.cy - r.larg / 2 >= 0 && r.cy + r.larg / 2 <= 405 && r.larg <= 190), JSON.stringify(f.slides[0].rots));
      R.ok('o texto cabe: nenhum slide tem caixa de texto passando de 403 pt de altura (o limite do modelo é 397 mais a folga da caixa)', f.slides.every((s) => s.maxY <= 403), f.slides.map((s) => s.maxY).join());
      R.ok('a capa tem as duas faixas giradas (disciplina e data) e a tabela usa o estilo de tabela do modelo', f.slides[0].rot === 2 && f.slides[9].tabela && f.slides[9].estiloTabela === '{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}', JSON.stringify({ rot: f.slides[0].rot, estilo: f.slides[9].estiloTabela }));
      // a fonte do marcador importa: com a do modelo (MS PGothic) o editor do site desenha um quadrado no lugar do ✓; com uma fonte de símbolos, um ponto
      R.ok('as ideias ✓ saem com o marcador ✓ numa fonte de símbolos (Segoe UI Symbol), em todos os slides de lista', f.slides.some((s) => s.marcas.length >= 3) && f.slides.every((s) => s.marcas.every((m) => m === '✓@Segoe UI Symbol')), JSON.stringify(f.slides.map((s) => s.marcas.length)));
      R.ok('o primeiro texto de cada slide é o título (o site usa isso para listar os slides): capa, roteiro, divisor, títulos em maiúsculas', f.outline.join('|') === ['INSUFICIÊNCIA CARDÍACA', 'ROTEIRO DA AULA', 'CONCEITOS GERAIS', 'DEFINIÇÃO', 'DEFINIÇÃO', 'FISIOPATOLOGIA', 'FISIOPATOLOGIA', 'FISIOPATOLOGIA', 'FISIOPATOLOGIA', 'CLASSIFICAÇÃO FUNCIONAL', 'DIAGNÓSTICO E TRATAMENTO', 'CRITÉRIOS DE FRAMINGHAM', 'TRATAMENTO', 'PONTOS-CHAVE', 'REFERÊNCIAS'].join('|'), f.outline.join('|'));
      R.ok('o arquivo tem tamanho razoável (menos de 1,5 MB, sem compressão)', f.bytes < 1500000, f.bytes + ' bytes');
      // largura: slide de tabela grande nunca passa do limite
      const linhas = Array.from({ length: 18 }, (_, k) => '<tr><td>Linha ' + (k + 1) + '</td><td>' + frase(k % 3 ? 5 : 22, k) + '</td></tr>').join('');
      const g = await arquivo(pg, '<h2>Grande</h2><table><tr><th>Item</th><th>Descrição</th></tr>' + linhas + '</table>');
      R.ok('tabela grande dividida em vários slides: todos cabem no slide', g.slides.length >= 3 && g.slides.every((s) => s.maxY <= 403 && s.fora.length === 0), g.slides.map((s) => s.maxY).join());
      R.ok('sem erros de página (arquivo)', erros.length === 0, erros.join(' | '));
      await ctx.close();
    }

    // =========================================================== a janela e o fluxo no site (computador e celular)
    for (const [nome, opt] of [['computador', {}], ['celular', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]]) {
      const { ctx, pg, erros } = await novaPagina(nav, opt);
      // o editor (DeckCraft) é pesado e não é o assunto aqui: a página dele vira uma casca vazia
      await pg.route('**/deckcraft/**', (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><title>editor</title>' }));
      await abrir(pg, SITE);
      await pg.evaluate((html) => {
        const n = { id: 'nota_slides', type: 'nota', title: 'Insuficiência cardíaca', html: html, folderId: '', catId: (S.cats[0] || {}).id || '', cd: null, created: Date.now(), updated: Date.now() };
        S.notes.push(n); ACT['tab-go']({ dataset: { v: 'notas' } }); UI.nview = { type: 'note', id: n.id, edit: false }; renderMain();
      }, RICA);
      await pg.waitForTimeout(400);
      const dica = await pg.evaluate(() => (document.querySelector('[data-a="n-slides"]') || {}).title || '');
      R.ok('(' + nome + ') o botão "Slides" da nota diz que monta a apresentação no modelo Aula Laranja', /Aula Laranja/.test(dica), dica);
      await pg.locator('[data-a="n-slides"]').click();
      await pg.waitForSelector('#modal:not([hidden]) [data-a="n-slides-go"]', { timeout: 4000 });
      const jan = await pg.evaluate(() => { const m = document.querySelector('#modal'); return { titulo: (m.querySelector('h2') || {}).textContent, matérias: m.querySelectorAll('.slmb, [data-t]').length, inline: m.querySelectorAll('[style]').length, regras: m.querySelectorAll('.slregras li').length, botoes: [...m.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean), texto: m.textContent, largura: document.documentElement.scrollWidth <= innerWidth + 1, dentro: (() => { const b = m.querySelector('[data-a="n-slides-go"]').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight; })() }; });
      R.ok('(' + nome + ') a janela "Criar slides desta nota" não tem mais as matérias, explica as regras automáticas e oferece Cancelar e Criar slides', jan.titulo === 'Criar slides desta nota' && jan.matérias === 0 && jan.regras === 4 && /Aula Laranja/.test(jan.texto) && jan.botoes.includes('Cancelar') && jan.botoes.includes('Criar slides'), JSON.stringify(jan));
      R.ok('(' + nome + ') a janela não usa estilo solto e cabe na tela (botão à vista, sem rolar para o lado)', jan.inline === 0 && jan.largura && jan.dentro, JSON.stringify({ inline: jan.inline, largura: jan.largura, dentro: jan.dentro }));
      const antes = await pg.evaluate(() => S.slides.length);
      await pg.locator('[data-a="n-slides-go"]').click();
      await pg.waitForFunction((n) => S.slides.length === n + 1 && UI.nview && UI.nview.type === 'slides', antes, { timeout: 15000 });
      const x = await pg.evaluate(async () => { const s = S.slides[S.slides.length - 1]; const buf = await SLF.get(s.fileId); return { titulo: s.title, arq: s.fileName, n: s.n, cat: s.catId, ratio: s.ratio, contagem: buf ? pptxSlideCount(buf) : -1, toast: document.querySelector('#toast').textContent, modal: document.querySelector('#modal').hidden, aba: UI.tab }; });
      R.ok('(' + nome + ') criar slides guarda a apresentação (15 slides) ligada à categoria da nota, abre o editor e avisa quantos slides foram feitos', x.titulo === 'Insuficiência cardíaca (slides)' && x.arq === 'Insuficiência cardíaca.pptx' && x.n === 15 && x.contagem === 15 && x.ratio > 1.77 && x.ratio < 1.78 && x.modal && x.aba === 'notas' && x.toast === 'Rascunho criado com 15 slides.', JSON.stringify(x));
      // nota sem texto: avisa e não cria nada
      await pg.evaluate(() => { const n = { id: 'nota_vazia', type: 'nota', title: 'Vazia', html: '<p><br></p>', folderId: '', catId: '', cd: null, created: Date.now(), updated: Date.now() }; S.notes.push(n); UI.nview = { type: 'note', id: n.id, edit: false }; renderMain(); });
      await pg.waitForTimeout(300);
      const n1 = await pg.evaluate(() => S.slides.length);
      await pg.locator('[data-a="n-slides"]').click();
      await pg.waitForSelector('#modal:not([hidden]) [data-a="n-slides-go"]', { timeout: 4000 });
      await pg.locator('[data-a="n-slides-go"]').click();
      await pg.waitForTimeout(400);
      const v = await pg.evaluate(() => ({ n: S.slides.length, toast: document.querySelector('#toast').textContent, modal: document.querySelector('#modal').hidden }));
      R.ok('(' + nome + ') nota sem texto: avisa que não há o que virar slides, fecha a janela e não cria apresentação', v.n === n1 && v.modal && v.toast === 'Esta nota ainda não tem texto para virar slides.', JSON.stringify(v));
      R.ok('(' + nome + ') sem erros de página', erros.length === 0, erros.join(' | '));
      await ctx.close();
    }
  } finally { await nav.close(); }
  R.resumo();
})().catch((err) => { console.error(err); process.exitCode = 1; });
