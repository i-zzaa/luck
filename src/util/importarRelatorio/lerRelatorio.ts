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

export interface CelulaPortage {
  categoria: string;
  faixa: string;
  // null: "Não se aplica" no relatório. Faixa em branco não entra na lista.
  percentual: number | null;
  // O que está escrito quando não deu para ler a porcentagem ('' se em
  // branco no meio da coluna): alguém precisa informar.
  ilegivel?: string;
}

/** Uma coluna da tabela do Portage: a avaliação de um mês. */
export interface AvaliacaoPortageLida {
  mes: string; // YYYY-MM, ou '' se não deu para ler
  valores: CelulaPortage[];
}

export interface RelatorioLido {
  paciente: string;
  nascimento: string; // YYYY-MM-DD
  data: string; // YYYY-MM-DD
  paginas: number;
  portage: AvaliacaoPortageLida[];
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

export const AREAS_PORTAGE = ['Socialização', 'Cognição'];
export const FAIXAS_PORTAGE = ['0 a 1', '1 a 2', '2 a 3', '3 a 4', '4 a 5', '5 a 6'];

const AVALIACAO = /(?:re)?avalia[cç][aã]o/gi;
const FAIXA = /^(\d)\s*a\s*(\d)(?:\s*anos?)?(?!\S)/i;

const mesDoTexto = (texto: string) => {
  const achado = texto.match(/(\d{1,2})\s*\/\s*(\d{4})/);
  if (!achado || Number(achado[1]) < 1 || Number(achado[1]) > 12) return '';
  return `${achado[2]}-${achado[1].padStart(2, '0')}`;
};

const centro = ({ x, fim }: { x: number; fim: number }) => (x + fim) / 2;
const mediana = (valores: number[]) =>
  [...valores].sort((a, b) => a - b)[Math.floor(valores.length / 2)];

// Palavras de uma mesma célula (“Não” + “apli.”, “79” + “%”) juntas.
const celulasDaLinha = (linha: LinhaTexto): Trecho[] => {
  const ESPACO_DE_PALAVRA = 8;
  return linha.trechos.reduce<Trecho[]>((celulas, trecho) => {
    const anterior = celulas[celulas.length - 1];
    if (anterior && trecho.x - anterior.fim < ESPACO_DE_PALAVRA) {
      celulas[celulas.length - 1] = {
        x: anterior.x,
        fim: trecho.fim,
        texto: espacos(`${anterior.texto} ${trecho.texto}`),
      };
      return celulas;
    }
    return [...celulas, trecho];
  }, []);
};

const lerCelula = (texto: string): Pick<CelulaPortage, 'percentual' | 'ilegivel'> | null => {
  const limpo = espacos(texto);
  if (!limpo || /^[-–—]+$/.test(limpo)) return null;
  if (/^(nao (se )?apl|n\/?a$)/.test(semAcento(limpo))) return { percentual: null };
  const numero = limpo.match(/^(\d{1,3})\s*%$/);
  if (numero && Number(numero[1]) <= 100) return { percentual: Number(numero[1]) };
  return { percentual: null, ilegivel: limpo };
};

// Uma área da tabela: título, linha dos meses e uma linha por faixa.
const lerAreaPortage = (
  categoria: string,
  cabecalho: LinhaTexto,
  linhas: LinhaTexto[]
): AvaliacaoPortageLida[] => {
  const meses = cabecalho.texto.split(AVALIACAO).slice(1).map(mesDoTexto);
  const faixas = linhas.map((linha) => {
    const [rotulo, ...celulas] = celulasDaLinha(linha);
    const [, de, ate] = linha.texto.match(FAIXA) as RegExpMatchArray;
    // Rótulo e primeira porcentagem no mesmo trecho.
    const resto = espacos(rotulo.texto.replace(FAIXA, ''));
    return {
      faixa: `${de} a ${ate}`,
      celulas: resto ? [{ ...rotulo, x: rotulo.fim, texto: resto }, ...celulas] : celulas,
    };
  });

  // Onde fica cada coluna: pelas linhas completas. O título da primeira
  // também cobre a coluna das idades, então só serve se não houver outra.
  const completas = faixas.filter(({ celulas }) => celulas.length === meses.length);
  const titulos = celulasDaLinha(cabecalho);
  const centros = meses.map((_, i) =>
    completas.length
      ? mediana(completas.map(({ celulas }) => centro(celulas[i])))
      : titulos.length === meses.length
      ? centro(titulos[i])
      : null
  );
  const colunaDe = (celula: Trecho, ordem: number) => {
    if (centros.some((c) => c === null)) return ordem;
    const distancias = (centros as number[]).map((c) => Math.abs(c - centro(celula)));
    return distancias.indexOf(Math.min(...distancias));
  };

  return meses.map((mes, coluna) => {
    const textos = faixas.map(({ faixa, celulas }) => ({
      faixa,
      texto: celulas
        .filter((celula, i) =>
          celulas.length === meses.length ? i === coluna : colunaDe(celula, i) === coluna
        )
        .map(({ texto }) => texto)
        .join(' '),
    }));
    const ultima = textos.reduce((fim, { texto }, i) => (lerCelula(texto) ? i : fim), -1);
    return {
      mes,
      valores: textos.slice(0, ultima + 1).map(({ faixa, texto }) => ({
        categoria,
        faixa,
        // Em branco com idade maior preenchida: falta, não é “não avaliada”.
        ...(lerCelula(texto) ?? { percentual: null, ilegivel: '' }),
      })),
    };
  });
};

/** Tabela do Portage (Socialização e Cognição, uma coluna por avaliação). */
const lerPortage = (linhas: LinhaTexto[]): AvaliacaoPortageLida[] => {
  const avaliacoes: AvaliacaoPortageLida[] = [];
  linhas.forEach((cabecalho, i) => {
    const categoria = AREAS_PORTAGE.find(
      (area) => semAcento(area) === semAcento(linhas[i - 1]?.texto ?? '')
    );
    if (!categoria || !cabecalho.texto.match(AVALIACAO)) return;
    const fim = linhas.findIndex((l, j) => j > i && !FAIXA.test(l.texto));
    const faixas = linhas.slice(i + 1, fim < 0 ? undefined : fim);

    // A mesma coluna nas duas áreas é a mesma avaliação: se o mês só deu
    // para ler numa delas, vale para as duas.
    const antes = [...avaliacoes];
    lerAreaPortage(categoria, cabecalho, faixas).forEach((coluna, n) => {
      const mesma =
        antes.find(({ mes }) => mes && mes === coluna.mes) ??
        (antes[n] && (!antes[n].mes || !coluna.mes) ? antes[n] : undefined);
      if (mesma) {
        mesma.mes ||= coluna.mes;
        mesma.valores.push(...coluna.valores);
      } else if (coluna.valores.length) {
        avaliacoes.push(coluna);
      }
    });
  });
  return avaliacoes;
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
    portage: lerPortage(linhas),
    programas,
  };
};
