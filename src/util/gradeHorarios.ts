import { isSlotLivre } from './evento';

// Posição das sessões na grade de horários da Agenda (desktop).

export const horarioDe = (item: any) => ({
  inicio: String((isSlotLivre(item) ? item?.start : item?.data?.start) ?? ''),
  fim: String((isSlotLivre(item) ? item?.end : item?.data?.end) ?? ''),
});

export const emMinutos = (horario: string): number | null => {
  const partes = /^(\d{1,2}):(\d{2})/.exec(horario);
  return partes ? Number(partes[1]) * 60 + Number(partes[2]) : null;
};

export interface Posicionado {
  item: any;
  inicio: number;
  fim: number;
  // Sessões no mesmo horário dividem a largura da coluna.
  faixa: number;
  faixas: number;
}

const DURACAO_PADRAO = 50;

export const posicionar = (itens: any[] = []): Posicionado[] => {
  const ordenados = itens
    .map((item) => {
      const { inicio: i, fim: f } = horarioDe(item);
      const inicio = emMinutos(i);
      if (inicio === null) return null;
      const fim = emMinutos(f);
      return { item, inicio, fim: fim !== null && fim > inicio ? fim : inicio + DURACAO_PADRAO };
    })
    .filter((x): x is { item: any; inicio: number; fim: number } => x !== null)
    .sort((a, b) => a.inicio - b.inicio || a.fim - b.fim);

  const resultado: Posicionado[] = [];
  let grupo: Posicionado[] = [];
  let fimDasFaixas: number[] = [];

  const fecharGrupo = () => {
    grupo.forEach((p) => (p.faixas = fimDasFaixas.length));
    resultado.push(...grupo);
    grupo = [];
    fimDasFaixas = [];
  };

  ordenados.forEach((evento) => {
    if (fimDasFaixas.length && fimDasFaixas.every((fim) => fim <= evento.inicio)) fecharGrupo();
    const livre = fimDasFaixas.findIndex((fim) => fim <= evento.inicio);
    const faixa = livre === -1 ? fimDasFaixas.length : livre;
    fimDasFaixas[faixa] = evento.fim;
    grupo.push({ ...evento, faixa, faixas: 1 });
  });
  fecharGrupo();

  return resultado;
};

// Horas cheias que a grade mostra: 8h às 18h, esticando se houver sessão
// antes ou depois.
export const intervaloDaGrade = (itens: any[] = []) => {
  const eventos = posicionar(itens);
  return {
    de: Math.min(8, ...eventos.map((e) => Math.floor(e.inicio / 60))),
    ate: Math.max(18, ...eventos.map((e) => Math.ceil(e.fim / 60))),
  };
};
