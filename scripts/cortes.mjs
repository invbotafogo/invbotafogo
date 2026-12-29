/**
 * Adiciona ou remove um corte do bloco "Últimos cortes" da página inicial.
 *
 *   node scripts/cortes.mjs adicionar <link do Reel> <pasta da branch data>
 *   node scripts/cortes.mjs remover   <link do Reel> <pasta da branch data>
 *
 * Roda no workflow cortes.yml, disparado pelo formulário "Adicionar ou remover
 * corte" do GitHub Actions. Mexe no cortes.json e nas capas em cortes/ dentro
 * da pasta da branch `data`; o workflow faz o commit.
 *
 * A capa e a legenda vêm da página pública de incorporação do Reel
 * (instagram.com/reel/<código>/embed/captioned/), que abre sem login. A capa
 * é baixada porque o endereço de imagem do Instagram expira em poucos dias.
 * Se o Instagram não entregar a capa, o corte entra mesmo assim, sem foto, e
 * o site mostra um card sem imagem.
 */
import { chromium } from 'playwright';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Quantos cortes ficam guardados. O site mostra os QUANTIDADE_CORTES primeiros. */
const LIMITE = 12;

const [acao, link, pastaData] = process.argv.slice(2);

function falhar(mensagem) {
  console.error(`::error::${mensagem}`);
  process.exit(1);
}

if (!['adicionar', 'remover'].includes(acao) || !link || !pastaData) {
  falhar('Uso: node scripts/cortes.mjs adicionar|remover <link do Reel> <pasta da branch data>');
}

/* Aceita o link do jeito que o Instagram copia: com ?igsh=, ?jplx=, /reels/, /p/… */
const codigo = link.trim().match(/instagram\.com\/(?:[\w.]+\/)?(?:reels?|p)\/([\w-]+)/i)?.[1];
if (!codigo) falhar(`Não reconheci um link de Reel em "${link}".`);

const arquivoJson = join(pastaData, 'cortes.json');
const pastaCapas = join(pastaData, 'cortes');
const dados = existsSync(arquivoJson)
  ? JSON.parse(readFileSync(arquivoJson, 'utf8'))
  : { cortes: [] };
const outros = (dados.cortes ?? []).filter((c) => c.id !== codigo);

/**
 * Quando o Reel foi postado, tirado do próprio código do link: o código é o
 * número do post em base 64, e os bits altos desse número são os
 * milissegundos desde 2011-08-24 (o início da contagem do Instagram).
 * Não precisa perguntar nada ao Instagram.
 */
const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const INICIO_INSTAGRAM_MS = 1314220021721n;

function dataDoCodigo(cod) {
  let numero = 0n;
  for (const letra of cod) {
    const valor = ALFABETO.indexOf(letra);
    if (valor < 0) return null;
    numero = numero * 64n + BigInt(valor);
  }
  const data = new Date(Number((numero >> 23n) + INICIO_INSTAGRAM_MS));
  /* Data fora do razoável: código estranho, melhor não inventar. */
  return data.getFullYear() >= 2011 && data <= new Date(Date.now() + 86_400_000)
    ? data.toISOString()
    : null;
}

/**
 * O título do card: o primeiro parágrafo da legenda que não seja o convite
 * fixo ("Esse vídeo falou com você? Te esperamos no culto…") nem só hashtags.
 */
function tituloDaLegenda(legenda) {
  const paragrafos = legenda.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const util = paragrafos.find(
    (p) => !/falou com voc[êe]|te esperamos/i.test(p) && !/^(#[\p{L}\p{N}_]+\s*)+$/u.test(p),
  );
  return (util ?? paragrafos[0] ?? '')
    .replace(/(^|\s)#[\p{L}\p{N}_]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function lerReel() {
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 540, height: 960 } });
    await pagina.goto(`https://www.instagram.com/reel/${codigo}/embed/captioned/`, {
      waitUntil: 'networkidle',
      timeout: 60_000,
    });

    const legenda = await pagina
      .$eval('.Caption', (el) => {
        const copia = el.cloneNode(true);
        copia.querySelectorAll('.CaptionUsername, .CaptionComments').forEach((n) => n.remove());
        copia.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
        return copia.textContent.trim();
      })
      .catch(() => '');

    let capa = null;
    const src = await pagina
      .$eval('img.EmbeddedMediaImage', (img) => img.currentSrc || img.src)
      .catch(() => null);
    if (src) {
      const resposta = await pagina.request.get(src);
      if (resposta.ok()) {
        mkdirSync(pastaCapas, { recursive: true });
        writeFileSync(join(pastaCapas, `${codigo}.jpg`), await resposta.body());
        capa = `cortes/${codigo}.jpg`;
      }
    }
    return { legenda, capa };
  } finally {
    await navegador.close();
  }
}

if (acao === 'remover') {
  if (outros.length === (dados.cortes ?? []).length) {
    console.log(`O corte ${codigo} não estava na lista — nada a remover.`);
  } else {
    console.log(`Corte ${codigo} removido.`);
  }
  dados.cortes = outros;
} else {
  const { legenda, capa } = await lerReel();
  if (!legenda && !capa) {
    falhar('O Instagram não mostrou esse Reel. Confira se o link está certo e se o post é público.');
  }
  if (!capa) console.log('::warning::Não consegui baixar a capa — o corte entra sem foto.');

  const novo = {
    id: codigo,
    titulo: tituloDaLegenda(legenda),
    legenda,
    link: `https://www.instagram.com/reel/${codigo}/`,
    capa,
    publicadoEm: dataDoCodigo(codigo) ?? new Date().toISOString(),
  };
  dados.cortes = [novo, ...outros];
  console.log(`Corte adicionado: ${novo.titulo || codigo}`);
}

/*
 * Do post mais novo para o mais antigo, pela data de postagem no Instagram —
 * não pela ordem em que foram adicionados. A data é recalculada em todos,
 * o que também corrige cortes antigos que guardavam o dia do cadastro.
 */
for (const corte of dados.cortes) {
  corte.publicadoEm = dataDoCodigo(corte.id) ?? corte.publicadoEm;
}
dados.cortes.sort((a, b) => String(b.publicadoEm).localeCompare(String(a.publicadoEm)));

/* Passou do limite: os mais antigos saem, com as capas. */
for (const velho of dados.cortes.slice(LIMITE)) {
  rmSync(join(pastaData, `cortes/${velho.id}.jpg`), { force: true });
}
dados.cortes = dados.cortes.slice(0, LIMITE);
if (acao === 'remover') rmSync(join(pastaCapas, `${codigo}.jpg`), { force: true });

writeFileSync(arquivoJson, `${JSON.stringify(dados, null, 2)}\n`);
