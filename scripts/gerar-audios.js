// Lê as pastas public/audio/<musica>/ e gera public/data/audios-por-trecho.json.
// Entram arquivos cujo nome termina com _ID<número> (um trecho) ou _original (a versão original), por exemplo:
//   "Tenor (Lá)_ID1.mp3"   "Soprano Mi_ID2.mp3"   "Uníssono_ID3.m4a"
// Do nome, o script descobre o naipe, o tom (se houver) e o número do trecho.
// Roda sozinho na publicação do GitHub; no seu computador: npm run gerar
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..', 'public');
const PASTA_AUDIO = path.join(RAIZ, 'audio');
const SAIDA = path.join(RAIZ, 'data', 'audios-por-trecho.json');
const EXTENSOES = /\.(mp3|m4a|wav|ogg|aac|opus)$/i;

const TONS = { do: 'Dó', re: 'Ré', mi: 'Mi', fa: 'Fá', sol: 'Sol', la: 'Lá', si: 'Si' };

// Tira acentos e deixa em minúsculas, para comparar "Lá" com "la"
function simplificar(texto) {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

// Descobre naipe, tom, trecho e rótulo a partir do nome do arquivo
function interpretar(nomeArquivo) {
  const base = nomeArquivo.replace(EXTENSOES, '');

  // Versão original da música: nome termina em _original (vale para a música inteira)
  const achouOriginal = base.match(/[\s_-]*original\s*$/i);
  if (achouOriginal) {
    const semId = base.slice(0, achouOriginal.index).trim();
    return { naipe: 'original', tom: '', trecho: 0, rotulo: '', semId };
  }

  const achouId = base.match(/[\s_-]*ID\s*(\d+)\s*$/i);
  if (!achouId) return null;                       // sem _IDn no final: ignora

  const trecho = Number(achouId[1]);
  const semId = base.slice(0, achouId.index).trim();
  const n = simplificar(semId).replace(/_/g, ' ');

  // Naipe
  const naipesCitados = ['tenor', 'contralto', 'soprano'].filter((k) => n.includes(k));
  let naipe;
  let rotulo = '';
  if (naipesCitados.length > 1) {
    naipe = 'outras';
    rotulo = naipesCitados.map((k) => k[0].toUpperCase() + k.slice(1)).join(' + ');
  } else if (naipesCitados.length === 1) {
    naipe = naipesCitados[0];
  } else if (n.includes('unissono')) {
    naipe = 'outras'; rotulo = 'Uníssono';
  } else if (/\btodos\b/.test(n)) {
    naipe = 'outras'; rotulo = 'Todos';
  } else if (n.includes('original')) {
    naipe = 'original';
  } else {
    naipe = 'outras'; rotulo = semId;               // qualquer outro nome vira "Outras faixas"
  }

  // Tom (opcional): Dó, Ré, Mi, Fá, Sol, Lá, Si, com # ou b. Sem tom = aparece em todos os tons.
  let tom = '';
  const achouTom = n.match(/\b(do|re|mi|fa|sol|la|si)([#b])?(?![a-z0-9])/);
  if (achouTom) tom = TONS[achouTom[1]] + (achouTom[2] || '');

  // Data da gravação (opcional), usada para deixar o áudio mais recente em cima:
  //   "ensaio-1412" = ensaio de 14/12 (também mostra o rótulo "ensaio 14/12" acima do player)
  //   qualquer outro DDMM no nome (ex.: "mi-1508") só ordena, sem rótulo novo
  let ordem = 0;
  let ensaio = false;
  const achouEnsaio = n.match(/ensaio[\s-]*(0[1-9]|[12]\d|3[01])(0[1-9]|1[0-2])(?!\d)/);
  const achouData = n.match(/(?<!\d)(0[1-9]|[12]\d|3[01])(0[1-9]|1[0-2])(?!\d)/);
  if (achouEnsaio) {
    ensaio = true;
    ordem = Number(achouEnsaio[2]) * 100 + Number(achouEnsaio[1]);
    const dataTexto = `ensaio ${achouEnsaio[1]}/${achouEnsaio[2]}`;
    rotulo = rotulo ? `${rotulo} · ${dataTexto}` : dataTexto;
  } else if (achouData) {
    ordem = Number(achouData[2]) * 100 + Number(achouData[1]);
  }

  return { naipe, tom, trecho, rotulo, semId, ordem, ensaio };
}

const resultado = {};
let total = 0;
let ignorados = 0;

if (fs.existsSync(PASTA_AUDIO)) {
  for (const pasta of fs.readdirSync(PASTA_AUDIO, { withFileTypes: true })) {
    if (!pasta.isDirectory()) continue;
    const arquivos = fs.readdirSync(path.join(PASTA_AUDIO, pasta.name)).filter((f) => EXTENSOES.test(f)).sort();
    const itens = [];
    for (const arquivo of arquivos) {
      const info = interpretar(arquivo);
      if (!info) { ignorados++; continue; }
      itens.push({ ...info, arquivo });
    }

    // Vários áudios no mesmo naipe/tom/trecho? Usa o nome do arquivo como rótulo para diferenciar.
    const contagem = {};
    const vistos = {};
    itens.forEach((i) => { const k = [i.naipe, i.tom, i.trecho, i.rotulo].join('|'); contagem[k] = (contagem[k] || 0) + 1; });

    resultado[pasta.name] = itens
      .map((i) => {
        const k = [i.naipe, i.tom, i.trecho, i.rotulo].join('|');
        const item = { trecho: i.trecho, naipe: i.naipe };
        if (i.tom) item.tom = i.tom;
        let rotulo = i.rotulo;
        if (contagem[k] > 1) {
          // dois ou mais no mesmo lugar: "ensaio 14/12 (1)", "(2)"…; os demais usam o nome do arquivo
          vistos[k] = (vistos[k] || 0) + 1;
          rotulo = i.ensaio ? `${i.rotulo} (${vistos[k]})` : i.semId;
        }
        if (rotulo) item.rotulo = rotulo;
        if (i.ordem) item.ordem = i.ordem;
        item.arquivo = 'audio/' + encodeURIComponent(pasta.name) + '/' + encodeURIComponent(i.arquivo);
        return item;
      })
      .sort((a, b) => a.trecho - b.trecho);
    total += itens.length;
  }
}

fs.mkdirSync(path.dirname(SAIDA), { recursive: true });
fs.writeFileSync(SAIDA, JSON.stringify(resultado, null, 2));
console.log(`Áudios por trecho: ${total} arquivo(s) com _ID indexado(s); ${ignorados} sem _ID (usados só se estiverem no musicas.json).`);
