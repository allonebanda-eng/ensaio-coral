// Ensaio Coral — monta a tela a partir de:
//   data/musicas.json            (músicas, líder, tom do líder, letra e áudios da música inteira)
//   data/audios-por-trecho.json  (gerado sozinho: áudios cujo nome termina em _ID1, _ID2…)
//   letras/<arquivo>.txt         (letra, com marcadores [ID1], [ID2]… para dividir em trechos)

// Colunas da tabela, na ordem em que aparecem.
// "chave" é o valor usado no campo "naipe".
const NAIPES = [
  { chave: 'tenor',     nome: 'Tenor' },
  { chave: 'contralto', nome: 'Contralto' },
  { chave: 'soprano',   nome: 'Soprano' },
  { chave: 'outras',    nome: 'Outras faixas' }
];

// Elementos da página
const menuMusicas = document.getElementById('menu-musicas');
const areaTons    = document.getElementById('area-tons');
const botoesTons  = document.getElementById('botoes-tons');
const mensagem    = document.getElementById('mensagem');
const tabela      = document.getElementById('tabela');
const linhas      = document.getElementById('linhas');
const infoMusica  = document.getElementById('info-musica');
const areaOriginal   = document.getElementById('area-original');
const playerOriginal = document.getElementById('player-original');

// Cifra -> nome em solfejo (o tom do líder pode ser escrito como "E" ou "Mi")
const SOLFEJO = { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' };

// Estado do app
let musicas = [];            // todas as músicas do JSON
let audiosPorTrecho = {};    // áudios _IDn, agrupados por pasta de música
let musicaAtual = null;
let trechosAtuais = [];      // linhas da tabela da música aberta
let tomAtual = null;         // tom escolhido (null = música sem tons)
let numeroDoPedido = 0;      // evita que uma resposta antiga sobrescreva a tela

// ---------- Início ----------
carregar();

async function carregar() {
  try {
    // "no-cache" garante que o coral veja o conteúdo novo logo após você publicar
    const resposta = await fetch('data/musicas.json', { cache: 'no-cache' });
    if (!resposta.ok) throw new Error('HTTP ' + resposta.status);
    const dados = await resposta.json();
    musicas = dados.musicas || [];
  } catch (erro) {
    mostrarMensagem('Não foi possível carregar as músicas. Se você abriu o arquivo direto no computador, ' +
      'rode "npm start" e acesse http://localhost:3000. (' + erro.message + ')', true);
    return;
  }

  // Índice dos áudios _IDn (se ainda não existir, segue sem ele)
  try {
    const resposta = await fetch('data/audios-por-trecho.json', { cache: 'no-cache' });
    if (resposta.ok) audiosPorTrecho = await resposta.json();
  } catch (erro) {
    audiosPorTrecho = {};
  }

  if (musicas.length === 0) {
    mostrarMensagem('Nenhuma música cadastrada ainda.');
    return;
  }

  // Preenche o menu de músicas
  musicas.forEach((m, i) => {
    const opcao = document.createElement('option');
    opcao.value = m.id;
    // Setlist em ordem: "1. Título (tom) - líder". O campo "menu" do JSON tem o texto sem o número.
    opcao.textContent = (i + 1) + '. ' + (m.menu || m.titulo);
    menuMusicas.appendChild(opcao);
  });

  menuMusicas.addEventListener('change', () => {
    location.hash = menuMusicas.value;   // o evento hashchange cuida do resto
  });
  window.addEventListener('hashchange', escolherMusicaDoLink);

  escolherMusicaDoLink();
}

// Escolhe a música a partir do link (ex.: .../#o-filho-de-deus). Sem link, usa a primeira.
function escolherMusicaDoLink() {
  const id = decodeURIComponent(location.hash.slice(1));
  const musica = musicas.find((m) => m.id === id) || musicas[0];
  menuMusicas.value = musica.id;
  abrirMusica(musica);
}

// ---------- Tom do líder ----------
// Converte "E", "F#" ou "Bb" em { nome: 'Mi', cifra: 'E' }. Se já vier em solfejo, mantém.
function interpretarTom(texto) {
  if (!texto) return null;
  const t = String(texto).trim();
  const m = t.match(/^([A-Ga-g])([#b]?)$/);
  if (m) {
    const letra = m[1].toUpperCase();
    return { nome: SOLFEJO[letra] + m[2], cifra: letra + m[2] };
  }
  const achado = Object.keys(SOLFEJO).find((l) => normalizar(SOLFEJO[l]) === normalizar(t.replace(/[#b]$/, '')));
  return { nome: t, cifra: achado ? achado + (t.match(/[#b]$/) || [''])[0] : '' };
}

// Tira acentos e maiúsculas para comparar "Lá" com "la"
function normalizar(texto) {
  return String(texto).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

// Mostra "Líder: Danilo · Tom do líder: Mi (E)"
function desenharInfo(musica) {
  const tom = interpretarTom(musica.tomLider);
  const partes = [];
  if (musica.lider) partes.push('Líder: <strong></strong>');
  if (tom) partes.push('Tom do líder: <strong></strong>');
  infoMusica.hidden = partes.length === 0;
  if (partes.length === 0) return;

  infoMusica.innerHTML = partes.join(' · ');
  const negritos = infoMusica.querySelectorAll('strong');
  let i = 0;
  if (musica.lider) negritos[i++].textContent = musica.lider;
  if (tom) negritos[i].textContent = tom.cifra && tom.cifra !== tom.nome ? tom.nome + ' (' + tom.cifra + ')' : tom.nome;
}

// Procura, entre os tons dos áudios, o que corresponde ao tom do líder
function acharTomDoLider(musica, tons) {
  const tom = interpretarTom(musica.tomLider);
  if (!tom) return null;
  return tons.find((t) => normalizar(t) === normalizar(tom.nome)) || null;
}

// ---------- Música: letra, trechos e tons ----------
async function abrirMusica(musica) {
  const meuPedido = ++numeroDoPedido;
  musicaAtual = musica;
  document.title = musica.titulo + ' — Ensaio Coral';
  desenharInfo(musica);

  const texto = await lerLetra(musica);
  if (meuPedido !== numeroDoPedido) return;   // o usuário já trocou de música

  trechosAtuais = montarTrechos(musica, texto);

  // Ao abrir uma música, começa no tom do líder (se existir nos áudios)
  const tons = listarTons(trechosAtuais);
  tomAtual = acharTomDoLider(musica, tons) || (tons.length > 0 ? tons[0] : null);

  desenharTons(tons);
  desenharOriginal(musica);
  desenharTabela();
}

// Player(s) da versão original, no topo (arquivos *_original e áudios com naipe "original")
function desenharOriginal(musica) {
  const lista = (musica.audios || []).concat(audiosPorTrecho[musica.id] || [])
    .filter((a) => a.naipe === 'original');
  playerOriginal.innerHTML = '';
  areaOriginal.hidden = lista.length === 0;
  lista.forEach((info) => {
    const audio = document.createElement('audio');
    audio.controls = true;
    audio.preload = 'none';
    audio.src = info.arquivo;
    if (lista.length > 1 && info.rotulo) {
      const r = document.createElement('span');
      r.className = 'rotulo';
      r.textContent = info.rotulo;
      playerOriginal.appendChild(r);
    }
    playerOriginal.appendChild(audio);
  });
}

// Lê a letra: de um arquivo .txt ("letraArquivo") ou do próprio JSON ("letra")
async function lerLetra(musica) {
  if (musica.letraArquivo) {
    try {
      const resposta = await fetch(encodeURI(musica.letraArquivo), { cache: 'no-cache' });
      if (resposta.ok) return await resposta.text();
    } catch (erro) { /* cai no retorno vazio abaixo */ }
    return '';
  }
  if (Array.isArray(musica.letra)) return musica.letra.join('\n');
  return musica.letra || '';
}

// Divide a letra nos marcadores [ID1], [ID2]… (cada marcador sozinho numa linha)
function dividirPorMarcadores(texto) {
  const blocos = [];
  let atual = null;
  texto.split(/\r?\n/).forEach((linha) => {
    // Linha só com marcadores: "[ID1]" ou vários juntos, como "[ID1] e [ID2]" (aceita e , + &)
    const ids = [...linha.matchAll(/\[\s*ID\s*(\d+)\s*\]/gi)].map((m) => Number(m[1]));
    const resto = linha.replace(/\[\s*ID\s*\d+\s*\]/gi, '').replace(/[\s,;+&]|\be\b/gi, '');
    if (ids.length > 0 && resto === '') {
      atual = { ids: ids, linhas: [] };
      blocos.push(atual);
    } else if (atual) {
      // Qualquer texto entre [colchetes] é só anotação sua: nunca vai para o site
      const limpa = linha.replace(/\[[^\]]*\]/g, '').replace(/[ \t]+$/, '');
      if (limpa.trim() === '' && linha.trim() !== '') return;   // linha que só tinha anotação some
      atual.linhas.push(limpa);
    }
  });
  return blocos.map((b) => ({ ids: b.ids, letra: b.linhas.join('\n').trim() }));
}

// Monta as linhas da tabela: { id, letra, audios, aviso?, rotulo? }
function montarTrechos(musica, texto) {
  const semOriginal = (a) => a.naipe !== 'original';           // o original vai para o topo
  const inteiros = (musica.audios || []).filter(semOriginal);  // áudios da música inteira
  const indexados = (audiosPorTrecho[musica.id] || []).filter(semOriginal);  // áudios _IDn
  const blocos = dividirPorMarcadores(texto);

  // Letra sem marcadores: um bloco só, com todos os áudios
  if (blocos.length === 0) {
    return [{ id: 1, letra: texto.trim(), audios: inteiros.concat(indexados) }];
  }

  const resultado = [];
  blocos.forEach((bloco) => {
    resultado.push({
      id: bloco.ids.join(' e '),     // "1" ou "1 e 2"
      multi: bloco.ids.length > 1,
      letra: bloco.letra,
      audios: indexados.filter((a) => bloco.ids.includes(a.trecho))
    });
  });

  // Áudios com _IDn que não têm [IDn] na letra: mostra para você perceber o erro de digitação
  const idsDaLetra = blocos.reduce((todos, b) => todos.concat(b.ids), []);
  const idsSoNosAudios = [...new Set(indexados.map((a) => a.trecho))].filter((id) => !idsDaLetra.includes(id));
  idsSoNosAudios.sort((a, b) => a - b).forEach((id) => {
    resultado.push({
      id: id,
      letra: '',
      aviso: 'Não há [ID' + id + '] na letra desta música',
      audios: indexados.filter((a) => a.trecho === id)
    });
  });

  return resultado;
}

// Descobre os tons existentes olhando todos os áudios de todas as linhas
function listarTons(trechos) {
  const tons = [];
  trechos.forEach((trecho) => {
    trecho.audios.forEach((audio) => {
      if (audio.tom && !tons.includes(audio.tom)) tons.push(audio.tom);
    });
  });
  return tons;
}

function desenharTons(tons) {
  botoesTons.innerHTML = '';
  // Só mostra o seletor se existir algum tom
  areaTons.hidden = tons.length === 0;

  tons.forEach((tom) => {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'botao-tom' + (tom === tomAtual ? ' ativo' : '');
    botao.textContent = tom;
    if (tom === acharTomDoLider(musicaAtual, tons)) {
      const estrela = document.createElement('span');
      estrela.className = 'estrela';
      estrela.textContent = '★';
      estrela.title = 'Tom do líder';
      botao.appendChild(estrela);
    }
    botao.setAttribute('aria-pressed', tom === tomAtual);
    botao.addEventListener('click', () => {
      tomAtual = tom;
      desenharTons(tons);
      desenharTabela();
    });
    botoesTons.appendChild(botao);
  });
}

// ---------- Tabela de trechos ----------
function desenharTabela() {
  pararTodosOsAudios();
  linhas.innerHTML = '';

  trechosAtuais.forEach((trecho) => {
    const linha = document.createElement('div');
    linha.className = 'linha';

    // ID do trecho (vazio na linha "Música inteira")
    const colId = document.createElement('div');
    colId.className = 'col-id' + (trecho.multi ? ' multi' : '');
    colId.textContent = trecho.id;
    linha.appendChild(colId);

    // Letra, ou um aviso quando não há letra
    const colLetra = document.createElement('div');
    colLetra.className = 'col-letra';
    if (trecho.letra) {
      colLetra.textContent = trecho.letra;
    } else {
      colLetra.textContent = trecho.rotulo || trecho.aviso || 'Letra ainda não cadastrada';
      colLetra.classList.add('sem-letra');
    }
    linha.appendChild(colLetra);

    // Áudios do tom escolhido. Áudio sem "tom" aparece em todos os tons.
    const audiosVisiveis = trecho.audios.filter((a) => !a.tom || a.tom === tomAtual);

    NAIPES.forEach((naipe) => {
      const doNaipe = audiosVisiveis.filter((a) => (a.naipe || 'outras') === naipe.chave);
      linha.appendChild(criarCelula(naipe, doNaipe));
    });

    linhas.appendChild(linha);
  });

  mensagem.hidden = true;
  tabela.hidden = false;
}

// Cria a célula de um naipe com um player para cada áudio
function criarCelula(naipe, audios) {
  // Áudio mais recente (data no nome do arquivo) sempre em cima; sem data fica por último
  audios = audios.slice().sort((a, b) => (b.ordem || 0) - (a.ordem || 0));
  const algumRotulo = audios.some((a) => a.rotulo);
  const celula = document.createElement('div');
  celula.className = 'celula ' + naipe.chave + (audios.length === 0 ? ' vazia' : '');
  celula.dataset.label = naipe.nome;

  audios.forEach((info, i) => {
    const bloco = document.createElement('div');
    bloco.className = 'player';

    // Rótulo: o que está no JSON; em "Outras faixas" é sempre mostrado;
    // se houver mais de um áudio na célula, numera para diferenciar.
    let rotulo = info.rotulo;
    if (!rotulo && naipe.chave === 'outras') rotulo = 'Faixa extra';
    if (!rotulo && audios.length > 1 && !algumRotulo) rotulo = 'Áudio ' + (i + 1);
    if (rotulo) {
      const texto = document.createElement('span');
      texto.className = 'rotulo';
      texto.textContent = rotulo;
      bloco.appendChild(texto);
    }

    const audio = document.createElement('audio');
    audio.controls = true;
    audio.preload = 'none';          // só baixa quando a pessoa aperta play
    audio.src = info.arquivo;
    bloco.appendChild(audio);

    celula.appendChild(bloco);
  });

  return celula;
}

// ---------- Um áudio por vez ----------
// O evento "play" não "sobe" na página, por isso escutamos na fase de captura (true).
document.addEventListener('play', (evento) => {
  if (evento.target.tagName !== 'AUDIO') return;
  document.querySelectorAll('audio').forEach((outro) => {
    if (outro !== evento.target) outro.pause();
  });
}, true);

function pararTodosOsAudios() {
  document.querySelectorAll('audio').forEach((a) => a.pause());
}

// ---------- Mensagens ----------
function mostrarMensagem(texto, ehErro) {
  mensagem.textContent = texto;
  mensagem.className = 'mensagem' + (ehErro ? ' erro' : '');
  mensagem.hidden = false;
}
