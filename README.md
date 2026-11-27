# 🎼 Ensaio Coral

Site para ensaios de coral: mostra a letra de cada música dividida em trechos (com ID) e, ao lado de cada trecho, os áudios de Tenor, Contralto, Soprano, Outras faixas e Original.

## Testar no seu computador

Precisa do [Node.js](https://nodejs.org) (versão 18 ou mais nova).

```bash
npm install
npm start
```

Abra http://localhost:3000

> Não abra o `index.html` com duplo clique: o navegador bloqueia a leitura do `musicas.json`. Use sempre o `npm start`.

## Como cadastrar uma música nova

1. **Converta os áudios** para `.mp3` ou `.m4a` (veja abaixo).
2. Crie uma pasta em `public/audio/` com o nome da música, por exemplo `public/audio/cantai/`, e coloque os arquivos lá. Sugestão de nomes: `01-tenor-la.mp3`, `01-soprano-mi.mp3`.
3. Abra `public/data/musicas.json` e adicione a música (modelo abaixo).
4. Dê commit e push. O site atualiza sozinho em alguns minutos.

### Modelo do `musicas.json`

```json
{
  "musicas": [
    {
      "id": "cantai",
      "titulo": "Cantai que o Salvador Chegou",
      "trechos": [
        {
          "id": 1,
          "letra": ["Primeira linha do trecho", "Segunda linha do trecho"],
          "audios": [
            { "naipe": "tenor",     "tom": "Lá", "arquivo": "audio/cantai/01-tenor-la.mp3" },
            { "naipe": "contralto", "tom": "Lá", "arquivo": "audio/cantai/01-contralto-la.mp3" },
            { "naipe": "soprano",   "tom": "Lá", "arquivo": "audio/cantai/01-soprano-la.mp3" },
            { "naipe": "outras",    "tom": "Lá", "rotulo": "Contralto + Soprano", "arquivo": "audio/cantai/01-cs-la.mp3" },
            { "naipe": "original",  "arquivo": "audio/cantai/01-original.mp3" }
          ]
        }
      ]
    }
  ]
}
```

Regras:

- **`naipe`** pode ser `tenor`, `contralto`, `soprano`, `outras` ou `original`.
- **`tom`** é opcional. Os botões de tom aparecem sozinhos a partir dos tons que você usar (Lá, Mi, Ré…). Um áudio **sem** `tom` (como a faixa Original) aparece em todos os tons. Se nenhum áudio da música tiver tom, o seletor some.
- **`rotulo`** é o texto pequeno acima do player. Use em `outras` (ex.: "Uníssono", "Contralto + Soprano"). Para ter mais de um áudio na mesma célula, basta repetir o `naipe` com outro `arquivo` (e, se quiser, um `rotulo`).
- **`letra`** é uma lista; cada item é uma linha do trecho.
- Cuidado com vírgulas: entre itens vai vírgula, depois do último não. Se o site mostrar "Não foi possível carregar", cole o JSON em https://jsonlint.com para achar o erro.

> A pasta `public/audio/exemplo` e as duas músicas de exemplo do `musicas.json` são só para teste. Apague-as quando cadastrar as suas.

## Converter os áudios do iPhone (.qta) e reduzir o tamanho

Os arquivos `.qta` não tocam na maioria dos navegadores. O `.m4a` toca, mas converter para MP3 mono deixa tudo pequeno (cerca de 0,5 MB por minuto), o que importa porque o GitHub recomenda manter o repositório abaixo de 1 GB.

Instale o [ffmpeg](https://ffmpeg.org/download.html) e rode, na pasta dos áudios.

Um arquivo:

```bash
ffmpeg -i "Tenor | Cantai (Lá).qta" -vn -ac 1 -b:a 96k 01-tenor-la.mp3
```

Todos os `.qta` da pasta, no PowerShell (Windows):

```powershell
Get-ChildItem *.qta | ForEach-Object { ffmpeg -i $_.FullName -vn -ac 1 -b:a 96k ($_.BaseName + ".mp3") }
```

## Publicar no GitHub Pages

1. Crie um repositório no GitHub e envie estes arquivos (branch `main`).
2. No repositório: **Settings → Pages → Build and deployment → Source: GitHub Actions** (só na primeira vez).
3. A aba **Actions** mostra a publicação rodando. Ao terminar, o endereço aparece em Settings → Pages (algo como `https://seu-usuario.github.io/ensaio-coral/`).

Repositório gratuito é público: quem tiver o link do repositório ou do site consegue acessar os áudios.

## Estrutura

```
package.json                 dependências (só o Express, para teste local)
server.js                    servidor local de teste
.github/workflows/pages.yml  publicação automática
public/                      o site em si
  index.html  style.css  script.js
  data/musicas.json          músicas, letras, IDs e áudios
  audio/                     arquivos de áudio
```
