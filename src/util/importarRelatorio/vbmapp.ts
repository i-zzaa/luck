// Folhas do VB-MAPP na conferência da importação: que marco é cada quadrado,
// o que falta e o que vai para o servidor.
import type { Contexto, Importacao, Resposta } from './importacao';
import type { ItemOficial } from './itensOficiais';
import { FolhaLida, Grade, MARCOS } from './lerQuadrados';

export interface NivelVbmapp {
  nivel: number;
  // false: a pessoa disse que o nível não foi avaliado. Não entra.
  avaliado: boolean;
  // Resposta por id do marco. null: não deu para ler.
  respostas: Record<string, Resposta | null>;
}

export interface FolhaVbmapp {
  id: string;
  ano: string; // '' se a legenda não diz
  data: string; // YYYY-MM-DD, ou '' até alguém escolher
  incluir: boolean;
  niveis: NivelVbmapp[];
}

export interface ColunaVbmapp {
  programa: string;
  itens: ItemOficial[]; // o marco 1 primeiro
}

const DO_NIVEL = /^Nível (\d)$/;

const prontas = new WeakMap<ItemOficial[], Map<number, ColunaVbmapp[]>>();

/** Programas de cada nível. O cadastro segue a ordem das colunas da folha. */
export const colunasPorNivel = (itens: ItemOficial[]) => {
  let niveis = prontas.get(itens);
  if (niveis) return niveis;
  niveis = new Map();
  for (const item of [...itens].sort((a, b) => a.id - b.id)) {
    const nivel = item.protocolo === 'vbmapp' && Number(item.grupo.match(DO_NIVEL)?.[1]);
    if (!nivel) continue;
    const colunas = niveis.get(nivel) ?? [];
    const coluna = colunas.find(({ programa }) => programa === item.programa);
    if (coluna) coluna.itens.push(item);
    else colunas.push({ programa: item.programa, itens: [item] });
    niveis.set(nivel, colunas);
  }
  prontas.set(itens, niveis);
  return niveis;
};

/**
 * Nível de uma grade: cada um tem um número de programas próprio (13, 12 e
 * 9). Contagem que não bate fica sem nível, e a tela pergunta as respostas.
 */
export const nivelDaGrade = (grade: Grade, itens: ItemOficial[]) =>
  [...colunasPorNivel(itens)].find(
    ([, colunas]) =>
      colunas.length === grade.colunas.length &&
      colunas.every((coluna) => coluna.itens.length === MARCOS)
  )?.[0];

/** Nível sem grade lida fica com tudo null: a tela pergunta. */
export const montarFolhas = (lidas: FolhaLida[], itens: ItemOficial[]): FolhaVbmapp[] => {
  const niveis = [...colunasPorNivel(itens)].sort(([a], [b]) => b - a);
  if (!niveis.length) return [];
  return lidas.map(({ ano, data, grades }, i) => ({
    id: `v${i}`,
    ano,
    data,
    incluir: true,
    niveis: niveis.map(([nivel, colunas]) => {
      const grade = grades.find((g) => nivelDaGrade(g, itens) === nivel);
      return {
        nivel,
        avaliado: true,
        respostas: Object.fromEntries(
          colunas.flatMap((coluna, c) =>
            coluna.itens.map((item, marco) => [item.id, grade?.colunas[c][marco] ?? null])
          )
        ),
      };
    }),
  }));
};

const dataBr = (data: string) => data.split('-').reverse().join('/');

export const nomeDaFolha = ({ data, ano }: FolhaVbmapp) =>
  data ? `VB-MAPP de ${dataBr(data)}` : ano ? `VB-MAPP de ${ano}` : 'VB-MAPP';

/** A aplicação mais recente do relatório, importada ou não. */
export const folhaAtual = ({ vbmapp, vbmappPreenchido }: Importacao) =>
  vbmappPreenchido || !vbmapp?.length
    ? undefined
    : vbmapp.reduce((maior, folha) =>
        (folha.data || folha.ano) >= (maior.data || maior.ano) ? folha : maior
      );

/** Preenche a avaliação do app; as outras ficam só como histórico. */
export const preencheAvaliacao = (
  folha: FolhaVbmapp,
  importacao: Importacao,
  { dataMinima }: Contexto
) =>
  folhaAtual(importacao)?.id === folha.id &&
  (!folha.data || !dataMinima || folha.data >= dataMinima);

export const dataFolhaValida = (
  folha: FolhaVbmapp,
  importacao: Importacao,
  { dataMaxima }: Contexto
) =>
  /^\d{4}-\d{2}-\d{2}$/.test(folha.data) &&
  folha.data <= dataMaxima &&
  !importacao.vbmapp?.some(
    (outra) => outra.id !== folha.id && outra.incluir && outra.data === folha.data
  );

export const marcosSemLeitura = ({ avaliado, respostas }: NivelVbmapp) =>
  avaliado ? Object.keys(respostas).filter((id) => respostas[id] === null) : [];

/** Folha de data já guardada não muda: importar de novo não duplica. */
export const folhasQueEntram = (importacao: Importacao, { datasVbmapp }: Contexto) =>
  (importacao.vbmapp ?? []).filter(
    ({ incluir, data, niveis }) =>
      incluir && !datasVbmapp.includes(data) && niveis.some(({ avaliado }) => avaliado)
  );

export const folhaPronta = (folha: FolhaVbmapp, importacao: Importacao, contexto: Contexto) =>
  dataFolhaValida(folha, importacao, contexto) &&
  folha.niveis.every((nivel) => !marcosSemLeitura(nivel).length);

export const folhasProntas = (importacao: Importacao, contexto: Contexto) =>
  folhasQueEntram(importacao, contexto).filter((f) => folhaPronta(f, importacao, contexto));

export const contarRespostas = (niveis: NivelVbmapp[]) => {
  const respostas = niveis.filter((n) => n.avaliado).flatMap((n) => Object.values(n.respostas));
  const quantas = (valor: Resposta | null) => respostas.filter((r) => r === valor).length;
  return { sim: quantas('1'), asVezes: quantas('0.5'), nao: quantas('0'), falta: quantas(null) };
};

export const montarFolhaConfirmada = (
  folha: FolhaVbmapp,
  importacao: Importacao,
  contexto: Contexto
) => ({
  data: folha.data,
  preencher: preencheAvaliacao(folha, importacao, contexto),
  respostas: folha.niveis
    .filter(({ avaliado }) => avaliado)
    .flatMap(({ respostas }) =>
      Object.entries(respostas).map(([id, resposta]) => ({ vbmappId: Number(id), resposta }))
    ),
});
