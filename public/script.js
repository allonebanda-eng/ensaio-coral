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
  // Mantém o tom escolhido se a nova música também tiver esse tom
  if (!tons.includes(tomAtual)) tomAtual = tons.length > 0 ? tons[0] : null;

  desenharTons(tons);
  desenharTabela();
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
    colLetra.textContent = Array.isArray(trecho.letra) ? trecho.letra.join('\n') : trecho.letra;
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
