# Testes do site

Testes automáticos do Site do Luís. Cada um abre o site num navegador de verdade (Chromium, pelo Playwright), mexe nas
telas como uma pessoa mexeria e confere o resultado. Rodam sozinhos no GitHub a cada pull request
(`.github/workflows/testes.yml`) e também podem ser rodados no computador.

Os testes não entram na nuvem (Firebase/Google ficam bloqueados), não mudam nada fora do navegador de teste e usam
sempre a mesma data de "hoje" (23/12/2026), então o resultado não depende do dia em que rodam.

## Rodar no computador

Precisa de Node 22 ou mais novo.

```
cd tests
npm ci
npx playwright install chromium     # só na primeira vez (baixa o navegador de teste)
node run.js
```

O `run.js` sobe um servidor local com a pasta do site, roda cada arquivo de `suites/` em um processo próprio (limite de
5 minutos cada; se um falhar, ele tenta mais uma vez para descartar lentidão da máquina) e termina com código 1 se
alguma verificação falhou. Os arquivos de teste também rodam sozinhos: `node suites/passeio.js` (precisa do site em
`SITE_URL`, por padrão `http://localhost:8765/`).

| Comando | O que faz |
| --- | --- |
| `node run.js` | roda tudo |
| `node run.js passeio fontes` | só os testes cujo nome contém algum desses trechos |
| `node run.js --detalhes` | mostra todas as verificações, com os valores medidos, também nos testes que passaram |
| `node run.js --sem-repetir` | não tenta de novo o que falhou |
| `node run.js --atualizar-alturas` | regrava `referencia-alturas.json` (veja abaixo) |

Variáveis de ambiente: `SITE_URL` (testar um site que já está no ar), `SAIDA` (pasta das capturas de tela; padrão
`tests/saida`), `CHROMIUM_PATH` (usar um Chromium que já existe na máquina), `BASE_REF` (branch de comparação do teste
de versão; veja abaixo).

## O que cada arquivo confere

| Arquivo | O que verifica |
| --- | --- |
| `passeio` | Abre todas as abas (computador 1280 px e celular 390 px, tema claro e escuro): a aba abre, tem conteúdo, não mostra `undefined`/`NaN`/`[object Object]`, não dá erro de página, todo botão com `data-a` tem uma função no `ACT`, não rola para o lado no celular e não ficou muito mais alta ou mais baixa do que antes. Guarda uma captura de cada tela em `saida/passeio/`. |
| `versao-sw` | Se algo do aplicativo mudou (`index.html`, `fonts/`, `w/`, `icons/`…), a `VERSION` do `sw.js` precisa ter subido; se uma fonte foi trocada, o nome do cache de fontes também. Confere ainda se todos os arquivos que o `sw.js` guarda existem. |
| `gravacao-e-fontes` | Fontes em arquivos `.woff2` (todas dentro do pacote, nenhuma pedida ao Google; o `<head>` pré-carrega só a fonte em uso; o primeiro desenho baixa só Averia Sans Libre 400/700 e Averia Libre 700; cache próprio, funcionando sem internet e sem baixar tudo de novo a cada versão) e o aviso fixo de quando o navegador não deixa gravar neste aparelho. |
| `ajuda-contadores-vazios`, `ajuda-teclado-habilidades` | Balões do "?", contadores sem zeros, estados vazios de uma linha, Radar recolhido. |
| `painel-pomodoro-aviso`, `painel-carga-ciclos` | Painel: Pomodoro compacto, aviso de notificações uma vez só, selo de sobrecarga, coluna lateral. |
| `painel-calendario` | Painel: mini calendário do mês no alto da coluna da direita, com ponto nos dias com atividade, tarefa pendente, prazo, conta a pagar ou revisão (cinza nos dias que já passaram). Resumo do dia ao passar o mouse ou focar; clicar (ou Enter) abre a Semana naquele dia; setas, Home, End, PageUp e PageDown andam pelos dias e meses; no celular desce para baixo do Pomodoro. Contraste nos temas claro e escuro. |
| `trilha-dia` | Trilha do dia: gaveta à direita (tela cheia no celular) aberta pelo botão do topo, pelo atalho do Painel no celular ou pelo menu "⋯". Lista, em ordem, as revisões que vencem (com as questões), os hábitos, as habilidades da semana, as tarefas e os compromissos de hoje, com progresso, tempo que falta e o cartão "Próximo passo". Marcar, desfazer, concluir e registrar usam as mesmas ações das outras telas e a gaveta se refaz no lugar (rolagem e foco). "Começar" leva ao Pomodoro. Quando só restam compromissos o cartão diz "Só compromissos" (não "Trilha concluída"). Editar o que entra, estados vazios, Esc, véu, foco que não escapa, contraste nos temas claro e escuro. |
| `ctrlk-atalhos` | Busca geral (Ctrl K) com atalhos de ação rápida: a busca vazia lista `t:` tarefa, `e:` atividade, `g:` gasto, `n:` nota e `q:` questão (botões sob o campo, seta e Enter, letra + Tab completa, clique escreve o prefixo). Cada atalho mostra uma prévia antes de confirmar (Enter ou botão, para o toque): `t:`/`e:` (o antigo `+t`/`+e` continua) com data, hora e duração; `g:` com valor, descrição, data (ontem, dd/mm, dia da semana), categoria sugerida pelo histórico ou pelas palavras, conta ou cartão (Tab troca), parcelas (3x) e formulário preenchido quando falta categoria; `n:` cria na Caixa de entrada com os #marcadores (Enter abre, Ctrl+Enter fica); `q:` acha a questão por prova, ano e número (Enter abre no banco, Shift+Enter treina só ela). Também: a seta + Enter abre o resultado marcado (não o primeiro), a ação "Trilha do dia", área de status para leitor de tela, contraste claro e escuro e o celular (botões em vez de teclas). |
| `menu-lateral` | Menu lateral enxuto: 7 módulos fixos (Painel, Semana, Tarefas, Revisões, Notas, Questões, Vinil), "Mais módulos" com a conta do que está guardado e Ajustes sempre no rodapé (sem rolar, também na barra recolhida e no celular). "Mais módulos" abre um painel ao lado do menu (folha embaixo no celular) com os módulos por grupo; escolher um módulo fecha o painel e o deixa marcado no menu enquanto está aberto; Esc, clique fora, Tab além das pontas, Ctrl K e redimensionar fecham. O alfinete fixa no menu (ordem dos módulos, guardado e mantido ao recarregar); Ajustes › Menu lista os 19 com caixas e "Restaurar o padrão"; tudo fixo tira o botão, nada fixo não tranca ninguém. Ponto e números de Revisões e Notas quando saem do menu, contraste nos dois temas. |
| `superficies-chapadas` | Superfícies chapadas, cor por função e respiro: varre as 20 abas (claro, duas densidades e celular) e confere no estilo computado que nenhuma barra lateral passa de 3px, que cartão e linha usam só borda de 1px (sem sombra; as camadas flutuantes — janela, painel “Mais módulos”, gaveta da Trilha — mantêm a sombra), prioridade da lista de desejos por função (alta laranja, média âmbar, baixa cinza, nunca vermelho), aviso com borda de 1px e barra de 3px, faixa de cor da disciplina em 3px, passar o mouse só escurece a borda, modo compacto com 8px 12px (tarefas e listas) e 12px 14px (notas e documentos) e metadados em 12px com contraste ≥ 4,5 nos dois temas. |
| `abas-unificadas` | Abas num formato só: varre as 20 abas e confere no estilo computado que toda faixa de abas é texto sem pílula, fundo nem moldura, com o sublinhado laranja de 2px embaixo da aba ativa (peso 600); o sublinhado desliza de uma aba para a outra (e vai direto com “movimento reduzido”); vínculos, ícone, sessão de estudo e Vinil têm o mesmo desenho; filtros (Todas, Alta, Média, Baixa) continuam pílulas; Ajustes, com 10 abas, cabe numa linha em 1280px e rola sem cortar nada em 1024px e no celular (esmaecido do lado com mais abas, aba escolhida sempre à vista, rolagem do usuário respeitada); tema escuro. |
| `tema-escuro-quente` | Modo escuro quente: confere no estilo computado os 15 tokens do escuro (fundo #11100F, cartão #1A1816, linha #2B2724, texto #F2EDE8, apoio #B9B0A7…), que todo neutro é quente (vermelho ≥ verde ≥ azul), o contraste (texto ≥ 14:1, apoio ≥ 7:1, cinza discreto ≥ 4,5:1, também no alto contraste) e que o tema claro e o laranja da marca não mudaram; varre as 20 abas, a busca Ctrl K, a Trilha do dia e duas janelas (vínculos e nova tarefa) atrás de fundo, borda ou texto em cinza azulado (só cor de dado, escrita na própria marcação, fica de fora); confere evento, pílula de assunto, estrela, tag, prazo, campo de seleção, mascote e os véus atrás das janelas; a barra do navegador tem a cor do fundo; os widgets web (`w/`) usam a mesma paleta do site. |
| `fontes-duas-vozes` | Fontes em duas vozes: o padrão usa Averia Sans Libre na interface (`--font`) e Averia Libre nos títulos e na leitura das notas (`--font-t`); confere no CSS (tokens, nenhuma pilha de reserva com Poppins, `html[data-sfont]` ajusta as duas vozes, títulos `h1`–`h4` com `--font-t`, documentos `.prn` e `.mfdoc` mantendo a fonte do documento), no primeiro desenho (3 arquivos, menos de 120 KB, 3 pré-cargas, nada de Poppins nem Crimson Pro, nenhum aviso de pré-carga sem uso, nenhum pedido externo) e nas 20 abas (todo título visível em Averia Libre e nenhum texto fora das famílias do site); nota aberta em Averia Libre; a "Serifada" baixa a Crimson Pro do próprio site (normal e itálico); a janela Fontes (5 opções, padrão marcado, amostra em duas vozes, "Igual ao site (Averia)"), cada escolha (atributo, valor guardado, só aquela fonte pré-carregada e baixada depois de recarregar), preferências antigas (`avsans` continua fonte única; vazio ou inválido vira o padrão) e o celular (390 px) sem rolagem lateral. |
| `menu-tarefas-financas`, `menu-tarefas-semana` | Menu "⋯" (Semana, Tarefas, Finanças), teclado e foco, linha de tarefa enxuta. |
| `financas-filtros` | Finanças sem repetição e barras de busca/filtro só quando há itens suficientes. |
| `semana-impressao-grade` | Grade da semana: horas na tela, "N Atividades \| horas" na impressão. |
| `semana-mes` | Semana › Mês (quarta visão, ao lado de Grade, Lista e Dia): o mês numa grade de segunda a domingo (4 a 6 semanas; os dias dos meses vizinhos aparecem apagados), cada dia com atividades, datas, prazos e revisões, e "+N" quando não cabe (o que aparece mais o "+N" confere com o que o site guarda em cada dia). Clicar no dia abre o resumo do dia e "Abrir o dia" leva à visão Dia; as setas do topo trocam de mês (e voltam a ser de semana nas outras visões); teclado (setas, Home, End, PageUp e PageDown com o dia do mês limitado ao fim do mês); a busca da Semana vale no Mês; a escolha fica guardada; no celular as linhas viram barras de cor, sem rolagem lateral; contraste no claro e no escuro. |
| `backlog-nome` | Nome da aba dos assuntos para estudar: uma constante só (`VER_NOME`), uma palavra, "Backlog". Confere a aba de Tarefas ("Backlog (N)" e a lista), a busca Ctrl K, o botão e a seção na janela do evento, a janela "Backlog neste evento" e o aviso de perda de dados; e que "Coisas a ver" não sobra em nenhum lugar do `index.html`. |
| `objetos-locais` | Ajustes › Objetos: o cartão "Onde está cada objeto" (Bolsa-Pasta, Mochila, Mobi-Fiat, Casa e "Sem local"), mudar o lugar pelo cartão e pela linha da lista (menu, teclado, foco depois de mover, uma bolsa não cabe nela mesma, valor inválido ignorado, persiste ao recarregar, vai para a IA) e os sprites (13 arquivos em `sprites/`, no cache do `sw.js`, reconhecidos pelo nome: crachá azul do HMS, notebook, casa e tudo do carro incluídos; mostrados na lista, nos kits, nos objetos avulsos, em "Para levar neste dia" e na lista do evento, cada um com a etiqueta do lugar onde está e o sprite do lugar; contorno claro no escuro; fundo transparente conferido no canvas). Celular 390 e 360 px: uma coluna, sem rolagem lateral, duas linhas por objeto. |
| `objetos-sprite-proprio` | Escolher o sprite de cada objeto (atual ou futuro): o botão do sprite na lista de Ajustes › Objetos abre a janela "Sprite de …" (Automático, os 13 da biblioteca, Sem sprite, ou uma imagem sua), com foco, Esc e teclado. A imagem enviada é tratada no navegador (fundo liso sai, inclusive vãos fechados; "Manter o fundo"; 128 px; encolhe se pesar mais de 40 mil caracteres; avisos para arquivo que não é imagem, imagem quebrada e imagem em branco; vale a última quando se troca de imagem), aparece em todo "O que levar", sobrevive a recarregar (a camada Mídia troca a imagem por `media:ID` no armazenamento local e a devolve ao abrir; sem a mídia no aparelho o objeto mostra o automático e nada quebra), não vai para a IA, valores inválidos são descartados ao carregar os dados e um nome com HTML não executa nada. Escuro (contorno claro) e celular 390 px. |
| `documentos-status` | Documentos sem os quadrados grandes nem o "Recolher": filtros de status (Todos, Iniciar, Em andamento, Finalizado) compactos na barra inicial, com contagem. |
| `favoritos-desejos` | Lista de desejos: importar favoritos da Amazon e do Mercado Livre. O texto do botão da barra de favoritos (uma linha, sem comentários, sem depender do site) roda contra páginas de exemplo em `tests/fixtures/` (itens, preço à vista sem parcelas nem preço riscado, foto, duplicados, links de rastreio); a prévia compara com a lista (novo, já está, já comprado, preço caiu/subiu), importa só o marcado, atualiza preços e desfaz; dados do endereço `#importar=` são validados e limpos na hora; celular e tema escuro. As páginas reais das lojas não podem ser abertas nos testes. |
| `vinil` | Aba Vinil (grupo Execução, depois de Tarefas) com o toca-discos: agulha, giro, trocar de faixa pela posição da agulha, tirar o disco da estante. A música continua ao sair da aba e o disco girando aparece no cabeçalho (tocar nele pausa e mostra o botão que volta para a aba). A conexão com o Spotify (login, estante, player) é simulada, sem conta e sem internet. |
| `despachantes` | Despachante de eventos `ON` e `commit()`. Os ouvintes de `click`, `keydown`, `input` e `change` do `document` entram por um despachante por tipo: no `document` ficam só 4 ouvintes de bolha (mesmo depois de abrir a aba Vinil, que cadastra o seu); os ouvintes rodam na ordem do cadastro, com o `document` como `this`; um que falha não impede o seguinte e o erro continua aparecendo como erro da página; quem entra durante um evento só roda a partir do próximo e quem sai (`ON.off`) deixa de rodar na hora; mouse e teclado de verdade chegam aos ouvintes e um clique num botão `data-a` ainda chama o `ACT`. `commit()` chama as funções na ordem certa nas 4 formas (`commit()`, `'rerender'`, `'closeModal'`, `'closeModal rerender'`), salva antes de fechar a janela (o `Cloud.flush()` do fechamento vem depois do `save`) e redesenha na hora. |
| `modelos` | Modelos de Documentos (botão fixado, Gerenciar, Editar, Excluir) e de Atividades (linha "Modelos:" do formulário): cada família tem os seus nomes de ação, o botão de modelo fixado abre a cópia no Google e o formulário do documento, Excluir apaga da lista certa, e salvar ou apagar um modelo de atividade não faz o seletor "Tipo de atividade" sumir. |
| `padroes-css` | Não abre o navegador: lê o CSS e confere os padrões do visual. Raios, sombras e tempos de transição vêm dos tokens (`--r-*`, `--sh-*`, `--t*`); camadas de `z-index` são as nomeadas (`--z-*`); pontos de quebra só os da lista; o tamanho do texto em px só vem da escala `--fs-N`; as variáveis do tema ficam numa só camada (um `:root`) e as cores fixas repetidas são variáveis `--c-*` (cor que já tem nome não volta escrita à mão; as cores soltas só podem diminuir). Todo token usado existe, e todo degrau declarado é usado. Higiene: toda classe de um seletor existe na marcação ou no JS (ou é montada lá, como `'fx-'+tipo`), todo `@keyframes` e toda variável `--x` declarada são usados, nenhuma declaração fica sobrescrita por outra regra do mesmo seletor mais abaixo, e os números de seletores repetidos, de `!important` e de `style=""` escritos no JS só podem diminuir. No tema escuro, nenhum cinza azulado é escrito no lugar (cor de dado saturada fica de fora) e a paleta fria antiga não volta. |
| `padroes-js` | Não abre o navegador: lê o script do `index.html` e confere os padrões do código. Todo cabeçalho de janela vem de `modalHead()` e todo estado vazio de `emptyState()` (nada escrito à mão); só o objeto `LS` lê e grava no `localStorage` (a única exceção é a leitura do tema no `<head>`, que roda antes do script); todo texto de aviso (`toast`, `toastUndo`, `avisa`) vem do catálogo `MSG` — que é lido e testado: ponto final, sem exclamação, aspas curvas, falha em “Não consegui …”, nenhum texto repetido nem mensagem sem uso. Todo nome de ação (`data-a`) é `entidade-verbo` em minúsculas com hífen (`task-del`, `modal-close`: nunca uma palavra solta nem o verbo na frente), cada nome é definido uma vez só no `ACT` (quem muda uma ação já definida a embrulha), todo `data-a="nome"` escrito no código, no HTML e no CSS e toda chamada `ACT['nome']` apontam para uma ação que existe, e ação nova precisa de quem a dispare (a lista das que já não têm botão só pode diminuir). Nenhum ouvinte de `click`, `keydown`, `input` ou `change` fica ligado direto no `document` ou na `window` (use `ON.click(…)`; só ficam fora os 3 de captura de sempre), nada usa `stopImmediatePropagation` (o `ON` não o respeitaria), `commit()` existe uma vez só, toda chamada usa uma das 4 formas, `commit` e `ON` não são declarados de novo dentro de funções (esconderiam os de verdade), e não sobra `save(); renderMain();` escrito à mão (nem com `rerender()` ou `closeModal()` no meio). |
| `impressao-janela` | Janela de impressão de reserva: espera as fontes (no máximo 2,5 s) antes de imprimir. |
| `focos-areas` | Focos: o "Alinhar ao MedFisher" cria uma área só por nome (antes criava uma por foco, centenas de "Cirurgia", "Obstetrícia" e "Outros" nos botões de área) e a segunda rodada não cria nada. Quem já estava com áreas repetidas tem tudo unificado ao abrir: a primeira área do nome fica, focos, síndromes, vínculos ("toda a subárea" também) e dobras vão para ela, e foco em dobra na mesma subárea vira um só, com os vínculos juntos (fica o que tem mais). Abrir de novo não muda mais nada. Criar área com nome que já existe avisa; área escolhida que deixou de existir volta para "Todas". |
| `focos-icones` | Focos: trocar o ícone das grandes áreas e das subáreas na própria tela. Cada cabeçalho tem o botão "Mudar o ícone de …" (o lápis só aparece ao passar o mouse ou ao focar no computador e fica sempre à vista no toque; clicar no nome continua dobrando a lista) que abre o seletor de ícones e emoji. A área guarda o ícone nela mesma; a subárea, que é só um nome dentro dos focos, guarda em `S.prefs.modIcons["área|módulo"]` e sem escolha segue o nome do módulo (Cardiologia → coração); "Voltar ao padrão" apaga a escolha e escolher o ícone que o nome já dá não guarda nada. O ícone do foco vale mais que o da subárea, que vale mais que o do nome. Ao carregar, só ficam chaves `área|módulo` com ícone da biblioteca ou emoji curto (nome de propriedade do JavaScript, html e número caem) e áreas de mesmo nome que se unificam levam a escolha da subárea junto (a da área que fica vence). Tema claro, escuro e celular (botões à vista, 24 px ou mais, sem rolar para o lado). |
| `slides-aula-laranja` | "Criar slides desta nota" no modelo Aula Laranja (Roboto Condensed nos títulos, Averia no texto), sem escolher matéria. O modelo `slides-templates/aula-laranja.pptx` existe (60 layouts, tema e cores, slide 16:9 de 720 x 405 pt, sem slides) e os quatro modelos de matéria da "Nova apresentação" continuam. A janela não tem mais as matérias, explica as regras e cabe na tela no computador e no celular, sem estilo solto. A conversão (`slAula`): capa com título, categoria e data; roteiro e divisores numerados dos Títulos 1; Título 2 e 3 viram slides de texto com até 3 ideias ✓ (até 5 se curtas), item grande se divide por frase, ";" no fim de cada ideia e "." na última (fora do negrito e do destaque), negrito, itálico e destaque laranja preservados; lista numerada curta vira esquema em etapas com um foco por etapa; tabela do modelo (cabeçalho repetido ao dividir, 7 colunas vira lista); "Pontos-chave" em cartões e referências das notas de rodapé no fim; título que encolhe e corta, capa em 2 linhas, nota vazia avisa e nota grande converte em menos de 1 s. O arquivo: partes e relações do pacote, layout certo de cada slide, só espaço reservado que o layout tem, formas e texto dentro do slide, XML válido com caracteres especiais, primeira linha de cada slide é o título. |

## Alturas de referência (passeio)

O `passeio` compara a altura de cada aba com `referencia-alturas.json` (tema claro, com os dados de exemplo) e aceita
uma diferença de até 15% ou 80 px. É a rede de segurança contra uma tela que "some" (fica quase vazia) ou "explode"
(fica muito mais comprida) sem ninguém perceber.

Quando uma mudança de layout é proposital e o teste reclama de altura, confira as capturas em `saida/passeio/` e rode
`node run.js --atualizar-alturas` para gravar as novas medidas; o arquivo atualizado vai junto no pull request.

## Regra da versão do service worker

O aplicativo guarda uma cópia de si mesmo no aparelho (`sw.js`). Quem já abriu o app só recebe a versão nova se o
número em `const VERSION = 'vNNN'` mudar junto com o código. O `versao-sw` compara com a base:

- no pull request, a base é o branch de destino (`BASE_REF`, que o workflow preenche sozinho);
- num push direto, é o commit anterior;
- no computador, sem `BASE_REF`, é o commit anterior (`HEAD~1`); use `BASE_REF=main node run.js versao-sw` para comparar
  com o `origin/main`.

Mudanças só em `tests/`, `.github/`, `cloudflare-worker/` ou `android/` não pedem versão nova. Fonte **substituída**
(mesmo nome de arquivo, conteúdo diferente) pede também outro nome de cache em `const FONTS = 'rotina-fonts-N'`, porque
esse cache nunca é refeito sozinho; fonte nova (arquivo novo) não pede.

## No GitHub

O workflow "Testes do site" roda em todo pull request e em todo push no `main` que mexa em arquivos do site ou dos
testes. Se algo falhar, abra a execução na aba Actions: o log mostra as linhas `FALHA` com o valor medido e, no fim da
página, o arquivo `testes-saida` guarda as capturas de tela da execução (por 7 dias).

## Escrever um teste novo

Crie `suites/nome-do-teste.js` (o `run.js` pega sozinho) e use os ajudantes de `lib.js`:

```js
const { SITE, abrirNavegador, novaPagina, abrir, resultados } = require('../lib');
const R = resultados('Meu teste');
(async () => {
  const nav = await abrirNavegador();
  const { ctx, pg, erros } = await novaPagina(nav);          // relógio em 23/12/2026, nuvem bloqueada, erros coletados
  await abrir(pg, SITE);                                      // abre, espera a abertura e carrega os dados de exemplo
  await pg.evaluate(() => ACT['tab-go']({ dataset: { v: 'tarefas' } }));
  R.ok('a aba Tarefas abriu', await pg.evaluate(() => UI.tab === 'tarefas'));
  R.ok('sem erro de página', erros.length === 0, erros.join(' | '));
  await ctx.close(); await nav.close();
  R.resumo();                                                 // imprime o resumo e define o código de saída
})().catch((e) => { console.error('FALHA o teste parou com erro:', e); process.exit(1); });
```

Dicas: `novaPagina` já deixa tudo igual em qualquer máquina: relógio, idioma e fuso fixos e a permissão de notificações
como "ainda não decidida" (o Chromium sem tela do GitHub vem com "bloqueada", e aí o convite de avisos do Painel não
aparece); `ok(nome, condição, detalhe)` mostra o `detalhe` quando falha, então ponha ali o valor medido; para testar o
service worker use `novaPagina(nav, { serviceWorkers: 'allow' })` com uma cópia do site servida por `servidor(pasta)`
(veja `suites/gravacao-e-fontes.js`); e cuide para o teste não depender do dia de hoje, só da data fixa.
