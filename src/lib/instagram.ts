/**
 * Consome o cortes.json gerado pelo workflow atualizar-cortes.yml na branch
 * `data`. O workflow busca os Reels do Instagram da igreja que têm a hashtag
 * #palavradedeus e guarda a capa de cada um ao lado do JSON, porque os links
 * de imagem do Instagram expiram em poucos dias.
 */

const DATA_RAW_BASE = 'https://raw.githubusercontent.com/invbotafogo/invbotafogo/refs/heads/data';

export const CORTES_JSON_URL = `${DATA_RAW_BASE}/cortes.json`;

/** Quantos cortes aparecem na página inicial. */
export const QUANTIDADE_CORTES = 4;

export interface Corte {
  id: string;
  /** Primeira frase da legenda, sem hashtags. */
  titulo: string;
  /** Endereço do Reel no Instagram. */
  link: string;
  /** Capa vertical do Reel, servida pela branch `data`. */
  capa: string;
  publicadoEm: string | null;
}

interface CorteBruto {
  id?: string;
  legenda?: string;
  link?: string;
  capa?: string;
  publicadoEm?: string;
}

/**
 * "Deus não desiste de você ✨ #palavradedeus #fé" → "Deus não desiste de você ✨".
 * Fica só a primeira linha, sem hashtags nem menções soltas no fim.
 */
export function tituloDaLegenda(legenda: string): string {
  const primeiraLinha = legenda.split('\n').find((linha) => linha.trim()) ?? '';
  return primeiraLinha
    .replace(/(^|\s)#[\p{L}\p{N}_]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseCortes(data: unknown): Corte[] {
  const lista = (data as { cortes?: CorteBruto[] })?.cortes;
  if (!Array.isArray(lista)) return [];

  return lista
    .filter((c) => c?.id && c.link && c.capa)
    .map((c) => ({
      id: c.id!,
      titulo: tituloDaLegenda(c.legenda ?? ''),
      link: c.link!,
      capa: /^https?:\/\//.test(c.capa!) ? c.capa! : `${DATA_RAW_BASE}/${c.capa}`,
      publicadoEm: c.publicadoEm ?? null,
    }))
    .slice(0, QUANTIDADE_CORTES);
}

export async function fetchCortes(signal?: AbortSignal): Promise<Corte[]> {
  const response = await fetch(CORTES_JSON_URL, { signal });
  if (!response.ok) {
    throw new Error(`Erro ao carregar cortes: HTTP ${response.status}`);
  }
  return parseCortes(await response.json());
}
