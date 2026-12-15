import { describe, expect, it } from 'vitest';
import { colunaVbmapp, linhasDaGrade, marcosVbmapp } from './marcosVbmapp';

const slot = (atividade: string) => ({ atividade, preenchimento: 'cheio' as const });
const comDez = (...nomes: string[]) =>
  Array.from({ length: 10 }, (_, i) => (nomes[i] ? slot(nomes[i]) : null));

describe('grade do VB-MAPP', () => {
  it('mostra 5 marcos, não os 10 slots do servidor', () => {
    expect(marcosVbmapp(comDez('1', '2', '3', '4', '5'))).toHaveLength(5);
    expect(marcosVbmapp(comDez('1'))).toEqual([slot('1'), null, null, null, null]);
  });

  it('coluna de cima para baixo termina no marco 1', () => {
    const coluna = colunaVbmapp(comDez('1', '2', '3', '4', '5'), 5);
    expect(coluna.map((s) => s?.atividade)).toEqual(['5', '4', '3', '2', '1']);
  });

  it('resposta de marco fora do cadastro não some e alinha as colunas', () => {
    const niveis = [
      {
        sessoes: [
          { programas: [{ slots: comDez('1', '2', '3', '4', '5', 'antigo') }, { slots: comDez('1') }] },
        ],
      },
    ];
    expect(linhasDaGrade(niveis)).toBe(6);
    const coluna = colunaVbmapp(comDez('1'), 6);
    expect(coluna).toHaveLength(6);
    expect(coluna[5]?.atividade).toBe('1');
  });
});
