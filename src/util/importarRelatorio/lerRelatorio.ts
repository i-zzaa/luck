// Lê o relatório de intervenção ABA (Word salvo em PDF) e separa programas,
// metas, itens e status. Só texto e posição: quem abre o PDF é
// extrairTexto.ts. O que não estiver escrito volta vazio/null — nunca um
// valor suposto —, e a tela abre o formulário daquela parte.

export interface Trecho {
  texto: string;
  x: number;
  fim: number;
}

export interface Linha {
  pagina: number;
  trechos: Trecho[];
}

export type StatusLido = 'atingida' | 'aquisicao' | null;

export interface ItemLido {
  texto: string;
  status: StatusLido;
}

export interface MetaLida {
  texto: string;
  status: StatusLido;
  itens: ItemLido[];
  observacao: string;
}

export interface ProgramaLido {
  nome: string;
  paginas: [number, number];
  procedimentoEnsinoId: number | null;
  estimuloDiscriminativo: string;
  resposta: string;
  estimuloReforcadorPositivo: string;
  metas: MetaLida[];
}

export interface RelatorioLido {
  paciente: string;
  nascimento: string; // YYYY-MM-DD
  data: string; // YYYY-MM-DD
  paginas: number;
  programas: ProgramaLido[];
}

const espacos = (texto: string) => texto.replace(/\s+/g, ' ').trim();

export const semAcento = (texto: string) =>
  espacos(texto)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const MARCADOR = /^[-–—•·▪●]\s*/;
const META = /^(?:[-–—•·▪●]\s*)?meta\s*(\d+)\s*[:.–-]?\s*/i;
const PROCEDIMENTO = /^(?:[-–—•]\s*)?procedimentos? de ensino\s*:?\s*/i;
const TABELA = /^SD\s*\(/i;
const STATUS = /(metas?\s+atingidas?|em\s+aquisi[cç][aã]o)/i;
// Depois dos programas: nada daqui para baixo é meta.
const FIM_DOS_PROGRAMAS =
  /^(inflexibilidade|considera[cç][oõ]es|sobre comportamentos|tipos de refor[cç]o|conduta|conclus[aã]o)/i;

// Título que só agrupa os programas seguintes (Mando, Tato...).
const AGRUPADOR = /^operantes verbais\W*$/;

// Começo do título, sem acento. Os programas do app também valem.
const TITULOS = [
  'socializacao',
  'mando',
  'tato',
  'ecoico',
  'intraverbal',
  'ouvinte',
  'responder de ouvinte',
  'lrffc',
  'imitacao',
  'percepcao',
  'emparelhamento',
  'brincar',
  'brincadeira',
  'tempo de tolerancia',
  'tempo de atencao',
  'linguagem',
  'leitura',
  'escrita',
  'matematica',
  'grupo',
  'cognicao',
];

interface LinhaTexto extends Linha {
  texto: string;
  fim: number;
}

const paraIso = (dia: string, mes: string, ano: string) =>
  `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;

const MESES = [
  'janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

// Cabeçalho e rodapé: a mesma linha (tirando o número da página) em várias
// páginas.
const tirarRepetidas = (linhas: LinhaTexto[], paginas: number): LinhaTexto[] => {
  if (paginas < 3) return linhas;
  const chave = (l: LinhaTexto) => l.texto.replace(/\s\d{1,3}$/, '');
  const vistas = new Map<string, Set<number>>();
  linhas.forEach((l) => {
    vistas.set(chave(l), (vistas.get(chave(l)) ?? new Set()).add(l.pagina));
  });
  const limite = Math.max(3, Math.ceil(paginas * 0.6));
  return linhas.filter((l) => (vistas.get(chave(l))?.size ?? 0) < limite);
};

const statusDe = (texto: string): StatusLido =>
  /atingida/i.test(texto) ? 'atingida' : 'aquisicao';

const limpar = (texto: string) =>
  espacos(texto)
    .replace(MARCADOR, '')
    .replace(/^[,;.)\s]+/, '')
    .replace(/[,;:\s]+$/, '')
    .trim();

const soMaiusculas = (texto: string) => {
  const letras = texto.replace(/[^\p{L}]/gu, '');
  const maiusculas = letras.replace(/[^\p{Lu}]/gu, '');
  return letras.length >= 8 && maiusculas.length / letras.length >= 0.6;
};

/** “DTT”, “Ensino Naturalista” ou os dois, nas opções fixas do app. */
export const procedimentoDoTexto = (texto: string): number | null => {
  const t = semAcento(texto);
  const dtt = /\bdtt\b|tentativas? discretas?/.test(t);
  const naturalista = /naturalista/.test(t);
  if (dtt && naturalista) return 3;
  if (dtt) return 1;
  return naturalista ? 2 : null;
};

const nomeDoTitulo = (texto: string) => {
  const linha = espacos(texto).replace(MARCADOR, '');
  return espacos(linha.split(':')[0]);
};

const pareceTitulo = (linha: LinhaTexto, titulos: string[]) => {
  if (STATUS.test(linha.texto) || META.test(linha.texto)) return false;
  const nome = semAcento(nomeDoTitulo(linha.texto));
  return titulos.some(
    (titulo) => nome === titulo || new RegExp(`^${titulo.replace(/[^\w ]/g, '.')}(\\W|s\\b)`).test(nome)
  );
};

const LINHAS_ATE_O_TITULO = 14;
const LINHAS_DE_TEXTO_ANTES = 6;

// Cada programa recomeça na “Meta 1”. O título fica acima dela, antes do
// procedimento e da tabela SD/Resposta/SR+ quando existem.
const acharTitulo = (
  linhas: LinhaTexto[],
  metaUm: number,
  minimo: number,
  titulos: string[]
): number => {
  const inicio = Math.max(minimo, metaUm - LINHAS_ATE_O_TITULO);
  let topo = metaUm;
  for (let i = metaUm - 1; i >= inicio; i -= 1) {
    if (PROCEDIMENTO.test(linhas[i].texto) || TABELA.test(linhas[i].texto)) topo = i;
  }
  for (let i = topo - 1; i >= Math.max(minimo, topo - LINHAS_DE_TEXTO_ANTES); i -= 1) {
    if (pareceTitulo(linhas[i], titulos)) return i;
  }
  // Título que não conhecemos: a linha logo acima, se não for resto de meta.
  const acima = topo - 1;
  if (acima >= minimo && !STATUS.test(linhas[acima].texto)) return acima;
  return topo;
};

// SD | Resposta | SR+: cada trecho vai para a coluna em que começa.
const lerTabela = (linhas: LinhaTexto[], cabecalho: LinhaTexto) => {
  const inicioDe = (padrao: RegExp) =>
    cabecalho.trechos.find((t) => padrao.test(t.texto.trim()))?.x;
  const resposta = inicioDe(/^resposta/i);
  const reforco = inicioDe(/^sr\s*\+?/i);
  if (resposta === undefined || reforco === undefined) return null;

  const FOLGA = 6;
  const colunas: string[][] = [[], [], []];
  linhas.forEach((linha) =>
    linha.trechos.forEach((t) => {
      const coluna = t.x >= reforco - FOLGA ? 2 : t.x >= resposta - FOLGA ? 1 : 0;
      colunas[coluna].push(t.texto);
    })
  );
  return colunas.map((partes) => espacos(partes.join(' ')));
};

// Linhas da meta em entradas: uma frase quebrada pelo fim da linha volta a
// ser uma só.
const juntarQuebras = (linhas: LinhaTexto[], margemDireita: number): string[] => {
  const entradas: string[] = [];
  let anterior: LinhaTexto | null = null;
  linhas.forEach((linha) => {
    const cheia = anterior !== null && anterior.fim >= margemDireita * 0.9;
    const aberta = !new RegExp(`${STATUS.source}[\\s.,;]*$`, 'i').test(
      entradas[entradas.length - 1] ?? ''
    );
    const continua =
      cheia && !MARCADOR.test(linha.texto) && (aberta || /^[a-zà-ú(]/.test(linha.texto));
    if (continua) entradas[entradas.length - 1] += ` ${linha.texto}`;
    else entradas.push(linha.texto);
    anterior = linha;
  });
  return entradas;
};

// “lavar as mãos META ATINGIDA, secar as mãos EM AQUISIÇÃO etc).”
const separarPorStatus = (entrada: string): { pedacos: ItemLido[]; resto: string } => {
  const partes = entrada.split(new RegExp(STATUS.source, 'gi'));
  const pedacos: ItemLido[] = [];
  for (let i = 0; i + 1 < partes.length; i += 2) {
    pedacos.push({ texto: limpar(partes[i]), status: statusDe(partes[i + 1]) });
  }
  return { pedacos, resto: limpar(partes[partes.length - 1]) };
};

const lerMeta = (linhas: LinhaTexto[], margemDireita: number): MetaLida => {
  const [primeira, ...outras] = juntarQuebras(linhas, margemDireita);
  const itens: ItemLido[] = [];
  const observacoes: string[] = [];

  let descricao = primeira.replace(META, '');
  let status: StatusLido = null;

  // “…por cor e forma: - carro branco”: o primeiro item veio na mesma linha.
  const itemNaLinha = descricao.match(/^(.*?:)\s*[-–]\s+(.+)$/);
  if (itemNaLinha) {
    descricao = itemNaLinha[1];
    outras.unshift(`- ${itemNaLinha[2]}`);
  } else {
    const { pedacos, resto } = separarPorStatus(descricao);
    if (pedacos.length > 1) {
      const corte = pedacos[0].texto.match(/^(.*?)\s*[:(]\s*(.+)$/);
      descricao = corte ? corte[1] : pedacos[0].texto;
      if (corte) itens.push({ ...pedacos[0], texto: limpar(corte[2]) });
      itens.push(...pedacos.slice(1));
    } else if (pedacos.length === 1) {
      descricao = pedacos[0].texto;
      status = pedacos[0].status;
      if (resto.length > 4) observacoes.push(resto);
    }
  }

  outras.forEach((entrada) => {
    const { pedacos, resto } = separarPorStatus(entrada);
    if (pedacos.length) {
      itens.push(...pedacos.filter((p) => p.texto));
      if (/[\p{L}]{4,}/u.test(resto)) observacoes.push(resto);
      return;
    }
    const texto = limpar(entrada);
    if (!/[\p{L}\d]/u.test(texto)) return;
    const recado =
      !MARCADOR.test(entrada) &&
      (soMaiusculas(entrada) || /^obs/i.test(texto) || /:$/.test(entrada.trim()));
    if (recado) observacoes.push(texto);
    else itens.push({ texto, status: null });
  });

  // Sem status próprio, vale o dos itens — só quando todos têm.
  if (!status && itens.length && itens.every((item) => item.status)) {
    status = itens.every((item) => item.status === 'atingida') ? 'atingida' : 'aquisicao';
  } else if (!status && itens.some((item) => item.status === 'aquisicao')) {
    status = 'aquisicao';
  }

  return { texto: limpar(descricao), status, itens, observacao: observacoes.join('. ') };
};

const lerPrograma = (
  linhas: LinhaTexto[],
  temTitulo: boolean,
  margemDireita: number
): ProgramaLido => {
  const titulo = temTitulo ? linhas[0] : null;
  const programa: ProgramaLido = {
    nome: titulo ? nomeDoTitulo(titulo.texto) : '',
    paginas: [linhas[0].pagina, linhas[linhas.length - 1].pagina],
    procedimentoEnsinoId: null,
    estimuloDiscriminativo: '',
    resposta: '',
    estimuloReforcadorPositivo: '',
    metas: [],
  };

  const introducao: string[] = [];
  const depoisDoNome = titulo ? espacos(titulo.texto.split(':').slice(1).join(':')) : '';
  if (depoisDoNome && !/^\(.*\)\W*$/.test(depoisDoNome)) introducao.push(depoisDoNome);

  type Bloco = { tipo: 'texto' | 'procedimento' | 'tabela' | 'meta'; linhas: LinhaTexto[] };
  const blocos: Bloco[] = [{ tipo: 'texto', linhas: [] }];
  linhas.slice(titulo ? 1 : 0).forEach((linha) => {
    if (META.test(linha.texto)) blocos.push({ tipo: 'meta', linhas: [linha] });
    else if (PROCEDIMENTO.test(linha.texto)) blocos.push({ tipo: 'procedimento', linhas: [linha] });
    else if (TABELA.test(linha.texto)) blocos.push({ tipo: 'tabela', linhas: [linha] });
    else blocos[blocos.length - 1].linhas.push(linha);
  });

  const colunas: string[][] = [[], [], []];
  blocos.forEach((bloco) => {
    if (bloco.tipo === 'meta') programa.metas.push(lerMeta(bloco.linhas, margemDireita));
    if (bloco.tipo === 'texto') introducao.push(...bloco.linhas.map((l) => l.texto));
    if (bloco.tipo === 'procedimento') {
      programa.procedimentoEnsinoId ??= procedimentoDoTexto(
        bloco.linhas.map((l) => l.texto).join(' ').replace(PROCEDIMENTO, '')
      );
    }
    if (bloco.tipo === 'tabela') {
      lerTabela(bloco.linhas.slice(1), bloco.linhas[0])?.forEach((texto, i) => {
        if (texto && !colunas[i].includes(texto)) colunas[i].push(texto);
      });
    }
  });
  [programa.estimuloDiscriminativo, programa.resposta, programa.estimuloReforcadorPositivo] =
    colunas.map((partes) => partes.join(' / '));

  // Texto solto entre o título e a primeira meta: não se perde.
  const solto = espacos(introducao.join(' '));
  if (solto && programa.metas[0]) {
    programa.metas[0].observacao = [solto, programa.metas[0].observacao].filter(Boolean).join('. ');
  }
  return programa;
};

export const lerRelatorio = (
  brutas: Linha[],
  programasDoApp: string[] = []
): RelatorioLido => {
  const paginas = brutas.reduce((maior, l) => Math.max(maior, l.pagina), 0);
  const todas: LinhaTexto[] = brutas
    .map((linha) => ({
      ...linha,
      texto: espacos(linha.trechos.map((t) => t.texto).join(' ')),
      fim: Math.max(0, ...linha.trechos.map((t) => t.fim)),
    }))
    .filter((linha) => linha.texto);
  const tudo = todas.map((l) => l.texto).join('\n');

  const nome = tudo.match(/^\W*nome(?: do paciente)?\s*:\s*(.+?)(?=\s+data de nasc|\s*$)/im);
  const nascimento = tudo.match(/nasc(?:imento)?\.?\s*:?\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/i);
  const noTitulo = tudo.match(/relat[oó]rio[^\n]*?(\d{1,2})\/(\d{1,2})\/(\d{4})/i);
  const porExtenso = [...tudo.matchAll(/(\d{1,2})º? de ([a-zç]+) de (\d{4})/gi)].pop();
  const mes = porExtenso ? MESES.indexOf(semAcento(porExtenso[2])) : -1;

  const linhas = tirarRepetidas(todas, paginas).filter(
    (l) => !AGRUPADOR.test(semAcento(l.texto).replace(MARCADOR, ''))
  );
  const margemDireita = Math.max(0, ...linhas.map((l) => l.fim));
  const titulos = [...TITULOS, ...programasDoApp.map(semAcento)];

  const primeirasMetas = linhas.flatMap((l, i) =>
    Number(l.texto.match(META)?.[1]) === 1 ? [i] : []
  );
  const inicios: { linha: number; temTitulo: boolean }[] = [];
  primeirasMetas.forEach((metaUm, n) => {
    const minimo = n ? primeirasMetas[n - 1] + 1 : 0;
    const linha = acharTitulo(linhas, metaUm, minimo, titulos);
    inicios.push({
      linha,
      temTitulo:
        linha < metaUm &&
        !PROCEDIMENTO.test(linhas[linha].texto) &&
        !TABELA.test(linhas[linha].texto),
    });
  });

  const programas = inicios.map(({ linha, temTitulo }, n) => {
    const proximo = inicios[n + 1]?.linha ?? linhas.length;
    const corpo = linhas.slice(linha, proximo);
    const fim = corpo.findIndex((l, i) => i > 0 && FIM_DOS_PROGRAMAS.test(l.texto.replace(MARCADOR, '')));
    return lerPrograma(fim > 0 ? corpo.slice(0, fim) : corpo, temTitulo, margemDireita);
  });

  return {
    paciente: nome ? espacos(nome[1]) : '',
    nascimento: nascimento ? paraIso(nascimento[1], nascimento[2], nascimento[3]) : '',
    data: noTitulo
      ? paraIso(noTitulo[1], noTitulo[2], noTitulo[3])
      : porExtenso && mes >= 0
      ? paraIso(porExtenso[1], String(mes + 1), porExtenso[3])
      : '',
    paginas,
    programas,
  };
};
