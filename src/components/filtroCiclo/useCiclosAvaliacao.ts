import { useCallback, useEffect, useState } from 'react';
import { api } from '../../server';
import { useToast } from '../../contexts/toast';
import { buildErrorToast } from '../../util/error';

// Ciclo de avaliação do paciente (reavaliação a cada 6 meses): vale para
// Portage, VB-MAPP, Manual e PEI. Só o aberto é editável; abrir um novo
// conclui o aberto, que passa a ser só leitura.
export interface CicloAvaliacao {
  id: number;
  numero: number;
  inicio: string; // YYYY-MM-DD
  fim: string | null;
  aberto: boolean;
  editavel: boolean;
  reavaliacaoEm: string | null;
  // Negativo: a reavaliação já venceu.
  diasParaReavaliacao: number | null;
}

const lista = (data: any): CicloAvaliacao[] => {
  const valor = data?.data ?? data;
  return Array.isArray(valor) ? valor : [];
};

// Cada tela (Protocolo, PEI) abre sempre no ciclo aberto do paciente.
export function useCiclosAvaliacao(pacienteId?: number | string | null) {
  const { renderToast } = useToast();
  const [ciclos, setCiclos] = useState<CicloAvaliacao[]>([]);
  const [selecionadoId, setSelecionadoId] = useState<number | null>(null);
  // Já tentou carregar os ciclos do paciente atual (deu certo ou não). As
  // telas esperam isso para não buscar o protocolo duas vezes.
  const [pronto, setPronto] = useState(false);
  const [abrindo, setAbrindo] = useState(false);
  const [ajustando, setAjustando] = useState(false);

  useEffect(() => {
    setCiclos([]);
    setSelecionadoId(null);
    setPronto(false);
    if (!pacienteId) return;

    let ativo = true;
    api
      .get(`ciclo-avaliacao/${pacienteId}`)
      .then(({ data }) => {
        if (!ativo) return;
        const recebidos = lista(data);
        setCiclos(recebidos);
        setSelecionadoId(recebidos.find((c) => c.aberto)?.id ?? recebidos[0]?.id ?? null);
      })
      .catch(() => {
        // Sem ciclos (API antiga, falha de rede): as telas seguem como
        // antes, gravando no ciclo aberto do servidor.
      })
      .finally(() => {
        if (ativo) setPronto(true);
      });

    return () => {
      ativo = false;
    };
  }, [pacienteId]);

  const ciclo = ciclos.find((c) => c.id === selecionadoId) ?? null;
  const aberto = ciclos.find((c) => c.aberto) ?? null;

  const abrirNovo = useCallback(async (): Promise<boolean> => {
    if (!pacienteId) return false;
    setAbrindo(true);
    try {
      const { data } = await api.post(`ciclo-avaliacao/${pacienteId}/novo`, {
        cicloAtualId: aberto?.id,
      });
      const recebidos = lista(data);
      const novo = recebidos.find((c) => c.aberto);
      setCiclos(recebidos);
      setSelecionadoId(novo?.id ?? null);
      renderToast({
        type: 'success',
        title: `Ciclo ${novo?.numero ?? ''} aberto`,
        message: aberto
          ? `O ciclo ${aberto.numero} agora é somente leitura.`
          : 'O ciclo anterior agora é somente leitura.',
        open: true,
      });
      return true;
    } catch (error) {
      renderToast(buildErrorToast(error, 'Não foi possível abrir o novo ciclo.'));
      return false;
    } finally {
      setAbrindo(false);
    }
  }, [pacienteId, aberto, renderToast]);

  // Data da avaliação do ciclo aberto (YYYY-MM-DD): a reavaliação conta dela.
  const ajustarInicio = useCallback(
    async (inicio: string): Promise<boolean> => {
      if (!pacienteId || !aberto) return false;
      setAjustando(true);
      try {
        const { data } = await api.put(`ciclo-avaliacao/${pacienteId}/inicio`, {
          cicloId: aberto.id,
          inicio,
        });
        setCiclos(lista(data));
        renderToast({
          type: 'success',
          title: 'Data da avaliação ajustada',
          message: `A reavaliação do ciclo ${aberto.numero} foi recalculada.`,
          open: true,
        });
        return true;
      } catch (error) {
        renderToast(buildErrorToast(error, 'Não foi possível ajustar a data da avaliação.'));
        return false;
      } finally {
        setAjustando(false);
      }
    },
    [pacienteId, aberto, renderToast]
  );

  return {
    ciclos,
    ciclo,
    aberto,
    pronto,
    abrindo,
    ajustando,
    // Sem ciclo carregado, a tela se comporta como antes (editável).
    somenteLeitura: Boolean(ciclo && !ciclo.editavel),
    escolher: setSelecionadoId,
    irParaAberto: () => setSelecionadoId(aberto?.id ?? null),
    abrirNovo,
    ajustarInicio,
  };
}

export type CiclosAvaliacao = ReturnType<typeof useCiclosAvaliacao>;
