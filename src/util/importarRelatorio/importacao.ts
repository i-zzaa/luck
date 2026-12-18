// Conferência do relatório importado: o que falta em cada programa, qual
// formulário abrir e o que vai para o servidor. Nada entra com valor
// suposto: dado sem leitura vira pendência.
import {
  chaveOficial,
  identificarPrograma,
  itemIgual,
  ItemOficial,
  Protocolo,
  sugerirItens,
} from './itensOficiais';
import type { FolhaLida } from './lerQuadrados';
import { CelulaPortage, RelatorioLido, StatusLido, semAcento } from './lerRelatorio';
import {
  dataFolhaValida,
  folhaAtual,
  folhasProntas,
  folhasQueEntram,
  FolhaVbmapp,
  marcosSemLeitura,
  montarFolhaConfirmada,
  montarFolhas,
} from './vbmapp';

export interface Opcao {
  id: number;
  nome: string;
}

export interface ProgramaDoApp extends Opcao {
  protocolo: Protocolo;
}

export type Resposta = '1' | '0.5' | '0';

export interface ItemImportacao {
  texto: string;
  status: StatusLido;
}

export interface MetaImportacao {
  id: string;
  texto: string;
  status: StatusLido;
  observacao: string;
  itens: ItemImportacao[];
  // Item do Portage ou do VB-MAPP (chaveOficial) escolhido na conferência;
  // null: escrita à mão, vai para o Manual. Sem valor: ninguém decidiu.
  oficial?: string | null;
  // "Às vezes" ou "Não" da meta oficial em aquisição. Atingida é "Sim".
  resposta?: Resposta;
}

export type Destino =
  | { tipo: 'existente'; id: number; nome: string }
  | { tipo: 'novo'; nome: string };

export interface ProgramaImportacao {
  id: string;
  nomePdf: string;
  paginas: [number, number];
  incluir: boolean;
  destino: Destino | null;
  procedimentoEnsinoId: number | null;
  estimuloDiscriminativo: string;
  resposta: string;
  estimuloReforcadorPositivo: string;
  metas: MetaImportacao[];
}

export interface AvaliacaoPortage {
  id: string;
  mes: string; // YYYY-MM
  valores: CelulaPortage[];
}

export interface Importacao {
  versao: 1;
  arquivo: string;
  paginas: number;
  paciente: string;
  nascimento: string;
  // A pessoa confirmou que o PDF é deste paciente, apesar da diferença.
  pacienteConferido: boolean;
  data: string;
  // Usa a data do relatório como data da avaliação do ciclo aberto.
  usarData: boolean;
  // Tabela do Portage. Ausentes em conferência guardada antes dela existir.
  portage?: AvaliacaoPortage[];
  incluirPortage?: boolean;
  // Folhas do VB-MAPP, uma por aplicação.
  vbmapp?: FolhaVbmapp[];
  // A mais recente já foi importada: as que sobraram são só histórico.
  vbmappPreenchido?: boolean;
  programas: ProgramaImportacao[];
}

export interface Contexto {
  // Programas do app e os que o paciente já tem no Manual.
  programas: ProgramaDoApp[];
  programasDoPaciente: number[];
  // Itens do Portage e do VB-MAPP e as chaves dos que já têm resposta.
  itensOficiais: ItemOficial[];
  itensRespondidos: string[];
  // Meses do histórico do Portage que já estão guardados.
  mesesPortage: string[];
  // Datas das folhas do VB-MAPP que já estão guardadas.
  datasVbmapp: string[];
  // Limites da data da avaliação (ciclo aberto).
  dataMinima?: string;
  dataMaxima: string;
}

export type TipoPendencia =
  | 'data'
  | 'portage'
  | 'folhaData'
  | 'folhaNivel'
  | 'programa'
  | 'itens'
  | 'campos'
  | 'metas';

export interface Pendencia {
  chave: string;
  tipo: TipoPendencia;
  programaId?: string;
  avaliacaoId?: string;
  folhaId?: string;
  nivel?: number;
}

export const CAMPOS_TEXTO = [
  { campo: 'estimuloDiscriminativo', rotulo: 'SD (estímulo discriminativo)' },
  { campo: 'resposta', rotulo: 'Resposta' },
  { campo: 'estimuloReforcadorPositivo', rotulo: 'SR+ (estímulo reforçador positivo)' },
] as const;

const vazio = (texto?: string | null) => !String(texto ?? '').trim();

export const nomeDestino = (programa: ProgramaImportacao) =>
  programa.destino?.nome || programa.nomePdf || 'Programa sem nome';

export interface Leitura<F extends FolhaLida = FolhaLida> {
  arquivo: string;
  lido: RelatorioLido;
  folhas: F[];
}

export interface LeiturasJuntas<F extends FolhaLida = FolhaLida> {
  arquivo: string;
  lido: RelatorioLido;
  folhas: F[];
}

/** Nome do PDF que é de outro paciente, se algum for. */
export const outroPaciente = (leituras: Leitura<any>[]): string | null => {
  const nomes = leituras.filter(({ lido }) => !vazio(lido.paciente));
  const primeiro = nomes[0];
  const diferente = nomes.find(
    ({ lido }) => semAcento(lido.paciente) !== semAcento(primeiro.lido.paciente)
  );
  return diferente?.arquivo ?? null;
};

/**
 * Vários relatórios do mesmo paciente viram uma conferência só. O mais
 * recente com programas é o PEI (programas e data da avaliação); a tabela
 * do Portage e as folhas do VB-MAPP somam os meses e as aplicações de todos.
 * Mês ou aplicação que aparece em mais de um relatório vale o do mais
 * recente — a tabela de um relatório costuma repetir as dos anteriores.
 */
export const juntarLeituras = <F extends FolhaLida>(
  leituras: Leitura<F>[]
): LeiturasJuntas<F> => {
  // Sem data fica antes das datadas; empate mantém a ordem escolhida.
  const ordem = leituras
    .map((leitura, i) => ({ leitura, i }))
    .sort((a, b) => a.leitura.lido.data.localeCompare(b.leitura.lido.data) || a.i - b.i)
    .map(({ leitura }) => leitura);
  const recentes = [...ordem].reverse();
  const base = recentes.find(({ lido }) => lido.programas.length) ?? recentes[0];

  // Mês sem leitura só do relatório mais recente: nos anteriores ele é,
  // quase sempre, a mesma coluna repetida.
  const meses = new Set<string>();
  const portage = recentes.flatMap(({ lido }, n) =>
    lido.portage.filter(({ mes }) => {
      if (!mes) return n === 0;
      if (meses.has(mes)) return false;
      meses.add(mes);
      return true;
    })
  );
  // Mês sem leitura vai para o fim, na ordem do PDF.
  portage.sort((a, b) => (a.mes || '9999').localeCompare(b.mes || '9999'));

  const aplicacoes = new Set<string>();
  const folhas = recentes
    .flatMap(({ folhas: lidas }, n) =>
      lidas.filter((folha) => {
        const chave = folha.data || folha.ano;
        if (!chave) return n === 0;
        if (aplicacoes.has(chave)) return false;
        aplicacoes.add(chave);
        return true;
      })
    )
    .sort((a, b) => (a.data || a.ano).localeCompare(b.data || b.ano));

  const pessoa = recentes.find(({ lido }) => !vazio(lido.paciente))?.lido ?? base.lido;
  return {
    arquivo: ordem.map(({ arquivo }) => arquivo).join(', '),
    lido: {
      ...base.lido,
      paciente: pessoa.paciente,
      nascimento: base.lido.nascimento || pessoa.nascimento,
      paginas: leituras.reduce((total, { lido }) => total + lido.paginas, 0),
      portage,
    },
    folhas,
  };
};

/** Programa do app com o mesmo nome. */
const programaDeMesmoNome = (nome: string, programas: ProgramaDoApp[]) =>
  vazio(nome) ? undefined : programas.find((p) => semAcento(p.nome) === semAcento(nome));

export const iniciarImportacao = (
  lido: RelatorioLido,
  arquivo: string,
  programas: ProgramaDoApp[],
  folhas: FolhaLida[] = [],
  itensOficiais: ItemOficial[] = []
): Importacao => ({
  versao: 1,
  arquivo,
  paginas: lido.paginas,
  paciente: lido.paciente,
  nascimento: lido.nascimento,
  pacienteConferido: false,
  data: lido.data,
  usarData: true,
  portage: lido.portage.map((avaliacao, i) => ({ ...avaliacao, id: `a${i}` })),
  vbmapp: montarFolhas(folhas, itensOficiais),
  programas: lido.programas.map((programa, i) => {
    const achado = identificarPrograma(programa.nome, programas);
    const igual = achado?.certo ? achado.programa : null;
    const { nome, metas, ...campos } = programa;
    return {
      ...campos,
      id: `p${i}`,
      nomePdf: nome,
      incluir: true,
      destino: igual ? { tipo: 'existente', id: igual.id, nome: igual.nome } : null,
      metas: metas.map((meta, j) => ({ ...meta, id: `p${i}-m${j}` })),
    };
  }),
});

const programaDoDestino = ({ destino }: ProgramaImportacao, { programas }: Contexto) =>
  !destino
    ? undefined
    : destino.tipo === 'existente'
    ? programas.find((p) => p.id === destino.id)
    : programaDeMesmoNome(destino.nome, programas);

/** Portage ou VB-MAPP se o programa é de um deles; o resto é do Manual. */
export const protocoloDe = (programa: ProgramaImportacao, contexto: Contexto): Protocolo =>
  programaDoDestino(programa, contexto)?.protocolo ?? 'manual';

/**
 * Item oficial da meta. null: foi escrita à mão (Manual). undefined: há item
 * parecido e alguém precisa dizer se é o mesmo.
 */
export const oficialDaMeta = (
  meta: MetaImportacao,
  programa: ProgramaImportacao,
  contexto: Contexto
): string | null | undefined => {
  if (protocoloDe(programa, contexto) === 'manual') return null;
  if (meta.oficial !== undefined) return meta.oficial;
  const igual = itemIgual(meta.texto, contexto.itensOficiais);
  if (igual) return chaveOficial(igual);
  return sugestoesDaMeta(meta, programa, contexto).length ? undefined : null;
};

export const sugestoesDaMeta = (
  meta: MetaImportacao,
  programa: ProgramaImportacao,
  contexto: Contexto
) =>
  sugerirItens(meta.texto, programaDoDestino(programa, contexto)?.id, contexto.itensOficiais);

/**
 * O que já está no app não muda: item com resposta na avaliação e metas de
 * programa que o paciente já tem no Manual ficam de fora.
 */
export const metaEntra = (
  meta: MetaImportacao,
  programa: ProgramaImportacao,
  contexto: Contexto
) => {
  const oficial = oficialDaMeta(meta, programa, contexto);
  if (oficial === undefined) return true;
  if (oficial) return !contexto.itensRespondidos.includes(oficial);
  const id = programaDoDestino(programa, contexto)?.id;
  return id === undefined || !contexto.programasDoPaciente.includes(id);
};

export const metasQueEntram = (programa: ProgramaImportacao, contexto: Contexto) =>
  programa.metas.filter((meta) => metaEntra(meta, programa, contexto));

export const jaCadastrado = (programa: ProgramaImportacao, contexto: Contexto) =>
  programa.metas.length > 0 && !metasQueEntram(programa, contexto).length;

export const entra = (programa: ProgramaImportacao, contexto: Contexto) =>
  programa.incluir && !jaCadastrado(programa, contexto);

/** "Sim", "Às vezes" ou "Não" do item oficial; undefined: falta escolher. */
export const respostaDaMeta = (meta: MetaImportacao): Resposta | undefined =>
  meta.status === 'atingida' ? '1' : meta.status ? meta.resposta : undefined;

/** Meta sem descrição, sem status ou resposta, ou com item sem status. */
export const metaIncompleta = (meta: MetaImportacao, oficial: boolean) =>
  vazio(meta.texto) ||
  !meta.status ||
  (oficial && !respostaDaMeta(meta)) ||
  meta.itens.some((item) => !item.status);

/** Metas que ainda não se sabe se são item oficial, ou que repetem um item. */
export const metasSemDestino = (
  programa: ProgramaImportacao,
  importacao: Importacao,
  contexto: Contexto
) => {
  const usados = new Map<string, string>();
  importacao.programas
    .filter((p) => entra(p, contexto))
    .forEach((p) =>
      metasQueEntram(p, contexto).forEach((m) => {
        const oficial = oficialDaMeta(m, p, contexto);
        if (oficial && !usados.has(oficial)) usados.set(oficial, m.id);
      })
    );
  // Só pergunta o item de quem vira resposta da avaliação ("Atingida" é
  // "Sim"): sem resposta, a meta entra como escrita de qualquer jeito.
  return metasQueEntram(programa, contexto).filter((meta) => {
    if (!respostaDaMeta(meta)) return false;
    const oficial = oficialDaMeta(meta, programa, contexto);
    return oficial === undefined || (oficial !== null && usados.get(oficial) !== meta.id);
  });
};

const chaveDestino = (destino: Destino) => semAcento(destino.nome);

const destinoRepetido = (
  programa: ProgramaImportacao,
  importacao: Importacao,
  contexto: Contexto
) =>
  programa.destino !== null &&
  importacao.programas.some(
    (outro) =>
      outro.id !== programa.id &&
      entra(outro, contexto) &&
      outro.destino !== null &&
      chaveDestino(outro.destino) === chaveDestino(programa.destino as Destino)
  );

export const pendenciasDoPrograma = (
  programa: ProgramaImportacao,
  importacao: Importacao,
  contexto: Contexto
): Pendencia[] => {
  if (!entra(programa, contexto)) return [];
  const pendencia = (tipo: TipoPendencia): Pendencia => ({
    chave: `${programa.id}-${tipo}`,
    tipo,
    programaId: programa.id,
  });

  const faltas: Pendencia[] = [];
  if (
    !programa.destino ||
    vazio(programa.destino.nome) ||
    destinoRepetido(programa, importacao, contexto)
  ) {
    faltas.push(pendencia('programa'));
  }
  // Sem o programa não dá para saber se as metas são de um protocolo.
  if (programa.destino && metasSemDestino(programa, importacao, contexto).length) {
    faltas.push(pendencia('itens'));
  }
  // Procedimento, SD, Resposta, SR+ e status em branco não seguram o
  // programa: ele entra assim e o PEI marca o que falta preencher. A
  // importação passa para o sistema o que era feito à mão.
  return faltas;
};

export const dataValida = (data: string, { dataMinima, dataMaxima }: Contexto) =>
  /^\d{4}-\d{2}-\d{2}$/.test(data) && data <= dataMaxima && (!dataMinima || data >= dataMinima);

/** "2024-09" → "09/2024" */
export const mesCurto = (mes: string) =>
  mes ? `${mes.slice(5, 7)}/${mes.slice(0, 4)}` : 'mês ilegível';

export const celulaFalta = (celula: CelulaPortage) => celula.ilegivel !== undefined;

/** Mês que já está guardado não muda: importar de novo não duplica. */
export const portageQueEntra = (importacao: Importacao, { mesesPortage }: Contexto) =>
  importacao.incluirPortage === false
    ? []
    : (importacao.portage ?? []).filter(
        (avaliacao) =>
          !mesesPortage.includes(avaliacao.mes) &&
          avaliacao.valores.some((v) => v.percentual !== null || celulaFalta(v))
      );

export const mesValido = (
  avaliacao: AvaliacaoPortage,
  importacao: Importacao,
  { dataMaxima }: Contexto
) =>
  /^\d{4}-(0[1-9]|1[0-2])$/.test(avaliacao.mes) &&
  avaliacao.mes <= dataMaxima.slice(0, 7) &&
  !importacao.portage?.some((outra) => outra.id !== avaliacao.id && outra.mes === avaliacao.mes);

export const faltaNaAvaliacao = (
  avaliacao: AvaliacaoPortage,
  importacao: Importacao,
  contexto: Contexto
) => !mesValido(avaliacao, importacao, contexto) || avaliacao.valores.some(celulaFalta);

export const portagePronto = (importacao: Importacao, contexto: Contexto) =>
  portageQueEntra(importacao, contexto).filter(
    (avaliacao) => !faltaNaAvaliacao(avaliacao, importacao, contexto)
  );

/** Fila de formulários, na ordem do relatório. */
export const pendencias = (importacao: Importacao, contexto: Contexto): Pendencia[] => [
  ...(importacao.usarData && !dataValida(importacao.data, contexto)
    ? [{ chave: 'data', tipo: 'data' as const }]
    : []),
  ...portageQueEntra(importacao, contexto)
    .filter((avaliacao) => faltaNaAvaliacao(avaliacao, importacao, contexto))
    .map(({ id }) => ({ chave: `${id}-portage`, tipo: 'portage' as const, avaliacaoId: id })),
  ...folhasQueEntram(importacao, contexto).flatMap((folha) => [
    ...(dataFolhaValida(folha, importacao, contexto)
      ? []
      : [{ chave: `${folha.id}-folhaData`, tipo: 'folhaData' as const, folhaId: folha.id }]),
    ...folha.niveis
      .filter((nivel) => marcosSemLeitura(nivel).length)
      .map(({ nivel }) => ({
        chave: `${folha.id}-folhaNivel-${nivel}`,
        tipo: 'folhaNivel' as const,
        folhaId: folha.id,
        nivel,
      })),
  ]),
  ...importacao.programas.flatMap((p) => pendenciasDoPrograma(p, importacao, contexto)),
];

export const programasProntos = (importacao: Importacao, contexto: Contexto) =>
  importacao.programas.filter(
    (p) =>
      entra(p, contexto) &&
      p.metas.some((meta) => !vazio(meta.texto)) &&
      !pendenciasDoPrograma(p, importacao, contexto).length
  );

// "dd/mm/aaaa" ou "aaaa-mm-dd..." → "aaaa-mm-dd"
const dataIso = (valor: string) => {
  const br = valor.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  return br ? `${br[3]}-${br[2]}-${br[1]}` : valor.slice(0, 10);
};

/** Diferenças entre o paciente do PDF e o escolhido. Vazio: confere. */
export const diferencasDoPaciente = (
  importacao: Importacao,
  paciente: { nome: string; dataNascimento?: string | null }
): ('nome' | 'nascimento')[] => {
  const diferencas: ('nome' | 'nascimento')[] = [];
  if (semAcento(importacao.paciente) !== semAcento(paciente.nome)) diferencas.push('nome');
  if (
    importacao.nascimento &&
    paciente.dataNascimento &&
    importacao.nascimento !== dataIso(paciente.dataNascimento)
  ) {
    diferencas.push('nascimento');
  }
  return diferencas;
};

export const montarConfirmacao = (
  importacao: Importacao,
  contexto: Contexto,
  cicloId?: number | null
) => {
  const prontos = programasProntos(importacao, contexto);
  const historico = portagePronto(importacao, contexto);
  const historicoRestante = portageQueEntra(importacao, contexto).filter(
    (avaliacao) => !historico.includes(avaliacao)
  );
  const folhas = folhasProntas(importacao, contexto);
  const folhasRestantes = folhasQueEntram(importacao, contexto).filter((f) => !folhas.includes(f));
  const atual = folhaAtual(importacao);
  const usarData = importacao.usarData && dataValida(importacao.data, contexto);
  const restantes = importacao.programas.filter(
    (p) => entra(p, contexto) && !prontos.includes(p)
  );

  return {
    cicloId: cicloId ?? null,
    dataAvaliacao: usarData ? importacao.data : null,
    portageHistorico: historico.map(({ mes, valores }) => ({
      mes,
      valores: valores.map(({ categoria, faixa, percentual }) => ({ categoria, faixa, percentual })),
    })),
    vbmappFolhas: folhas.map((folha) => montarFolhaConfirmada(folha, importacao, contexto)),
    programas: prontos.map((p) => ({
      ...(p.destino?.tipo === 'existente'
        ? { programaId: p.destino.id }
        : { programaNovo: p.destino?.nome.trim() }),
      procedimentoEnsinoId: p.procedimentoEnsinoId ?? null,
      estimuloDiscriminativo: p.estimuloDiscriminativo.trim(),
      resposta: p.resposta.trim(),
      estimuloReforcadorPositivo: p.estimuloReforcadorPositivo.trim(),
      // Meta sem descrição não tem o que guardar.
      metas: metasQueEntram(p, contexto).filter((meta) => !vazio(meta.texto)).map((meta) => {
        // Item oficial sem "Sim", "Às vezes" ou "Não" não vira resposta da
        // avaliação: entra como meta escrita, no programa dele.
        const item = respostaDaMeta(meta)
          ? contexto.itensOficiais.find(
              (oficial) => chaveOficial(oficial) === oficialDaMeta(meta, p, contexto)
            )
          : undefined;
        return {
          texto: meta.texto.trim(),
          status: meta.status ?? null,
          // O item oficial tem redação própria: a do relatório não se perde.
          observacao:
            [
              item && semAcento(item.nome) !== semAcento(meta.texto)
                ? `No relatório: ${meta.texto.trim()}`
                : '',
              meta.observacao.trim(),
            ]
              .filter(Boolean)
              .join('. ') || null,
          itens: meta.itens.filter(({ texto }) => !vazio(texto)),
          ...(item
            ? {
                oficial: { protocolo: item.protocolo, id: item.id },
                resposta: respostaDaMeta(meta),
              }
            : {}),
        };
      }),
    })),
    // O que ficou para depois continua guardado. A data, uma vez usada,
    // não é aplicada de novo.
    rascunho: restantes.length || historicoRestante.length || folhasRestantes.length
      ? {
          ...importacao,
          usarData: importacao.usarData && !usarData,
          portage: historicoRestante,
          ...(atual && {
            vbmapp: folhasRestantes,
            vbmappPreenchido: !folhasRestantes.includes(atual),
          }),
          programas: restantes,
        }
      : null,
  };
};
