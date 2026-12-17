import { describe, expect, it } from 'vitest';
import { lerRelatorio, Linha, procedimentoDoTexto } from './lerRelatorio';

// Relatório inventado, com a forma dos relatórios da clínica.
const LARGURA = 500;
const linha = (pagina: number, texto: string, cheia = false): Linha => ({
  pagina,
  trechos: [{ texto, x: 50, fim: cheia ? LARGURA : Math.min(400, 50 + texto.length * 5) }],
});
const colunas = (pagina: number, ...textos: string[]): Linha => ({
  pagina,
  trechos: textos.flatMap((texto, i) =>
    texto ? [{ texto, x: 50 + i * 150, fim: 190 + i * 150 }] : []
  ),
});
const pagina = (n: number, linhas: Linha[]) => [
  linha(n, 'Cel: (00) 0000-0000'),
  ...linhas,
  linha(n, `Rua Inventada, 10 ${n}`),
];

const RELATORIO = [
  ...pagina(1, [
    linha(1, 'Relatório de Intervenção ABA – 05/03/2026'),
    linha(1, 'Nome: Helena Duarte Prado Data de Nascimento: 09/08/2020'),
    linha(1, '- Socialização:'),
    linha(1, 'Meta 1: dar tchau olhando para a terapeuta em todas as vezes que sair META', true),
    linha(1, 'ATINGIDA'),
    linha(1, 'Meta 2: esperar a vez EM AQUISIÇÃO'),
    linha(1, 'Meta 3: chamar um colega'),
  ]),
  ...pagina(2, [
    linha(2, 'Operantes Verbais'),
    linha(2, 'Mando: (pedir o que quer)'),
    linha(2, 'PROCEDIMENTO DE ENSINO: Ensino Naturalista ou Treino de Tentativa Discreta (DTT)'),
    colunas(2, 'SD (estímulo discriminativo):', 'Resposta', 'SR+ (estímulo reforçador positivo)'),
    colunas(2, 'item à', 'pedir', 'ganhar o'),
    colunas(2, 'vista', '', 'item'),
    linha(2, 'Meta 1: pedir ações:'),
    linha(2, '- abrir META ATINGIDA'),
    linha(2, '- fechar EM AQUISIÇÃO'),
    linha(2, 'Meta 2: pedir ajuda META ATINGIDA'),
    linha(2, 'Meta 2: pedir pausa META ATINGIDA'),
    linha(2, 'CONTINUAR ATÉ O FIM DO ANO'),
  ]),
  ...pagina(3, [
    linha(3, '- Percepção (Emparelhamento):'),
    linha(3, 'PROCEDIMENTO DE ENSINO:'),
    linha(3, 'Meta 1: parear cores:'),
    linha(3, '- azul META ATINGIDA'),
    linha(3, '- verde'),
    linha(3, 'INFLEXIBILIDADE MENTAL'),
    linha(3, 'Meta 2: isto não é meta'),
  ]),
];

describe('lerRelatorio', () => {
  const lido = lerRelatorio(RELATORIO);
  const [socializacao, mando, percepcao] = lido.programas;

  it('lê paciente, nascimento, data e páginas', () => {
    expect(lido).toMatchObject({
      paciente: 'Helena Duarte Prado',
      nascimento: '2020-08-09',
      data: '2026-03-05',
      paginas: 3,
    });
  });

  it('separa os programas pelo título', () => {
    expect(lido.programas.map((p) => p.nome)).toEqual([
      'Socialização',
      'Mando',
      'Percepção (Emparelhamento)',
    ]);
    expect(percepcao.paginas).toEqual([3, 3]);
  });

  it('junta status quebrado em duas linhas e deixa null o que não tem', () => {
    expect(socializacao.metas).toEqual([
      {
        texto: 'dar tchau olhando para a terapeuta em todas as vezes que sair',
        status: 'atingida',
        itens: [],
        observacao: '',
      },
      { texto: 'esperar a vez', status: 'aquisicao', itens: [], observacao: '' },
      { texto: 'chamar um colega', status: null, itens: [], observacao: '' },
    ]);
  });

  it('lê a tabela SD, Resposta e SR+ por coluna', () => {
    expect(mando).toMatchObject({
      procedimentoEnsinoId: 3,
      estimuloDiscriminativo: 'item à vista',
      resposta: 'pedir',
      estimuloReforcadorPositivo: 'ganhar o item',
    });
  });

  it('lê itens, meta com número repetido e recado em maiúsculas', () => {
    expect(mando.metas).toHaveLength(3);
    expect(mando.metas[0]).toMatchObject({
      texto: 'pedir ações',
      status: 'aquisicao',
      itens: [
        { texto: 'abrir', status: 'atingida' },
        { texto: 'fechar', status: 'aquisicao' },
      ],
    });
    expect(mando.metas[2]).toMatchObject({
      texto: 'pedir pausa',
      observacao: 'CONTINUAR ATÉ O FIM DO ANO',
    });
  });

  it('não supõe nada: procedimento vazio e item sem status ficam em branco', () => {
    expect(percepcao.procedimentoEnsinoId).toBeNull();
    expect(percepcao.estimuloDiscriminativo).toBe('');
    expect(percepcao.metas).toEqual([
      {
        texto: 'parear cores',
        status: null,
        itens: [
          { texto: 'azul', status: 'atingida' },
          { texto: 'verde', status: null },
        ],
        observacao: '',
      },
    ]);
  });

  it('sem metas, não inventa programa', () => {
    expect(lerRelatorio([linha(1, 'Um texto qualquer')]).programas).toEqual([]);
    expect(lerRelatorio([]).programas).toEqual([]);
  });
});

describe('procedimentoDoTexto', () => {
  it.each([
    ['Treino de Tentativa Discreta (DTT)', 1],
    ['Ensino Naturalista', 2],
    ['Ensino Naturalista ou DTT', 3],
    ['', null],
  ])('%s', (texto, id) => expect(procedimentoDoTexto(texto)).toBe(id));
});

describe('tabela do Portage', () => {
  const celula = (texto: string, meio: number) => ({
    texto,
    x: meio - texto.length * 2.5,
    fim: meio + texto.length * 2.5,
  });
  // O título da primeira avaliação cobre também a coluna das idades.
  const CENTROS = [190, 290, 390];
  const titulos = (...textos: string[]): Linha => ({
    pagina: 1,
    trechos: textos.map((t, i) => celula(t, i ? CENTROS[i] : 120)),
  });
  const faixa = (rotulo: string, ...valores: string[]): Linha => ({
    pagina: 1,
    trechos: [
      celula(rotulo, 80),
      ...valores.flatMap((v, i) => (v ? [celula(v, CENTROS[i])] : [])),
    ],
  });
  const ler = (...linhas: Linha[]) => lerRelatorio(linhas).portage;
  const valores = (a: { valores: any[] }) =>
    a.valores.map((v) => v.ilegivel ?? (v.percentual === null ? 'na' : v.percentual));

  it('uma avaliação por coluna, com as duas áreas juntas', () => {
    const lidas = ler(
      linha(1, 'Socialização'),
      titulos('avaliação 03/2024', 'reavaliação 09/2024', 'reavaliação 04/2026'),
      faixa('0 a 1 ano', '60%', '75%', '100%'),
      faixa('1 a 2 anos', 'Não apli.', '79ˆ', '66%'),
      faixa('2 a 3 anos', '', '', '27%'),
      linha(1, 'Cognição'),
      titulos('avaliação 03/2024', 'reavaliação 09/2024', 'reavaliação 04/2026'),
      faixa('0 a 1 ano', '92%', '95%', '100%'),
      linha(1, 'Marcos do Desenvolvimento')
    );
    expect(lidas.map((a) => a.mes)).toEqual(['2024-03', '2024-09', '2026-04']);
    expect(lidas.map(valores)).toEqual([
      [60, 'na', 92],
      [75, '79ˆ', 95],
      [100, 66, 27, 100],
    ]);
  });

  it('em branco no meio da coluna é pergunta, não “não avaliada”', () => {
    const [primeira] = ler(
      linha(1, 'Socialização'),
      titulos('avaliação 03/2024', 'reavaliação 09/2024', 'reavaliação 04/2026'),
      faixa('0 a 1 ano', '60%', '75%', '100%'),
      faixa('1 a 2 anos', '', '80%', '90%'),
      faixa('2 a 3 anos', '50%', '70%', '130%')
    );
    expect(primeira.valores[1]).toMatchObject({ faixa: '1 a 2', ilegivel: '' });
  });

  it('mês ilegível numa área vale o da outra; nas duas, fica vazio', () => {
    const tabela = (mesCognicao: string) =>
      ler(
        linha(1, 'Socialização'),
        titulos('avaliação 0?/2024', 'reavaliação 09/2024'),
        faixa('0 a 1 ano', '60%', '75%'),
        linha(1, 'Cognição'),
        titulos(`avaliação ${mesCognicao}`, 'reavaliação 09/2024'),
        faixa('0 a 1 ano', '50%', '70%')
      );
    expect(tabela('03/2024').map((a) => a.mes)).toEqual(['2024-03', '2024-09']);
    expect(tabela('0?/2024').map((a) => a.mes)).toEqual(['', '2024-09']);
    expect(tabela('0?/2024').map(valores)).toEqual([[60, 50], [75, 70]]);
  });

  it('relatório sem a tabela', () => {
    expect(lerRelatorio(RELATORIO).portage).toEqual([]);
  });
});
