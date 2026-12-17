import { describe, expect, it } from 'vitest';
import { Contexto, Importacao, iniciarImportacao, montarConfirmacao, pendencias } from './importacao';
import type { ItemOficial } from './itensOficiais';
import type { FolhaLida, Grade } from './lerQuadrados';

// Nível 1 com 2 programas e Nível 2 com 3, de 5 marcos cada.
let id = 0;
const itensOficiais: ItemOficial[] = [
  [1, 'Mando'], [1, 'Tato'], [2, 'Mando'], [2, 'Tato'], [2, 'Grupo'],
].flatMap(([nivel, programa]) =>
  Array.from({ length: 5 }, () => {
    id += 1;
    return {
      protocolo: 'vbmapp' as const,
      id,
      programaId: 1,
      programa: String(programa),
      nome: `Marco ${id}`,
      grupo: `Nível ${nivel}`,
    };
  })
);

const contexto: Contexto = {
  programas: [],
  programasDoPaciente: [],
  itensOficiais,
  itensRespondidos: [],
  mesesPortage: [],
  datasVbmapp: [],
  dataMaxima: '2026-12-17',
};

const grade = (colunas: number, marco: Grade['colunas'][0][0] = '1'): Grade => ({
  x0: 0, y0: 0, x1: 1, y1: 1,
  colunas: Array.from({ length: colunas }, () => [marco, '1', '0.5', '0', '0']),
});
const folha = (ano: string, data = '', grades = [grade(3), grade(2)]): FolhaLida => ({
  ano, data, grades,
});
const iniciar = (...folhas: FolhaLida[]) =>
  iniciarImportacao(
    { paciente: 'Helena', nascimento: '', data: '2026-03-05', paginas: 1, portage: [], programas: [] },
    'r.pdf',
    [],
    folhas,
    itensOficiais
  );
const chaves = (i: Importacao, c = contexto) => pendencias(i, c).map((p) => p.chave);

describe('folhas do VB-MAPP na importação', () => {
  it('cada quadrado vira o marco do nível, e a mais recente preenche a avaliação', () => {
    const i = iniciar(folha('2025', '2025-03-10'), folha('2026', '2026-04-10'));
    expect(chaves(i)).toEqual([]);
    const { vbmappFolhas, rascunho } = montarConfirmacao(i, contexto);
    expect(rascunho).toBeNull();
    expect(vbmappFolhas.map(({ data, preencher }) => [data, preencher])).toEqual([
      ['2025-03-10', false],
      ['2026-04-10', true],
    ]);
    expect(vbmappFolhas[0].respostas).toHaveLength(25);
    expect(vbmappFolhas[0].respostas).toContainEqual({ vbmappId: 8, resposta: '0.5' });
  });

  it('pede a data, o quadrado sem leitura e o nível que falta', () => {
    const i = iniciar(
      folha('2025', '', [grade(3), grade(2, null)]),
      folha('2026', '2026-04-10', [grade(2)])
    );
    expect(chaves(i)).toEqual(['v0-folhaData', 'v0-folhaNivel-1', 'v1-folhaNivel-2']);
  });

  it('nível não avaliado não entra', () => {
    const i = iniciar(folha('2026', '2026-04-10', [grade(2)]));
    i.vbmapp![0].niveis[0].avaliado = false;
    expect(chaves(i)).toEqual([]);
    expect(montarConfirmacao(i, contexto).vbmappFolhas[0].respostas).toHaveLength(10);
  });

  it('mesma data nas duas pergunta, e data já guardada não entra', () => {
    expect(chaves(iniciar(folha('2026', '2026-04-10'), folha('2026', '2026-04-10')))).toEqual([
      'v0-folhaData',
      'v1-folhaData',
    ]);
    const guardada = { ...contexto, datasVbmapp: ['2026-04-10'] };
    expect(montarConfirmacao(iniciar(folha('2026', '2026-04-10')), guardada).vbmappFolhas).toEqual([]);
  });

  it('a folha antiga nunca preenche a avaliação, mesmo importada antes ou sozinha', () => {
    const i = iniciar(folha('2025', '2025-03-10'), folha('2026'));
    const antes = montarConfirmacao(i, contexto);
    expect(antes.vbmappFolhas).toMatchObject([{ data: '2025-03-10', preencher: false }]);
    expect(antes.rascunho).toMatchObject({ vbmapp: [{ ano: '2026' }], vbmappPreenchido: false });

    const j = iniciar(folha('2025'), folha('2026', '2026-04-10'));
    const { rascunho } = montarConfirmacao(j, contexto);
    const resto = rascunho as Importacao;
    resto.vbmapp![0].data = '2025-03-10';
    expect(montarConfirmacao(resto, contexto).vbmappFolhas).toMatchObject([{ preencher: false }]);

    const k = iniciar(folha('2025', '2025-03-10'), folha('2026', '2026-04-10'));
    k.vbmapp![1].incluir = false;
    expect(montarConfirmacao(k, contexto).vbmappFolhas).toMatchObject([{ preencher: false }]);
  });

  it('folha de antes do ciclo aberto é só histórico', () => {
    const i = iniciar(folha('2026', '2026-04-10'));
    const { vbmappFolhas } = montarConfirmacao(i, { ...contexto, dataMinima: '2026-06-01' });
    expect(vbmappFolhas[0].preencher).toBe(false);
  });
});
