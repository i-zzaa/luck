import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BottomSheet } from '../../components/bottomSheet';
import { LoadingHeron } from '../../components/loading';
import { PERMISSAO } from '../../constants/permissoes';
import { TIPO_PROTOCOLO } from '../../constants/protocolo';
import { permissionAuth } from '../../contexts/permission';
import { useToast } from '../../contexts/toast';
import { ProgramaPeiCard } from '../../pages/pei/ProgramaPeiCard';
import { CONSTANTES_ROUTERS } from '../../routes/OtherRoutes';
import { api, filter } from '../../server';
import { buildErrorToast } from '../../util/error';

// Aba de cada programa gravado no PEI (ver `protocolo` em PeiService.filtro):
// meta escrita à mão em Mando fica no VB-MAPP, em Socialização no Portage,
// como no relatório.
const ABA_DO_PROTOCOLO: Record<number, string> = {
  [TIPO_PROTOCOLO.portage]: 'portage',
  [TIPO_PROTOCOLO.vbMapp]: 'vbmapp',
  [TIPO_PROTOCOLO.pei]: 'manual',
};

/**
 * Os programas do PEI deste protocolo dentro do Protocolo de Avaliação:
 * procedimento, SD, Resposta, SR+ e metas escritas, como no relatório. A
 * supervisora edita aqui (trocar uma palavra da meta, completar o que o
 * relatório não trouxe) e o PEI mostra o mesmo.
 */
export function ProgramasDoPei({
  paciente,
  protocoloId,
  cicloId,
  somenteLeitura,
}: {
  paciente: any;
  protocoloId: number;
  cicloId: number | null;
  somenteLeitura: boolean;
}) {
  const navigate = useNavigate();
  const { renderToast } = useToast();
  const { hasPermition } = permissionAuth();
  const [itens, setItens] = useState<any[] | null>(null);
  const [aberto, setAberto] = useState<number | null>(null);
  const [excluindo, setExcluindo] = useState<any>(null);
  const manual = protocoloId === TIPO_PROTOCOLO.pei;

  const carregar = useCallback(async () => {
    setItens(null);
    try {
      const { data }: any = await filter('pei', {
        paciente,
        protocoloId: { id: TIPO_PROTOCOLO.pei },
        comTabelaComparativa: true,
        ...(cicloId ? { cicloId } : {}),
      });
      setItens(
        (data?.itens || []).filter(
          (item: any) => (item?.protocolo ?? 'manual') === ABA_DO_PROTOCOLO[protocoloId]
        )
      );
    } catch (error) {
      setItens([]);
      renderToast(buildErrorToast(error, 'Não foi possível buscar os programas do PEI.'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paciente?.id, protocoloId, cicloId]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const editar = (item: any) =>
    navigate(`/${CONSTANTES_ROUTERS.PROTOCOLO}`, {
      state: {
        edit: true,
        item,
        programa: item.programa,
        tipoProtocolo: TIPO_PROTOCOLO.pei,
        // Ao salvar, volta para esta aba do Protocolo (não para o PEI).
        voltar: 'protocolo',
        voltarProtocolo: protocoloId,
      },
    });

  const excluir = async (item: any) => {
    setExcluindo(null);
    try {
      await api.delete('pei', {
        data: { peiIds: item.peiIds, pacienteId: paciente?.id, ...(cicloId ? { cicloId } : {}) },
      });
      setAberto(null);
      renderToast({ type: 'success', title: 'Sucesso!', message: 'Programa excluído.', open: true });
    } catch (error) {
      renderToast(buildErrorToast(error, 'Não foi possível excluir o programa.'));
    }
    carregar();
  };

  if (itens === null) return <LoadingHeron />;
  // Portage/VB-MAPP sem programa escrito: só a avaliação.
  if (!manual && !itens.length) return null;

  const podeEditar = !somenteLeitura && hasPermition(PERMISSAO.PEI_LISTA_BOTAO_EDITAR);
  const podeExcluir = !somenteLeitura && hasPermition(PERMISSAO.PEI_LISTA_BOTAO_EXCLUIR);

  return (
    <section aria-label="Programas do PEI" className="flex flex-col gap-3">
      <h2 className="m-0 px-1 pt-1.5 text-[13px] font-bold tracking-[0.08em] text-gray-800">
        PROGRAMAS DO PEI · {itens.length}
      </h2>
      {!itens.length && (
        <p className="m-0 px-1 text-[14px] text-gray-800">
          Nenhum programa no PEI deste paciente.
        </p>
      )}
      {itens.map((item, key) => (
        <ProgramaPeiCard
          key={item?.id ?? key}
          item={item}
          open={aberto === key}
          onToggle={() => setAberto(aberto === key ? null : key)}
          colunasPorMeta={false}
          onEditar={podeEditar ? () => editar(item) : undefined}
          onExcluir={podeExcluir ? () => setExcluindo(item) : undefined}
        />
      ))}

      <BottomSheet
        open={!!excluindo}
        onClose={() => setExcluindo(null)}
        titulo={`Excluir “${excluindo?.programa?.nome ?? ''}”?`}
        descricao="Apaga o programa e todas as metas dele neste ciclo. Ciclos concluídos não mudam. Essa ação não pode ser desfeita."
      >
        <button
          type="button"
          onClick={() => excluir(excluindo)}
          className="h-12 rounded-xl bg-[#b91c1c] text-white text-[15px] font-bold"
        >
          Excluir programa
        </button>
        <button
          type="button"
          onClick={() => setExcluindo(null)}
          className="h-12 rounded-xl border border-gray-300 bg-white text-[15px] font-bold text-[#27272a]"
        >
          Cancelar
        </button>
      </BottomSheet>
    </section>
  );
}
