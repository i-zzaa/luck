import clsx from 'clsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PERMISSAO } from '../constants/permissoes';
import { api, dropDown, filter } from '../server';
import { useToast } from '../contexts/toast';
import { permissionAuth } from '../contexts/permission';
import { LoadingHeron } from '../components/loading';
import { useLocation, useNavigate } from 'react-router-dom';
import { CONSTANTES_ROUTERS } from '../routes/OtherRoutes';
import { Input } from '../components';
import { BottomSheet } from '../components/bottomSheet';
import { TIPO_PROTOCOLO } from '../constants/protocolo';
import { useForm } from 'react-hook-form';
import { gerarRelatorioEvolucao } from '../constants/pdfRelatorioEvolucao';
import { RichTextEditor } from '../components/richTextEditor';
import { Segmentado } from '../foms/protocolo/avaliacao';
import { ProgramaPeiCard, resumoPrograma } from './pei/ProgramaPeiCard';
import PrimeiraResposta from './PrimeiraResposta';
import { useIsDesktop } from '../components/Nav/useIsDesktop';
import { guardarPacienteAtual, lerPacienteAtual } from '../util/pacienteAtual';
import { AvisoCicloConcluido, FiltroCiclo, useCiclosAvaliacao } from '../components/filtroCiclo';
import { PendentesAvaliacao } from './pei/ResultadoAvaliacao';
import { agruparPendentes } from '../util/metasPendentes';


// Ordem fixa no seletor, pelo `codigo` estável de protocolo/dropdown.
const ORDEM_PROTOCOLO = ['portage', 'vbmapp', 'pei'];
const ROTULO_PROTOCOLO: Record<string, string> = {
  portage: 'Portage',
  vbmapp: 'VB-MAPP',
  pei: 'Manual',
};

// Aba do PEI de cada programa gravado no Manual (ver `protocolo` em
// PeiService.filtro): meta escrita à mão em Mando fica no VB-MAPP, em
// Socialização no Portage, como no relatório.
const ABA_DO_PROTOCOLO: Record<number, string> = {
  [TIPO_PROTOCOLO.portage]: 'portage',
  [TIPO_PROTOCOLO.vbMapp]: 'vbmapp',
  [TIPO_PROTOCOLO.pei]: 'manual',
};
const abaDoPrograma = (item: any) => item?.protocolo ?? 'manual';

const iniciais = (nome = '') => {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return '';
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : '';
  return `${partes[0][0]}${ultima}`.toUpperCase();
};

const PEI = () => {
  const { renderToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const { state } = location;

  const { hasPermition } = permissionAuth();
  const [loading, setLoading] = useState<boolean>(false);
  const [dropDownList, setDropDownList] = useState<any>([]);
  const [list, setList] = useState({}) as any;
  // Portage/VB-MAPP: programas com metas escritas à mão (gravados no
  // Manual) que são desse protocolo.
  const [escritas, setEscritas] = useState<any[]>([]);
  // Já buscou com o protocolo atual — distingue "ainda não escolheu" de
  // "não tem nada".
  const [buscou, setBuscou] = useState(false);
  const [aberto, setAberto] = useState<number | null>(null);
  const isDesktop = useIsDesktop();
  const [trocandoPaciente, setTrocandoPaciente] = useState(false);
  const [relatorioAberto, setRelatorioAberto] = useState(false);

  // Paciente e protocolo no topo da tela (antes, o Filter com dropdowns
  // e botões só de ícone). Vem pré-preenchido quando o cadastro/edição
  // navega de volta pra cá com { pacienteId, protocoloId }.
  const { control, watch, setValue } = useForm<any>({
    defaultValues: {
      // Sem paciente na navegação, abre no escolhido por último em outra
      // aba (Protocolo, 1ª resposta).
      pacienteId: state?.pacienteId ?? lerPacienteAtual() ?? null,
      protocoloId: state?.protocoloId ?? null,
    },
  });
  const pacienteForm = watch('pacienteId');
  const protocoloForm = watch('protocoloId');

  // Ciclo de avaliação do paciente: abre no aberto; concluído é só leitura
  // (lista vem da foto do ciclo, sem cadastrar, editar nem excluir).
  const ciclos = useCiclosAvaliacao(pacienteForm?.id);
  const somenteLeitura = ciclos.somenteLeitura;
  // A busca é disparada na troca de paciente, antes do hook saber os ciclos
  // do novo: só manda o ciclo se ele for do paciente da busca.
  const cicloRef = useRef<{ pacienteId: any; cicloId: number | null }>({
    pacienteId: null,
    cicloId: null,
  });
  cicloRef.current = {
    pacienteId: pacienteForm?.id ?? null,
    cicloId: ciclos.ciclo?.id ?? null,
  };
  const cicloDaBusca = (paciente: any) =>
    cicloRef.current.pacienteId === paciente?.id ? cicloRef.current.cicloId : null;

  const [tipoProtocolo, setTipoProtocolo] = useState();
  const [pacienteCurrent, setPacienteCurrent] = useState();
  // Programa (grupo) aguardando confirmação de exclusão — null = nenhum
  // diálogo aberto. Excluir aqui apaga TODOS os registros Pei mesclados
  // naquele programa (item.peiIds), não só um; por isso passa por
  // confirmação, diferente da edição.
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<any>(null);
  // Paciente escolhido no filtro, atualizado a cada troca do campo (ver
  // Filter.onPacienteChange) — distinto de `pacienteCurrent`, que só
  // muda depois de "Pesquisar"/"Cadastrar". O botão de Relatório de
  // Evolução precisa aparecer assim que o paciente é selecionado, sem
  // depender do Protocolo também estar escolhido.
  const [pacienteSelecionado, setPacienteSelecionado] = useState<any>(null);
  const [gerandoRelatorio, setGerandoRelatorio] = useState(false);
  // Texto livre da terapeuta, digitado na hora — não é um dado do
  // backend (não tem campo pra isso no PEI ainda), só entra no PDF
  // como a última seção do Relatório de Evolução (ver
  // pdfRelatorioEvolucao.ts/desenharCondutaSugerida).
  const [condutaSugerida, setCondutaSugerida] = useState('');

  const handleGerarRelatorioEvolucao = async () => {
    if (!pacienteSelecionado?.id) return;
    setGerandoRelatorio(true);
    try {
      // PUT /paciente/:id/relatorio-evolucao sobrescreve a conduta salva —
      // editor vazio manda `undefined` (não persiste nada) em vez de apagar
      // a conduta que já estava no banco.
      const condutaPreenchida = condutaSugerida.replace(/<[^>]*>/g, '').trim();
      await gerarRelatorioEvolucao(
        pacienteSelecionado,
        condutaPreenchida ? condutaSugerida : undefined,
        renderToast
      );
      setRelatorioAberto(false);
    } catch (error) {
      renderToast({
        type: 'failure',
        title: 'Erro!',
        message: 'Não foi possível gerar o relatório de evolução.',
        open: true,
      });
    }
    setGerandoRelatorio(false);
  };

  const handleEditPrograma = (item: any) => {
    navigate(`/${CONSTANTES_ROUTERS.PROTOCOLO}`, {
      state: {
        edit: true,
        item,
        programa: item.programa,
        tipoProtocolo: TIPO_PROTOCOLO.pei,
      },
    });
  };

  // Edição em nível de protocolo já cobre "salvar" (consolida tudo no
  // registro canônico via peiIds — ver usePeiForm.ts); aqui é a exclusão
  // do grupo inteiro. DELETE /pei em lote (item 11 do
  // pedido-frontend-fase2.md): uma requisição só com todos os peiIds
  // mesclados no programa (sempre presentes — item 15), e com pacienteId
  // o backend já devolve a lista do Manual atualizada, sem refazer a
  // busca. `deleteItem` de server/index.ts não manda body, por isso o
  // `api.delete` direto.
  const handleRemovePrograma = async (item: any) => {
    setLoading(true);
    try {
      const paciente: any = state?.pacienteId || pacienteCurrent;
      const cicloId = cicloDaBusca(paciente);
      const { data }: any = await api.delete('pei', {
        data: { peiIds: item.peiIds, pacienteId: paciente?.id, ...(cicloId ? { cicloId } : {}) },
      });

      setAberto(null);
      // Pode ter sido excluído da aba do Portage/VB-MAPP: busca de novo.
      await onSubmitFilter({ pacienteId: paciente, protocoloId: protocoloForm });
      renderToast({
        type: 'success',
        title: 'Sucesso!',
        message: 'Programa excluído.',
        open: true,
      });
    } catch (error) {
      renderToast({
        type: 'failure',
        title: '401',
        message: 'PEI não encontrado!',
        open: true,
      });
    }
    setLoading(false);
  };

  const onSubmitFilter = async ({ pacienteId, protocoloId }: any) => {
    if (!protocoloId) return;

    setLoading(true);
    setAberto(null);

    protocoloId && setTipoProtocolo(protocoloId.id);
    pacienteId && setPacienteCurrent(pacienteId);

    // `pendentes` (item 14 do pedido-frontend-fase2.md) pede só os itens
    // ainda não atingidos, sem o front conhecer a escala '1'/'0.5'/'0'.
    // `comTabelaComparativa` traz { itens } já com as metas atingidas nas
    // sessões marcadas; a tabelaComparativa que vem junto não é exibida:
    // os gráficos do Portage/VB-MAPP ficam só no Relatório de Evolução.
    try {
      const cicloId = cicloDaBusca(pacienteId);
      const ciclo = cicloId ? { cicloId } : {};
      const manual = protocoloId.id === TIPO_PROTOCOLO.pei;
      const [{ data }, doManual]: any[] = await Promise.all([
        filter('pei', {
          paciente: pacienteId,
          protocoloId: protocoloId,
          pendentes: true,
          comTabelaComparativa: true,
          ...ciclo,
        }),
        manual
          ? null
          : filter('pei', {
              paciente: pacienteId,
              protocoloId: { id: TIPO_PROTOCOLO.pei },
              comTabelaComparativa: true,
              ...ciclo,
            }),
      ]);

      const itens: any[] = data?.itens || [];
      setList(manual ? itens.filter((item) => abaDoPrograma(item) === 'manual') : itens);
      setEscritas(
        (doManual?.data?.itens || []).filter(
          (item: any) => abaDoPrograma(item) === ABA_DO_PROTOCOLO[protocoloId.id]
        )
      );
    } catch (error) {
      setList([]);
      setEscritas([]);
      renderToast({
        type: 'failure',
        title: '401',
        message: 'PEI não encontrado!',
        open: true,
      });
    }

    setBuscou(true);
    setLoading(false);
  };

  const renderPrograma = useCallback(async () => {
    const [paciente, protocolo]: any = await Promise.all([
      dropDown('paciente/app'),
      dropDown('protocolo'),
    ]);

    setDropDownList({
      paciente,
      protocolo,
    });

    if (state) {
      onSubmitFilter(state);
    }
  }, []);

  useEffect(() => {
    renderPrograma();
  }, []);

  // Trocou de ciclo (ou abriu um novo): busca de novo no ciclo escolhido.
  // A primeira carga dos ciclos de um paciente não busca: a busca da
  // troca de paciente já veio do ciclo aberto.
  const cicloSelecionado = ciclos.ciclo?.id ?? null;
  const cicloAnterior = useRef<number | null>(null);
  useEffect(() => {
    const antes = cicloAnterior.current;
    cicloAnterior.current = cicloSelecionado;
    if (antes === null || cicloSelecionado === null || antes === cicloSelecionado) return;
    if (pacienteForm?.id && protocoloForm?.id) {
      onSubmitFilter({ pacienteId: pacienteForm, protocoloId: protocoloForm });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cicloSelecionado]);

  // O Relatório de Evolução depende só do paciente (junta os 3
  // protocolos), não do protocolo escolhido.
  useEffect(() => {
    setPacienteSelecionado(pacienteForm?.id ? pacienteForm : null);
    guardarPacienteAtual(pacienteForm);
  }, [pacienteForm]);

  // "1ª resposta" é uma aba do PEI no celular (antes era um item da tab
  // bar): mesmo paciente, outra leitura das sessões. No desktop ela é um
  // item próprio do menu lateral, e o PEI fica só com os programas.
  const [secao, setSecao] = useState<'programas' | 'primeira'>(
    state?.secao === 'primeira' ? 'primeira' : 'programas'
  );
  const secoes = (
    [
      { valor: 'programas', label: 'Programas', permissao: PERMISSAO.PEI_SECAO_PROGRAMAS },
      { valor: 'primeira', label: '1ª resposta', permissao: PERMISSAO.PEI_SECAO_PRIMEIRA_RESPOSTA },
    ] as const
  )
    .filter((opcao) => !isDesktop || opcao.valor === 'programas')
    .filter((opcao) => hasPermition(opcao.permissao))
    .map(({ valor, label }) => ({ valor, label }));
  useEffect(() => {
    if (secoes.length && !secoes.some((opcao) => opcao.valor === secao)) {
      setSecao(secoes[0].valor);
    }
  }, [secoes, secao]);

  // Escolher já busca — sem o "Pesquisar" (funil sem rótulo) de antes.
  const buscar = (paciente: any, protocolo: any) => {
    if (protocolo?.id) onSubmitFilter({ pacienteId: paciente, protocoloId: protocolo });
  };

  const podePaciente = hasPermition(PERMISSAO.PEI_FILTRO_SELECT_PACIENTE);
  const podeProtocolo = hasPermition(PERMISSAO.PEI_FILTRO_SELECT_PROTOCOLO);
  const temPaciente = Boolean(pacienteForm?.id);
  const protocolos = ORDEM_PROTOCOLO.map((codigo) =>
    (dropDownList.protocolo || []).find((p: any) => p?.codigo === codigo)
  ).filter(Boolean);
  const isManual = tipoProtocolo === TIPO_PROTOCOLO.pei;
  // Sem protocolo escolhido, abre no Manual (o PEI em si) — como no
  // protótipo; Portage/VB-MAPP ficam a um toque no seletor.
  const protocoloPadrao = protocolos.find((p: any) => p.codigo === 'pei');
  const protocoloEfetivo = (p: any) => (p?.id ? p : protocoloPadrao);

  // Sem permissão de escolher paciente, ou com o paciente já vindo da tela
  // do paciente, não há troca de paciente pra disparar a busca — abre
  // direto no Manual quando os protocolos chegam.
  useEffect(() => {
    if (!protocoloPadrao || protocoloForm?.id || state?.protocoloId) return;
    // Quem escolhe paciente só busca depois de ter um — vindo da tela do
    // paciente, ele já chega no state.
    if (podePaciente && !pacienteForm?.id) return;
    setValue('protocoloId', protocoloPadrao);
    buscar(pacienteForm, protocoloPadrao);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [protocoloPadrao?.id]);

  const seletorPaciente = (
    <Input
      labelText="Paciente"
      id="pacienteId"
      type="select"
      customCol="col-span-6"
      control={control}
      options={dropDownList.paciente}
      onChange={(valor) => {
        if (!valor?.id) return;
        setTrocandoPaciente(false);
        const protocolo = protocoloEfetivo(protocoloForm);
        if (protocolo && !protocoloForm?.id) setValue('protocoloId', protocolo);
        buscar(valor, protocolo);
      }}
    />
  );

  const seletorProtocolo = podeProtocolo && protocolos.length > 0 && (
    <Segmentado
      rotulo="Protocolo"
      variante="forte"
      opcoes={protocolos.map((p: any) => ({
        valor: p.codigo as string,
        label: ROTULO_PROTOCOLO[p.codigo] || p.nome,
      }))}
      valor={protocoloForm?.codigo || ''}
      onChange={(codigo) => {
        const protocolo = protocolos.find((p: any) => p.codigo === codigo);
        setValue('protocoloId', protocolo);
        buscar(pacienteForm, protocolo);
      }}
    />
  );

  const renderTopo = () => {
    if (podePaciente && (!temPaciente || trocandoPaciente)) {
      return (
        <section className="bg-white border border-gray-200 rounded-[14px] px-4 pt-5 pb-4 flex flex-col gap-2">
          {!temPaciente && (
            <div className="flex flex-col gap-1.5">
              <h2 className="m-0 text-[18px] font-bold text-[#27272a]">De quem é o PEI?</h2>
              <p className="m-0 text-[14px] leading-[1.45] text-gray-800">
                Escolha o paciente para ver os programas, as metas e gerar o
                Relatório de Evolução.
              </p>
            </div>
          )}
          {seletorPaciente}
          {temPaciente && (
            <button
              type="button"
              onClick={() => setTrocandoPaciente(false)}
              className="self-end h-11 px-3 rounded-[10px] text-[14px] font-bold text-primary"
            >
              Cancelar
            </button>
          )}
        </section>
      );
    }

    return (
      <section className="bg-white border border-gray-200 rounded-[14px] pt-3 pb-3.5 pl-3.5 pr-2 flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-center">
        {temPaciente && (
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 shrink-0 rounded-full bg-[#f3e8f7] text-primary flex items-center justify-center text-[15px] font-bold">
              {iniciais(pacienteForm?.nome)}
            </div>
            <span className="flex-1 min-w-0 text-[16px] font-bold text-[#27272a] truncate">
              {pacienteForm?.nome}
            </span>
            {podePaciente && hasPermition(PERMISSAO.PEI_FILTRO_BOTAO_TROCAR_PACIENTE) && (
              <button
                type="button"
                onClick={() => setTrocandoPaciente(true)}
                className="h-11 px-3 rounded-[10px] text-[14px] font-bold text-primary"
              >
                Trocar
              </button>
            )}
          </div>
        )}
        {temPaciente &&
          secao === 'programas' &&
          hasPermition(PERMISSAO.PEI_FILTRO_SELECT_CICLO) && (
            <FiltroCiclo
              className="mr-1.5"
              ciclos={ciclos}
              podeNovo={hasPermition(PERMISSAO.PEI_CICLO_BOTAO_NOVO)}
            />
          )}
        {temPaciente && secoes.length > 1 && (
          <div className="mr-1.5">
            <Segmentado
              rotulo="Seção do PEI"
              opcoes={secoes}
              valor={secao}
              onChange={setSecao}
            />
          </div>
        )}
        {secao === 'programas' && seletorProtocolo && (
          <div className="mr-1.5">{seletorProtocolo}</div>
        )}
      </section>
    );
  };

  // Uma linha que abre o sheet com a conduta + "Gerar PDF" — antes era um
  // bloco com editor de texto grande que dominava a tela antes de
  // qualquer programa aparecer. Só no Manual: o relatório é um só por
  // paciente, e repetir a linha no Portage/VB-MAPP parecia um por protocolo.
  const renderLinhaRelatorio = () =>
    protocoloForm?.codigo === 'pei' && hasPermition(PERMISSAO.PEI_RELATORIO_EVOLUCAO) && pacienteSelecionado?.id && !trocandoPaciente && (
      <button
        type="button"
        onClick={() => setRelatorioAberto(true)}
        className="min-h-[64px] flex items-center gap-3 px-3.5 py-3 rounded-[14px] border border-gray-200 bg-white text-left"
      >
        <span className="w-10 h-10 shrink-0 rounded-xl bg-[#f3e8f7] text-primary flex items-center justify-center">
          <i className="pi pi-file-pdf" />
        </span>
        <span className="flex-1 flex flex-col gap-0.5">
          <span className="text-[15px] font-bold text-[#27272a]">Relatório de Evolução</span>
          <span className="text-[13px] text-gray-800">Portage, VB-MAPP e Manual num PDF só</span>
        </span>
        <i className="pi pi-chevron-right text-primary text-[13px]" />
      </button>
    );

  // Cadastra os programas e as metas de um relatório antigo em PDF. Grava no
  // ciclo aberto, então some no concluído.
  const renderLinhaImportar = () =>
    protocoloForm?.codigo === 'pei' &&
    !somenteLeitura &&
    temPaciente &&
    !trocandoPaciente &&
    hasPermition(PERMISSAO.PEI_BOTAO_IMPORTAR_RELATORIO) && (
      <button
        type="button"
        onClick={() =>
          navigate(`/${CONSTANTES_ROUTERS.IMPORTAR_RELATORIO}`, {
            state: { pacienteId: pacienteForm },
          })
        }
        className="min-h-[64px] flex items-center gap-3 px-3.5 py-3 rounded-[14px] border border-gray-200 bg-white text-left"
      >
        <span className="w-10 h-10 shrink-0 rounded-xl bg-[#f3e8f7] text-primary flex items-center justify-center">
          <i className="pi pi-upload" aria-hidden />
        </span>
        <span className="flex-1 flex flex-col gap-0.5">
          <span className="text-[15px] font-bold text-[#27272a]">Importar relatório em PDF</span>
          <span className="text-[13px] text-gray-800">
            Cadastra os programas e as metas do relatório antigo
          </span>
        </span>
        <i className="pi pi-chevron-right text-primary text-[13px]" aria-hidden />
      </button>
    );

  const novoPrograma = () =>
    navigate(`/${CONSTANTES_ROUTERS.PROTOCOLO}`, {
      state: {
        edit: false,
        pacienteId: state?.pacienteId || pacienteCurrent || pacienteForm,
        tipoProtocolo,
      },
    });

  // Atalho do "Em aquisição" pro Protocolo de Avaliação, já no paciente e
  // no protocolo (Protocolo.tsx lê pacienteId/tipoProtocolo do state).
  const avaliar = () =>
    navigate(`/${CONSTANTES_ROUTERS.PROTOCOLO}`, {
      state: { pacienteId: pacienteForm, tipoProtocolo },
    });

  const renderLista = () => {
    if (trocandoPaciente) return null;
    if (!protocoloForm?.id) {
      return (
        (temPaciente || !podePaciente) && (
          <p className="m-0 px-1 text-[14px] text-gray-800">
            Escolha o protocolo acima para ver os programas.
          </p>
        )
      );
    }
    if (loading) return <LoadingHeron />;
    if (!buscou) return null;

    const itens: any[] = Array.isArray(list) ? list : [];
    const pendentes = isManual ? [] : agruparPendentes(itens);

    // Manual: um item já é o programa inteiro (backend mescla os
    // registros daquele programa — PeiService.agruparPeiPorPrograma);
    // editar abre o grupo completo, excluir apaga todos (peiIds).
    // `escrito`: programa gravado no Manual mostrado na aba do Portage ou do
    // VB-MAPP — edita e exclui como no Manual.
    const renderCard = (item: any, key: number, onToggle?: () => void, escrito = false) => (
      <ProgramaPeiCard
        key={item?.id ?? key}
        item={item}
        open={!onToggle || aberto === key}
        onToggle={onToggle}
        colunasPorMeta={!escrito && tipoProtocolo === TIPO_PROTOCOLO.portage}
        onEditar={
          (isManual || escrito) &&
          !somenteLeitura &&
          hasPermition(PERMISSAO.PEI_LISTA_BOTAO_EDITAR)
            ? () => handleEditPrograma(item)
            : undefined
        }
        onExcluir={
          (isManual || escrito) &&
          !somenteLeitura &&
          hasPermition(PERMISSAO.PEI_LISTA_BOTAO_EXCLUIR)
            ? () => setConfirmDeleteItem(item)
            : undefined
        }
      />
    );
    // Chaves do accordion dos programas escritos, longe das do Manual.
    const ESCRITAS = 1000;
    // Desktop: sempre há um programa aberto ao lado da lista.
    const escolhido = aberto !== null && itens[aberto] ? aberto : 0;

    return (
      <>
        <div className="flex justify-between items-center gap-2 px-1 pt-1.5">
          <h2 className="m-0 text-[13px] font-bold tracking-[0.08em] text-gray-800">
            {isManual ? 'PROGRAMAS' : 'EM AQUISIÇÃO'} ·{' '}
            {isManual ? itens.length : pendentes.reduce((n, g) => n + g.metas.length, 0)}
          </h2>
          {hasPermition(PERMISSAO.PEI_LISTA_BOTAO_AVALIAR) &&
            !somenteLeitura &&
            !isManual &&
            itens.length > 0 && (
            <button
              type="button"
              onClick={avaliar}
              className="h-9 px-2 text-[13px] font-bold text-primary"
            >
              Avaliar
            </button>
          )}
          {isManual && !somenteLeitura && hasPermition(PERMISSAO.PEI_BOTAO_NOVO_PROGRAMA) && (
            <button
              type="button"
              onClick={novoPrograma}
              className="h-9 flex items-center gap-1.5 px-3 rounded-[10px] bg-primary text-white text-[13px] font-bold"
            >
              <i className="pi pi-plus text-[11px]" />
              Novo programa
            </button>
          )}
        </div>

        {!(isManual ? itens : [...pendentes, ...escritas]).length && (
          <p className="m-0 px-1 text-[14px] text-gray-800">
            {isManual
              ? 'Nenhum programa cadastrado para este paciente.'
              : 'Nenhum item em aquisição.'}
          </p>
        )}

        {!isManual && <PendentesAvaliacao grupos={pendentes} />}

        {/* Metas escritas pela supervisora nos programas deste protocolo
            (Mando, Tato, Socialização...), como no relatório. */}
        {!isManual && escritas.length > 0 && (
          <>
            <h2 className="m-0 px-1 pt-1.5 text-[13px] font-bold tracking-[0.08em] text-gray-800">
              PROGRAMAS · {escritas.length}
            </h2>
            {escritas.map((item: any, key: number) =>
              renderCard(
                item,
                ESCRITAS + key,
                () => setAberto(aberto === ESCRITAS + key ? null : ESCRITAS + key),
                true
              )
            )}
          </>
        )}

        {isManual && !isDesktop &&
          itens.map((item: any, key: number) =>
            renderCard(item, key, () => setAberto(aberto === key ? null : key))
          )}

        {isManual && isDesktop && itens.length > 0 && (
          <div className="grid grid-cols-[minmax(260px,340px)_minmax(0,1fr)] items-start gap-6">
            <ul
              aria-label="Programas"
              className="m-0 p-2 list-none flex flex-col gap-1 bg-white border border-gray-200 rounded-[14px]"
            >
              {itens.map((item: any, key: number) => (
                <li key={item?.id ?? key}>
                  <button
                    type="button"
                    aria-pressed={key === escolhido}
                    onClick={() => setAberto(key)}
                    className={clsx(
                      'w-full min-h-[60px] flex flex-col justify-center gap-1 px-3 py-2 rounded-[10px] border text-left',
                      key === escolhido
                        ? 'border-primary bg-[#faf5fc] text-primary'
                        : 'border-[transparent] text-[#27272a] hover:bg-[#f4f4f5]'
                    )}
                  >
                    <span className="text-[15px] font-bold break-words">
                      {item?.programa?.nome ?? item?.programa ?? ''}
                    </span>
                    <span className="text-[13px] text-gray-800">{resumoPrograma(item)}</span>
                  </button>
                </li>
              ))}
            </ul>
            {renderCard(itens[escolhido], escolhido)}
          </div>
        )}
      </>
    );
  };

  return (
    // Espaço pra tab bar do rodapé já é reservado no LayoutDefault.
    <div className="mt-2 flex flex-col gap-3">
      {renderTopo()}
      {secao === 'primeira' && temPaciente && !trocandoPaciente ? (
        hasPermition(PERMISSAO.PEI_SECAO_PRIMEIRA_RESPOSTA) && (
          <PrimeiraResposta key={pacienteForm.id} paciente={pacienteForm} />
        )
      ) : (
        hasPermition(PERMISSAO.PEI_SECAO_PROGRAMAS) && (
          <>
            {renderLinhaRelatorio()}
            {renderLinhaImportar()}
            {temPaciente && !trocandoPaciente && <AvisoCicloConcluido ciclos={ciclos} />}
            {renderLista()}
          </>
        )
      )}

      <BottomSheet
        open={relatorioAberto}
        onClose={() => setRelatorioAberto(false)}
        titulo="Relatório de Evolução"
        descricao={`Reúne Portage, VB-MAPP e Manual de ${pacienteSelecionado?.nome ?? 'paciente'} num PDF só.`}
      >
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-bold text-[#3f3f46]">
            Conduta sugerida{' '}
            <span className="font-medium text-[#71717a]">
              (opcional, entra como última seção do PDF)
            </span>
          </span>
          <div className="rounded-lg w-full border border-gray-300">
            <RichTextEditor
              value={condutaSugerida}
              readOnly={!hasPermition(PERMISSAO.PEI_RELATORIO_CAMPO_CONDUTA)}
              placeholder="Descreva a conduta sugerida para o paciente."
              onBlur={(newContent) => setCondutaSugerida(newContent)}
              compact
            />
          </div>
        </div>
        {hasPermition(PERMISSAO.PEI_RELATORIO_BOTAO_GERAR_PDF) && (
          <button
            type="button"
            onClick={handleGerarRelatorioEvolucao}
            disabled={gerandoRelatorio}
            className="h-12 flex items-center justify-center gap-2 rounded-xl bg-primary text-white text-[15px] font-bold disabled:opacity-60"
          >
            <i className="pi pi-file-pdf" />
            {gerandoRelatorio ? 'Gerando…' : 'Gerar PDF'}
          </button>
        )}
      </BottomSheet>

      <BottomSheet
        open={!!confirmDeleteItem}
        onClose={() => setConfirmDeleteItem(null)}
        titulo={`Excluir “${confirmDeleteItem?.programa?.nome ?? ''}”?`}
        descricao="Apaga o programa e todas as metas dele neste ciclo. Ciclos concluídos não mudam. Essa ação não pode ser desfeita."
      >
        <button
          type="button"
          onClick={() => {
            const item = confirmDeleteItem;
            setConfirmDeleteItem(null);
            handleRemovePrograma(item);
          }}
          className="h-12 rounded-xl bg-[#b91c1c] text-white text-[15px] font-bold"
        >
          Excluir programa
        </button>
        <button
          type="button"
          onClick={() => setConfirmDeleteItem(null)}
          className="h-12 rounded-xl border border-gray-300 bg-white text-[15px] font-bold text-[#27272a]"
        >
          Cancelar
        </button>
      </BottomSheet>
    </div>
  );
};

export default PEI;
