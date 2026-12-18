import { describe, expect, it } from 'vitest';
import {
  Contexto,
  diferencasDoPaciente,
  Importacao,
  iniciarImportacao,
  juntarLeituras,
  outroPaciente,
  montarConfirmacao,
  oficialDaMeta,
  pendencias,
  programasProntos,
} from './importacao';
import type { AvaliacaoPortageLida, ProgramaLido, RelatorioLido } from './lerRelatorio';

const programa = (nome: string, mudanca: Partial<ProgramaLido> = {}): ProgramaLido => ({
  nome,
  paginas: [1, 1],
  procedimentoEnsinoId: 1,
  estimuloDiscriminativo: 'SD',
  resposta: 'R',
  estimuloReforcadorPositivo: 'SR',
  metas: [{ texto: 'meta', status: 'atingida', itens: [], observacao: '' }],
  ...mudanca,
});

const lido = (
  programas: ProgramaLido[],
  portage: AvaliacaoPortageLida[] = []
): RelatorioLido => ({
  paciente: 'Helena Duarte Prado',
  nascimento: '2020-08-09',
  data: '2026-03-05',
  paginas: 3,
  portage,
  programas,
});

const contexto: Contexto = {
  programas: [
    { id: 1, nome: 'Lúdico', protocolo: 'manual' },
    { id: 2, nome: 'Pedagógico', protocolo: 'manual' },
    { id: 20, nome: 'MTS', protocolo: 'vbmapp' },
    { id: 22, nome: 'Ouvinte', protocolo: 'vbmapp' },
  ],
  itensOficiais: [
    {
      protocolo: 'vbmapp',
      id: 5,
      programaId: 22,
      programa: 'Ouvinte',
      nome: 'Seleciona itens por cor e forma em um arranjo de 6 estímulos (e.g., carro azul)',
      grupo: 'Nível 2',
    },
    {
      protocolo: 'portage',
      id: 5,
      programaId: 25,
      programa: 'Socialização',
      nome: 'Espera sua vez',
      grupo: '3 a 4 anos',
    },
  ],
  itensRespondidos: [],
  mesesPortage: [],
  datasVbmapp: [],
  programasDoPaciente: [2],
  dataMaxima: '2026-12-17',
};

const iniciar = (programas: ProgramaLido[]) =>
  iniciarImportacao(lido(programas), 'r.pdf', contexto.programas);
const chaves = (i: Importacao, c = contexto) => pendencias(i, c).map((p) => p.chave);

describe('pendências', () => {
  it('mesmo nome no Manual (sem acento) não pergunta', () => {
    const i = iniciar([programa('LUDICO')]);
    expect(i.programas[0].destino).toEqual({ tipo: 'existente', id: 1, nome: 'Lúdico' });
    expect(chaves(i)).toEqual([]);
  });

  it('nome que não existe, ou só parecido, pergunta', () => {
    expect(chaves(iniciar([programa('Robótica'), programa('Lúdico e motor')]))).toEqual([
      'p0-programa',
      'p1-programa',
    ]);
  });

  it('campo vazio, meta sem status e item sem status não seguram o programa', () => {
    const i = iniciar([
      programa('Lúdico', {
        resposta: ' ',
        metas: [
          {
            texto: 'meta',
            status: 'atingida',
            itens: [{ texto: 'item', status: null }],
            observacao: '',
          },
        ],
      }),
    ]);
    expect(chaves(i)).toEqual([]);
    expect(programasProntos(i, contexto)).toHaveLength(1);
    expect(montarConfirmacao(i, contexto).programas[0]).toMatchObject({
      resposta: '',
      metas: [{ texto: 'meta', status: 'atingida', itens: [{ texto: 'item', status: null }] }],
    });
  });

  it('programa que o paciente já tem não pede nada nem entra', () => {
    const i = iniciar([programa('Pedagógico', { resposta: '' })]);
    expect(chaves(i)).toEqual([]);
    expect(programasProntos(i, contexto)).toEqual([]);
  });

  it('data vazia, futura ou antes do ciclo pede a data', () => {
    const i = iniciar([programa('Lúdico')]);
    expect(chaves({ ...i, data: '' })).toEqual(['data']);
    expect(chaves({ ...i, data: '2027-01-01' })).toEqual(['data']);
    expect(chaves(i, { ...contexto, dataMinima: '2026-06-01' })).toEqual(['data']);
    expect(chaves({ ...i, data: '', usarData: false })).toEqual([]);
  });

  it('dois programas com o mesmo destino voltam a perguntar', () => {
    const i = iniciar([programa('Lúdico'), programa('lúdico')]);
    expect(chaves(i)).toEqual(['p0-programa', 'p1-programa']);
  });
});

describe('Portage, VB-MAPP ou Manual', () => {
  const meta = (texto: string, status: 'atingida' | 'aquisicao' = 'atingida') => ({
    texto,
    status,
    itens: [],
    observacao: '',
  });

  it('reconhece o programa do protocolo; nome parecido só sugere', () => {
    const i = iniciar([programa('Responder de Ouvinte'), programa('Percepção (Emparelhamento)')]);
    expect(i.programas[0].destino).toMatchObject({ id: 22, nome: 'Ouvinte' });
    expect(i.programas[1].destino).toBeNull();
    expect(chaves(i)).toEqual(['p1-programa']);
  });

  it('meta igual ao item é oficial; parecida pergunta; sem parecido é do Manual', () => {
    const i = iniciar([
      programa('Ouvinte', {
        metas: [meta('espera sua vez'), meta('Selecionar itens por cor e forma'), meta('Cantar')],
      }),
    ]);
    const [p] = i.programas;
    expect(p.metas.map((m) => oficialDaMeta(m, p, contexto))).toEqual([
      'portage-5',
      undefined,
      null,
    ]);
    expect(chaves(i)).toEqual(['p0-itens']);
  });

  it('item oficial sem resposta entra como meta escrita no programa', () => {
    const i = iniciar([
      programa('Ouvinte', { metas: [meta('Selecionar itens por cor e forma', 'aquisicao')] }),
    ]);
    i.programas[0].metas[0].oficial = 'vbmapp-5';
    expect(chaves(i)).toEqual([]);
    expect(montarConfirmacao(i, contexto).programas[0].metas[0]).not.toHaveProperty('oficial');
  });

  it('com a resposta, vira resposta da avaliação e a redação do relatório vai na observação', () => {
    const i = iniciar([
      programa('Ouvinte', { metas: [meta('Selecionar itens por cor e forma', 'aquisicao')] }),
    ]);
    i.programas[0].metas[0].oficial = 'vbmapp-5';
    i.programas[0].metas[0].resposta = '0.5';
    expect(montarConfirmacao(i, contexto).programas[0].metas).toEqual([
      {
        texto: 'Selecionar itens por cor e forma',
        status: 'aquisicao',
        observacao: 'No relatório: Selecionar itens por cor e forma',
        itens: [],
        oficial: { protocolo: 'vbmapp', id: 5 },
        resposta: '0.5',
      },
    ]);
  });

  it('duas metas no mesmo item voltam a perguntar', () => {
    const i = iniciar([programa('Ouvinte', { metas: [meta('a b'), meta('c d')] })]);
    i.programas[0].metas.forEach((m) => {
      m.oficial = 'vbmapp-5';
    });
    expect(chaves(i)).toEqual(['p0-itens']);
  });

  it('item já respondido não entra de novo', () => {
    const i = iniciar([programa('Ouvinte', { metas: [meta('Espera sua vez')] })]);
    const respondido = { ...contexto, itensRespondidos: ['portage-5'] };
    expect(programasProntos(i, contexto)).toHaveLength(1);
    expect(programasProntos(i, respondido)).toHaveLength(0);
    expect(chaves(i, respondido)).toEqual([]);
  });

  it('em programa do Manual, nenhuma meta é oficial', () => {
    const i = iniciar([programa('Lúdico', { metas: [meta('Espera sua vez')] })]);
    expect(montarConfirmacao(i, contexto).programas[0].metas[0]).not.toHaveProperty('oficial');
  });
});

describe('montarConfirmacao', () => {
  it('manda os prontos e guarda os incompletos, sem reaplicar a data', () => {
    const i = iniciar([programa('Lúdico'), programa('Mando')]);
    const corpo = montarConfirmacao(i, contexto, 7);

    expect(corpo).toMatchObject({ cicloId: 7, dataAvaliacao: '2026-03-05' });
    expect(corpo.programas).toEqual([
      {
        programaId: 1,
        procedimentoEnsinoId: 1,
        estimuloDiscriminativo: 'SD',
        resposta: 'R',
        estimuloReforcadorPositivo: 'SR',
        metas: [{ texto: 'meta', status: 'atingida', observacao: null, itens: [] }],
      },
    ]);
    expect(corpo.rascunho?.programas.map((p) => p.nomePdf)).toEqual(['Mando']);
    expect(corpo.rascunho?.usarData).toBe(false);
  });

  it('programa novo vai pelo nome; tudo pronto não deixa rascunho', () => {
    const i = iniciar([programa('Mando')]);
    i.programas[0].destino = { tipo: 'novo', nome: 'Mando' };
    const corpo = montarConfirmacao(i, contexto);
    expect(corpo.programas[0]).toMatchObject({ programaNovo: 'Mando' });
    expect(corpo.rascunho).toBeNull();
  });

  it('programa tirado da importação não vai nem fica guardado', () => {
    const i = iniciar([programa('Lúdico'), programa('Mando')]);
    i.programas[1].incluir = false;
    const corpo = montarConfirmacao(i, contexto);
    expect(corpo.programas).toHaveLength(1);
    expect(corpo.rascunho).toBeNull();
  });
});

describe('diferencasDoPaciente', () => {
  const i = iniciar([]);
  it('confere sem acento e com a data nos dois formatos', () => {
    expect(
      diferencasDoPaciente(i, { nome: 'HELENA DUARTE PRADO', dataNascimento: '09/08/2020' })
    ).toEqual([]);
    expect(
      diferencasDoPaciente(i, { nome: 'Helena Duarte Prado', dataNascimento: '2020-08-09' })
    ).toEqual([]);
  });
  it('aponta nome e nascimento diferentes', () => {
    expect(
      diferencasDoPaciente(i, { nome: 'Outra Pessoa', dataNascimento: '2019-01-01' })
    ).toEqual(['nome', 'nascimento']);
  });
});

describe('histórico do Portage', () => {
  const avaliacao = (mes: string, ilegivel?: string): AvaliacaoPortageLida => ({
    mes,
    valores: [
      { categoria: 'Socialização', faixa: '0 a 1', percentual: 60 },
      {
        categoria: 'Cognição',
        faixa: '0 a 1',
        percentual: null,
        ...(ilegivel === undefined ? {} : { ilegivel }),
      },
    ],
  });
  const comPortage = (...portage: AvaliacaoPortageLida[]) =>
    iniciarImportacao(lido([], portage), 'r.pdf', contexto.programas);

  it('pergunta o ilegível, o mês que falta, o futuro e o repetido', () => {
    expect(chaves(comPortage(avaliacao('2024-03'), avaliacao('2024-09', '79ˆ')))).toEqual([
      'a1-portage',
    ]);
    expect(chaves(comPortage(avaliacao(''), avaliacao('2027-01')))).toEqual([
      'a0-portage',
      'a1-portage',
    ]);
    expect(chaves(comPortage(avaliacao('2024-03'), avaliacao('2024-03')))).toHaveLength(2);
  });

  it('manda o que está pronto e guarda o resto', () => {
    const corpo = montarConfirmacao(
      comPortage(avaliacao('2024-03'), avaliacao('2024-09', '79ˆ')),
      contexto
    );
    expect(corpo.programas).toEqual([]);
    expect(corpo.portageHistorico).toEqual([avaliacao('2024-03')]);
    expect(corpo.rascunho?.portage?.map((a) => a.mes)).toEqual(['2024-09']);
  });

  it('mês já guardado e histórico recusado não entram', () => {
    const i = comPortage(avaliacao('2024-03', '79ˆ'), avaliacao('2024-09'));
    const c = { ...contexto, mesesPortage: ['2024-03'] };
    expect(chaves(i, c)).toEqual([]);
    expect(montarConfirmacao(i, c).portageHistorico.map((a) => a.mes)).toEqual(['2024-09']);
    expect(montarConfirmacao({ ...i, incluirPortage: false }, contexto)).toMatchObject({
      portageHistorico: [],
      rascunho: null,
    });
  });
});

describe('vários relatórios do mesmo paciente', () => {
  const avaliacao = (mes: string, percentual: number): AvaliacaoPortageLida => ({
    mes,
    valores: [{ categoria: 'Socialização', faixa: '0 a 1 ano', percentual }],
  });
  const folha = (ano: string, data = '') => ({ ano, data, grades: [] });
  const leitura = (arquivo: string, mudanca: Partial<RelatorioLido>, folhas: any[] = []) => ({
    arquivo,
    lido: { ...lido([programa(arquivo)]), ...mudanca },
    folhas,
  });

  it('o mais recente é o PEI; Portage e VB-MAPP somam os de todos', () => {
    const junto = juntarLeituras([
      leitura(
        'r3.pdf',
        { data: '2026-03-05', portage: [avaliacao('2025-09', 80), avaliacao('2026-03', 90)] },
        [folha('2025'), folha('2026')]
      ),
      leitura(
        'r1.pdf',
        { data: '2025-03-10', portage: [avaliacao('2025-03', 50), avaliacao('2025-09', 70)] },
        [folha('2024'), folha('2025')]
      ),
    ]);
    expect(junto.arquivo).toBe('r1.pdf, r3.pdf');
    expect(junto.lido.data).toBe('2026-03-05');
    expect(junto.lido.programas.map((p) => p.nome)).toEqual(['r3.pdf']);
    expect(junto.lido.portage.map((a) => [a.mes, a.valores[0].percentual])).toEqual([
      ['2025-03', 50],
      ['2025-09', 80],
      ['2026-03', 90],
    ]);
    expect(junto.folhas.map((f) => f.ano)).toEqual(['2024', '2025', '2026']);
    expect(junto.lido.paginas).toBe(6);
  });

  it('o PEI vem do mais recente que tem programas', () => {
    const junto = juntarLeituras([
      leitura('pei.pdf', { data: '2026-03-05' }),
      leitura('so-vbmapp.pdf', { data: '2026-06-01', programas: [] }, [folha('2026')]),
    ]);
    expect(junto.lido.programas.map((p) => p.nome)).toEqual(['pei.pdf']);
    expect(junto.lido.data).toBe('2026-03-05');
    expect(junto.folhas).toHaveLength(1);
  });

  it('mês ilegível só do mais recente', () => {
    const junto = juntarLeituras([
      leitura('antigo.pdf', { data: '2025-03-10', portage: [avaliacao('', 10)] }),
      leitura('novo.pdf', { data: '2026-03-05', portage: [avaliacao('2026-03', 90), avaliacao('', 20)] }),
    ]);
    expect(junto.lido.portage.map((a) => a.valores[0].percentual)).toEqual([90, 20]);
  });

  it('aponta o PDF de outro paciente', () => {
    expect(
      outroPaciente([
        leitura('a.pdf', {}),
        leitura('b.pdf', { paciente: 'HELENA DUARTE PRADO' }),
        leitura('c.pdf', { paciente: '' }),
      ])
    ).toBeNull();
    expect(outroPaciente([leitura('a.pdf', {}), leitura('b.pdf', { paciente: 'Caio Bastos' })])).toBe(
      'b.pdf'
    );
  });
});
