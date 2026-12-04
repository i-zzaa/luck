import { describe, expect, it } from 'vitest';
import { classificarStatus, getStatusClass, seloDaSessao } from './status';

describe('classificarStatus', () => {
  it('classifica pelo codigo estável do backend', () => {
    expect(classificarStatus({ codigo: 'falta', nome: 'Qualquer coisa' })).toBe('falta');
    expect(classificarStatus({ codigo: 'ATESTADO' })).toBe('atestado');
    expect(classificarStatus({ codigo: 'atendido' })).toBe('atendido');
  });

  it('não infere mais a categoria pelo nome livre', () => {
    expect(classificarStatus({ nome: 'Atendido' })).toBe('outro');
  });

  it('retorna "outro" pra codigo desconhecido ou ausente', () => {
    expect(classificarStatus({ codigo: 'confirmado' })).toBe('outro');
    expect(classificarStatus(undefined)).toBe('outro');
  });
});

describe('getStatusClass', () => {
  it('devolve uma classe diferente pra cada categoria', () => {
    const falta = getStatusClass({ codigo: 'falta' });
    const atestado = getStatusClass({ codigo: 'atestado' });
    const atendido = getStatusClass({ codigo: 'atendido' });
    const outro = getStatusClass({ codigo: 'confirmado' });

    expect(falta).toContain('bg-red-400');
    expect(atestado).toContain('bg-yellow-400');
    expect(atendido).toContain('bg-gray-300');
    expect(outro).toBe(atendido); // "outro" e "atendido" compartilham a mesma classe hoje
  });
});

describe('seloDaSessao', () => {
  it('sessão gravada de evento cancelado não vira "Atendida"', () => {
    const selo = seloDaSessao({ codigo: 'cancelado_com_antecedencia', nome: 'Cancelado c/ Antecedência ' }, true);
    expect(selo?.label).toBe('Cancelado c/ Antecedência');
  });

  it('falta e atestado prevalecem sobre a sessão gravada', () => {
    expect(seloDaSessao({ codigo: 'falta', nome: 'Falta' }, true)?.label).toBe('Falta');
    expect(seloDaSessao({ codigo: 'atestado', nome: 'Atestado' }, true)?.label).toBe('Atestado');
  });

  it('status atendido ou sessão gravada com status neutro é "Atendida"', () => {
    expect(seloDaSessao({ codigo: 'atendido', nome: 'Atendido' }, false)?.label).toBe('Atendida');
    expect(seloDaSessao({ codigo: 'agendado', nome: 'Agendado' }, true)?.label).toBe('Atendida');
  });

  it('sessão nova mostra o nome do status, ou nada', () => {
    expect(seloDaSessao({ codigo: 'agendado', nome: 'Agendado' }, false)?.label).toBe('Agendado');
    expect(seloDaSessao(undefined, false)).toBeNull();
  });
});
