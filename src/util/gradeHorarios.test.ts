import { describe, expect, it } from 'vitest';
import { intervaloDaGrade, posicionar } from './gradeHorarios';

const sessao = (start: string, end: string) => ({ data: { start, end } });

describe('posicionar', () => {
  it('sessões seguidas ocupam a coluna inteira', () => {
    const r = posicionar([sessao('09:00', '10:00'), sessao('08:00', '09:00')]);
    expect(r.map((p) => [p.inicio, p.faixa, p.faixas])).toEqual([
      [480, 0, 1],
      [540, 0, 1],
    ]);
  });

  it('sessões no mesmo horário dividem a largura', () => {
    const r = posicionar([sessao('08:00', '09:00'), sessao('08:30', '09:30'), sessao('10:00', '11:00')]);
    expect(r.map((p) => [p.faixa, p.faixas])).toEqual([
      [0, 2],
      [1, 2],
      [0, 1],
    ]);
  });

  it('lê o horário livre, ignora item sem horário e cobre fim ausente', () => {
    const r = posicionar([{ tipo: 'livre', start: '08:00', end: '08:40' }, { data: {} }, sessao('09:00', '')]);
    expect(r.map((p) => [p.inicio, p.fim])).toEqual([
      [480, 520],
      [540, 590],
    ]);
  });
});

describe('intervaloDaGrade', () => {
  it('vai das 8h às 18h e estica quando precisa', () => {
    expect(intervaloDaGrade([])).toEqual({ de: 8, ate: 18 });
    expect(intervaloDaGrade([sessao('07:30', '08:20'), sessao('18:00', '18:50')])).toEqual({ de: 7, ate: 19 });
  });
});
