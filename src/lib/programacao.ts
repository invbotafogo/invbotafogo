/**
 * Programação semanal e mensal — mesma estrutura de dados do `site-igreja`
 * (`CHURCH.schedule` e `MONTH_SCHEDULE` em src/config.js), preenchida com os
 * dados reais da Igreja Nova Vida de Botafogo.
 *
 * O selo "PRÓXIMO" é calculado automaticamente pelo horário de Brasília.
 */

export interface EventoSemanal {
  titulo: string;
  /** O que aparece na tela. */
  horario: string;
  /** Horários em 24h — só para o cálculo do selo "PRÓXIMO". */
  horarios: string[];
}

export interface DiaSemanal {
  /** Abreviação exibida no quadradinho dourado. */
  dia: string;
  /** Dia da semana: 0 = DOM, 1 = SEG … 6 = SÁB. */
  w: number;
  eventos: EventoSemanal[];
}

export const PROGRAMACAO_SEMANAL: DiaSemanal[] = [
  {
    dia: 'DOM',
    w: 0,
    eventos: [
      { titulo: 'Escola Bíblica Dominical', horario: '8h30', horarios: ['08:30'] },
      { titulo: 'Culto', horario: '10h / 19h', horarios: ['10:00', '19:00'] },
      { titulo: 'Novos Convertidos', horario: '18h', horarios: ['18:00'] },
    ],
  },
  {
    dia: 'QUA',
    w: 3,
    eventos: [{ titulo: 'Culto', horario: '19h30', horarios: ['19:30'] }],
  },
  {
    dia: 'QUI',
    w: 4,
    eventos: [{ titulo: 'Culto de Oração', horario: '7h15', horarios: ['07:15'] }],
  },
];

export interface EventoMensal {
  /** Abreviação do dia (DOM, SEG… SÁB). */
  dia: string;
  /** Data no formato DD/MM. */
  data: string;
  titulo: string;
  horario?: string;
  /** Observação opcional, exibida em dourado. */
  nota?: string;
}

export interface SemanaMensal {
  rotulo: string;
  /** Precisa conter "N a M" para o site saber qual semana é a atual. */
  intervalo: string;
  eventos: EventoMensal[];
}

export interface ProgramacaoMensal {
  /** Precisa conter o mês por extenso e o ano (ex.: "Agosto de 2026"). */
  rotulo: string;
  semanas: SemanaMensal[];
}

/**
 * Os eventos extras do mês vêm do banco da Agenda INVB (agenda.invbotafogo.com.br),
 * o mesmo Supabase do admin da agenda. Só entram as programações marcadas com a
 * caixinha "Site" no admin. A leitura é pública (a proteção está no banco, RLS);
 * a chave abaixo é a publicável, feita para ficar no navegador.
 */
const AGENDA_SUPABASE_URL = 'https://qopuyiumxzaezewdgdxc.supabase.co';
const AGENDA_SUPABASE_CHAVE = 'sb_publishable_1hG7-6fhjyGMXqib8UhkBw_msDH_JBJ';

export const MESES_PT = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

/** Lê "Setembro de 2026" e devolve { mes: 8, ano: 2026 }. Nulo se não entender. */
export function mesDoRotulo(rotulo: string): { mes: number; ano: number } | null {
  const texto = (rotulo || '').toLowerCase();
  const mes = MESES_PT.findIndex((m) => texto.includes(m));
  const ano = texto.match(/\d{4}/);
  if (mes < 0 || !ano) return null;
  return { mes, ano: Number(ano[0]) };
}

/**
 * A agenda publicada é mesmo a do mês em que estamos?
 *
 * A agenda é montada para o mês corrente, mas a checagem continua como trava:
 * se um dia ela vier de outro mês, o site avisa em vez de mostrar eventos
 * do mês errado como se fossem deste.
 */
export function ehDoMesCorrente(rotulo: string, agora: Date): boolean {
  const referencia = mesDoRotulo(rotulo);
  return (
    !!referencia &&
    referencia.mes === agora.getMonth() &&
    referencia.ano === agora.getFullYear()
  );
}

/** Linha da tabela agenda_eventos, como o banco devolve. */
export interface LinhaAgenda {
  data: string; // 'AAAA-MM-DD'
  ordem: number;
  programacao: string | null;
  horario: string | null;
  descricao: string | null;
  observacao: string | null;
}

const MINUSCULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'no', 'na', 'nos', 'nas',
  'a', 'o', 'as', 'os', 'com', 'para', 'por', 'ao', 'à', 'pela', 'pelas', 'pelo', 'pelos']);
const SIGLAS = new Set(['EBD', 'INVB']);
const DIAS_ABREV = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];

/** O título vem em CAIXA ALTA no banco; o site escreve normal ("CULTO DE ORAÇÃO" → "Culto de Oração"). */
export function textoAmigavel(texto: string): string {
  if (!texto || texto !== texto.toUpperCase()) return texto;
  return texto.split(/\s+/).map((p, i) => {
    if (SIGLAS.has(p.replace(/[^\p{L}]/gu, ''))) return p;
    const base = p.toLocaleLowerCase('pt-BR');
    if (i > 0 && MINUSCULAS.has(base)) return base;
    return base.replace(/^(\(?)(\p{L})/u, (_, a: string, l: string) => a + l.toLocaleUpperCase('pt-BR'));
  }).join(' ');
}

/**
 * Semanas de domingo a sábado, como o calendário do site já fazia. Uma sobra curta no
 * começo do mês (menos de 4 dias) entra na primeira semana cheia.
 */
function cortesDoMes(ano: number, mes: number): [number, number][] {
  const ultimo = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  const cortes: [number, number][] = [];
  for (let inicio = 1; inicio <= ultimo;) {
    const dow = new Date(Date.UTC(ano, mes, inicio)).getUTCDay();
    const fim = Math.min(inicio + (6 - dow), ultimo);
    cortes.push([inicio, fim]);
    inicio = fim + 1;
  }
  if (cortes.length > 1 && cortes[0][1] - cortes[0][0] + 1 < 4) {
    cortes[1][0] = cortes[0][0];
    cortes.shift();
  }
  return cortes;
}

/**
 * Monta a programação do mês (`mes` de 0 a 11) a partir das linhas marcadas no banco.
 * Num dia só com rótulo (feriado), o rótulo vira o título.
 */
export function montarProgramacaoMensal(linhas: LinhaAgenda[], ano: number, mes: number): ProgramacaoMensal {
  const eventos = [...linhas]
    .sort((a, b) => a.data.localeCompare(b.data) || a.ordem - b.ordem)
    .map((l) => {
      const dia = Number(l.data.slice(8, 10));
      const titulo = textoAmigavel(l.programacao || l.descricao || '');
      const notas = l.programacao ? [l.descricao, l.observacao] : [l.observacao];
      const nota = notas.filter(Boolean).join(' — ');
      const evento: EventoMensal = {
        dia: DIAS_ABREV[new Date(Date.UTC(ano, mes, dia)).getUTCDay()],
        data: `${l.data.slice(8, 10)}/${l.data.slice(5, 7)}`,
        titulo,
      };
      if (l.horario) evento.horario = l.horario;
      if (nota) evento.nota = nota;
      return { dia, evento };
    })
    .filter((e) => e.evento.titulo);

  const nomeMes = MESES_PT[mes];
  return {
    rotulo: `${nomeMes.charAt(0).toUpperCase()}${nomeMes.slice(1)} de ${ano}`,
    semanas: cortesDoMes(ano, mes).map(([ini, fim], i) => ({
      rotulo: `Semana ${i + 1}`,
      intervalo: `${ini} a ${fim} de ${nomeMes}`,
      eventos: eventos.filter((e) => e.dia >= ini && e.dia <= fim).map((e) => e.evento),
    })),
  };
}

/** Programação do mês corrente (fuso de Brasília), lida na hora do banco da agenda. */
export async function fetchProgramacaoMensal(signal?: AbortSignal): Promise<ProgramacaoMensal> {
  const agora = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
  const ano = agora.getFullYear();
  const mes = agora.getMonth();
  const doisDig = (n: number) => String(n).padStart(2, '0');
  const inicio = `${ano}-${doisDig(mes + 1)}-01`;
  const fim = mes === 11 ? `${ano + 1}-01-01` : `${ano}-${doisDig(mes + 2)}-01`;

  const params = new URLSearchParams({
    select: 'data,ordem,programacao,horario,descricao,observacao',
    site_oficial: 'is.true',
    order: 'data.asc,ordem.asc',
  });
  params.append('data', `gte.${inicio}`);
  params.append('data', `lt.${fim}`);

  const resposta = await fetch(`${AGENDA_SUPABASE_URL}/rest/v1/agenda_eventos?${params}`, {
    signal,
    headers: { apikey: AGENDA_SUPABASE_CHAVE },
  });
  if (!resposta.ok) throw new Error(`agenda: HTTP ${resposta.status}`);

  const linhas = (await resposta.json()) as LinhaAgenda[];
  if (!Array.isArray(linhas)) throw new Error('agenda veio em formato inesperado');
  return montarProgramacaoMensal(linhas, ano, mes);
}

/**
 * Reserva vazia, de propósito.
 *
 * Não existe mais cadastro manual de evento aqui: os eventos extras do mês
 * vêm do banco da Agenda INVB (marcados no admin). Deixar dados escritos à mão
 * neste arquivo esconderia uma integração quebrada — o site mostraria o mês
 * antigo como se estivesse tudo certo.
 *
 * É isto que aparece enquanto a agenda carrega e se ela não vier: nada,
 * e o calendário diz o motivo.
 *
 * A programação SEMANAL (EBD, Culto e Novos Convertidos no domingo, Culto na
 * quarta e Culto de Oração na quinta) continua fixa no código, em
 * PROGRAMACAO_SEMANAL, lá em cima — essa não passa pelo admin.
 */
export const PROGRAMACAO_MENSAL: ProgramacaoMensal = {
  rotulo: '',
  semanas: [],
};