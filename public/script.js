// Ensaio Coral — monta a tela a partir do arquivo data/musicas.json

// Colunas da tabela, na ordem em que aparecem.
// "chave" é o valor usado no campo "naipe" do musicas.json.
const NAIPES = [
  { chave: 'tenor',     nome: 'Tenor' },
  { chave: 'contralto', nome: 'Contralto' },
  { chave: 'soprano',   nome: 'Soprano' },
  { chave: 'outras',    nome: 'Outras faixas' },
  { chave: 'original',  nome: 'Original' }
];

// Elementos da página
const menuMusicas = document.getElementById('menu-musicas');
const areaTons    = document.getElementById('area-tons');
const botoesTons  = document.getElementById('botoes-tons');
const mensagem    = document.getElementById('mensagem');
const tabela      = document.getElementById('tabela');
const linhas      = document.getElementById('linhas');
const infoMusica  = document.getElementById('info-musica');

// Cifra -> nome em solfejo (o tom do líder pode ser escrito como "E" ou "Mi")
const SOLFEJO = { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' };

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
  return String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

// Estado do app
let musicas = [];      // todas as músicas do JSON
let musicaAtual = null;
let tomAtual = null;   // tom escolhido (null = música sem tons)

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

  if (musicas.length === 0) {
    mostrarMensagem('Nenhuma música cadastrada ainda.');
    return;
  }

  // Preenche o menu de músicas
  musicas.forEach((m) => {
    const opcao = document.createElement('option');
    opcao.value = m.id;
    opcao.textContent = m.titulo;
    menuMusicas.appendChild(opcao);
  });

  menuMusicas.addEventListener('change', () => {
    location.hash = menuMusicas.value;   // o evento hashchange cuida do resto
  });
  window.addEventListener('hashchange', escolherMusicaDoLink);

  escolherMusicaDoLink();
}

// Escolhe a música a partir do link (ex.: .../#exemplo). Sem link, usa a primeira.
function escolherMusicaDoLink() {
  const id = decodeURIComponent(location.hash.slice(1));
  const musica = musicas.find((m) => m.id === id) || musicas[0];
  menuMusicas.value = musica.id;
  abrirMusica(musica);
}

// ---------- Música e tons ----------
function abrirMusica(musica) {
  musicaAtual = musica;
  document.title = musica.titulo + ' — Ensaio Coral';

  const tons = listarTons(musica);
  // Ao abrir uma música, começa no tom do líder (se existir nos áudios)
  const tomDoLider = acharTomDoLider(musica, tons);
  tomAtual = tomDoLider || (tons.length > 0 ? tons[0] : null);

  desenharInfo(musica);
  desenharTons(tons);
  desenharTabela();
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

// Descobre os tons existentes olhando todos os áudios da música
function listarTons(musica) {
  const tons = [];
  musica.trechos.forEach((trecho) => {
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

  musicaAtual.trechos.forEach((trecho) => {
    const linha = document.createElement('div');
    linha.className = 'linha';

    // ID do trecho
    const colId = document.createElement('div');
    colId.className = 'col-id';
    colId.textContent = trecho.id;
    linha.appendChild(colId);

    // Letra (aceita lista de linhas ou texto simples)
    const colLetra = document.createElement('div');
    colLetra.className = 'col-letra';
    const textoLetra = Array.isArray(trecho.letra) ? trecho.letra.join('\n') : (trecho.letra || '');
    if (textoLetra.trim()) {
      colLetra.textContent = textoLetra;
    } else if (trecho.letraArquivo) {
      carregarLetra(colLetra, trecho.letraArquivo);   // letra num arquivo .txt separado
    } else {
      marcarSemLetra(colLetra);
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

// Lê a letra de um arquivo de texto (ex.: letras/o-filho-de-deus.txt)
function carregarLetra(elemento, caminho) {
  elemento.textContent = 'Carregando letra…';
  elemento.classList.add('sem-letra');
  fetch(encodeURI(caminho), { cache: 'no-cache' })   // encodeURI: aceita espaços e acentos no nome
    .then((resposta) => {
      if (!resposta.ok) throw new Error('HTTP ' + resposta.status);
      return resposta.text();
    })
    .then((texto) => {
      if (!texto.trim()) throw new Error('vazio');
      elemento.classList.remove('sem-letra');
      elemento.textContent = texto.trim();
    })
    .catch(() => marcarSemLetra(elemento));
}

function marcarSemLetra(elemento) {
  elemento.textContent = 'Letra ainda não cadastrada';
  elemento.classList.add('sem-letra');
}

// Cria a célula de um naipe com um player para cada áudio
function criarCelula(naipe, audios) {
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
    if (!rotulo && audios.length > 1) rotulo = 'Áudio ' + (i + 1);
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
