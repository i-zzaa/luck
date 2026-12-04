import { describe, expect, it } from 'vitest';
import moment from 'moment';
import { sessaoComMetas } from './SessaoCard';

const dia = (offset: number) => moment().add(offset, 'days').format('YYYY-MM-DD');
const sessao = (extra: any = {}) => ({
  date: dia(0),
  isAttended: false,
  statusEventos: { codigo: 'confirmado' },
  ...extra,
});

describe('sessaoComMetas', () => {
  it('mostra em sessão de hoje ou futura que ainda vai acontecer', () => {
    expect(sessaoComMetas(sessao())).toBe(true);
    expect(sessaoComMetas(sessao({ date: dia(3), statusEventos: { codigo: 'avisar' } }))).toBe(true);
  });

  it('não depende do podeEditarMetas do backend', () => {
    expect(sessaoComMetas(sessao({ podeEditarMetas: false }))).toBe(true);
  });

  it('esconde em sessão atendida ou de dia passado', () => {
    expect(sessaoComMetas(sessao({ isAttended: true }))).toBe(false);
    expect(sessaoComMetas(sessao({ date: dia(-1) }))).toBe(false);
  });

  it.each([
    'atendido',
    'falta',
    'atestado',
    'cancelado_com_antecedencia',
    'cancelado_sem_antecedencia',
    'cancelado_terapeuta',
    'cancelado_clinica',
    'terapeuta_ferias',
    'feriado',
  ])('esconde com status %s', (codigo) => {
    expect(sessaoComMetas(sessao({ statusEventos: { codigo } }))).toBe(false);
  });

  it('esconde em horário livre', () => {
    expect(sessaoComMetas({ tipo: 'livre', date: dia(0) })).toBe(false);
  });
});
