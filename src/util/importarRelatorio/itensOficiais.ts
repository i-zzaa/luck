// Compara uma meta escrita no relatório com os itens do Portage e do
// VB-MAPP. Só sugere: quem confirma que é o mesmo item é a coordenação.
import { semAcento } from './lerRelatorio';

export type Protocolo = 'portage' | 'vbmapp' | 'manual';

export const NOME_PROTOCOLO: Record<Protocolo, string> = {
  portage: 'Portage',
  vbmapp: 'VB-MAPP',
  manual: 'Manual',
};

export interface ItemOficial {
  protocolo: 'portage' | 'vbmapp';
  id: number;
  programaId: number;
  programa: string;
  nome: string;
  // "Nível 2" ou "3 a 4 anos"
  grupo: string;
}

export const chaveOficial = (item: ItemOficial) => `${item.protocolo}-${item.id}`;

const SEMELHANCA_MINIMA = 0.42;
const BONUS_MESMO_PROGRAMA = 0.1;
const MAXIMO_DE_SUGESTOES = 3;
const VAZIAS = new Set(
  'que com para por dos das uma uns nos nas pelo pela sem mais quando seu sua seus suas ele ela diferentes diferente forma item itens estimular continuar valor sobre cada'.split(' ')
);

// Início da palavra: "emitir", "emite" e "emita" contam como a mesma.
const radicais = (texto: string) =>
  new Set(
    semAcento(texto)
      .split(/[^a-z0-9]+/)
      .filter((p) => (p.length > 2 || /\d/.test(p)) && !VAZIAS.has(p))
      .map((p) => p.slice(0, 4))
  );

// Os exemplos entre parênteses só atrapalham a comparação.
const semExemplos = (texto: string) => texto.replace(/\([^)]*\)?/g, ' ');

const semelhanca = (a: Set<string>, b: Set<string>) => {
  if (!a.size || !b.size) return 0;
  const iguais = [...a].filter((p) => b.has(p)).length;
  return iguais < 2 ? 0 : (2 * iguais) / (a.size + b.size);
};

const preparados = new WeakMap<
  ItemOficial[],
  { itens: { item: ItemOficial; partes: Set<string> }[]; feitas: Map<string, ItemOficial[]> }
>();

/** Itens parecidos com a meta, do mais parecido para o menos. */
export const sugerirItens = (
  texto: string,
  programaId: number | undefined,
  oficiais: ItemOficial[]
): ItemOficial[] => {
  let pronto = preparados.get(oficiais);
  if (!pronto) {
    pronto = {
      itens: oficiais.map((item) => ({ item, partes: radicais(semExemplos(item.nome)) })),
      feitas: new Map(),
    };
    preparados.set(oficiais, pronto);
  }
  const chave = `${programaId ?? ''}|${texto}`;
  const feita = pronto.feitas.get(chave);
  if (feita) return feita;

  const partes = radicais(semExemplos(texto));
  const sugestoes = pronto.itens
    .map(({ item, partes: doItem }) => {
      const base = semelhanca(partes, doItem);
      return {
        item,
        nota: base && item.programaId === programaId ? base + BONUS_MESMO_PROGRAMA : base,
      };
    })
    .filter(({ nota }) => nota >= SEMELHANCA_MINIMA)
    .sort((a, b) => b.nota - a.nota)
    .slice(0, MAXIMO_DE_SUGESTOES)
    .map(({ item }) => item);
  pronto.feitas.set(chave, sugestoes);
  return sugestoes;
};

// A tela pergunta isto para todas as metas a cada toque: normaliza o catálogo
// uma vez só. null: o mesmo nome em mais de um item.
const porNome = new WeakMap<ItemOficial[], Map<string, ItemOficial | null>>();

/** Escrita igual à do protocolo: não precisa perguntar. */
export const itemIgual = (texto: string, oficiais: ItemOficial[]) => {
  let nomes = porNome.get(oficiais);
  if (!nomes) {
    nomes = new Map();
    for (const item of oficiais) {
      const nome = semAcento(item.nome);
      nomes.set(nome, nomes.has(nome) ? null : item);
    }
    porNome.set(oficiais, nomes);
  }
  return nomes.get(semAcento(texto)) ?? undefined;
};

// Nomes usados nos relatórios para programas que no app têm outro nome.
const APELIDOS: [RegExp, string][] = [
  [/percepcao|emparelhamento|pareamento/, 'mts'],
  [/^(brincar|brincadeira)/, 'brincar'],
];
const COMPLEMENTOS = /\b(programa|treino|responder|resposta|repertorio|habilidades?|comportamento|de|do|da)\b/g;

/**
 * Programa do app para o título do relatório. `certo`: é o mesmo nome
 * ("Ecoico", "Responder de Ouvinte"). Senão é só uma sugestão.
 */
export const identificarPrograma = <T extends { nome: string }>(
  titulo: string,
  programas: T[]
): { programa: T; certo: boolean } | null => {
  const limpo = semAcento(titulo);
  if (!limpo) return null;
  const nucleo = limpo.replace(COMPLEMENTOS, ' ').replace(/\s+/g, ' ').trim();
  const igual =
    programas.find((p) => semAcento(p.nome) === limpo) ??
    programas.find((p) => semAcento(p.nome) === nucleo);
  if (igual) return { programa: igual, certo: true };

  const apelido = APELIDOS.find(([padrao]) => padrao.test(limpo))?.[1];
  const palavras = ` ${limpo.replace(/[^a-z0-9]+/g, ' ')} `;
  const parecido =
    programas.find((p) => semAcento(p.nome) === apelido) ??
    programas
      .filter((p) => palavras.includes(` ${semAcento(p.nome)} `))
      .sort((a, b) => b.nome.length - a.nome.length)[0];
  return parecido ? { programa: parecido, certo: false } : null;
};
