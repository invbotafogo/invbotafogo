/**
 * Consome o cortes.json da branch `data`, mantido pelo workflow cortes.yml:
 * no GitHub, Actions → "Adicionar ou remover corte", cola-se o link do Reel e
 * o workflow guarda o corte, com a capa ao lado do JSON (os endereços de
 * imagem do Instagram expiram em poucos dias).
 */

const DATA_RAW_BASE = 'https://raw.githubusercontent.com/invbotafogo/invbotafogo/refs/heads/data';

export const CORTES_JSON_URL = `${DATA_RAW_BASE}/cortes.json`;

/** Quantos cortes aparecem na página inicial. */
export const QUANTIDADE_CORTES = 3;

export interface Corte {
  id: string;
  /** A frase principal da legenda, sem hashtags. */
  titulo: string;
  /** Endereço do Reel no Instagram. */
  link: string;
  /** Capa vertical do Reel, servida pela branch `data`. Nula se o Instagram não a entregou. */
  capa: string | null;
  /** Quando o Reel foi postado no Instagram. */
  publicadoEm: string | null;
}

interface CorteBruto {
  id?: string;
  titulo?: string;
  legenda?: string;
  link?: string;
  capa?: string;
  publicadoEm?: string;
}

/**
 * Reserva, para corte sem `titulo` no JSON:
 * "Deus não desiste de você ✨ #palavradedeus #fé" → "Deus não desiste de você ✨".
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
    .filter((c) => c?.id && c.link)
    .map((c) => ({
      id: c.id!,
      titulo: c.titulo || tituloDaLegenda(c.legenda ?? ''),
      link: c.link!,
      capa: !c.capa ? null : /^https?:\/\//.test(c.capa) ? c.capa : `${DATA_RAW_BASE}/${c.capa}`,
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
