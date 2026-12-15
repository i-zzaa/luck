import { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import moment from 'moment';
import { formatdateeua, firtUpperCase } from '../util/util';
import { useAuth } from '../contexts/auth';
import { getList } from '../server';
import { ButtonHeron } from '../components';
import { LoadingHeron } from '../components/loading';
import { useToast } from '../contexts/toast';
import { useNavigate } from 'react-router-dom';
import { CONSTANTES_ROUTERS } from '../routes/OtherRoutes';
import { isSlotLivre } from '../util/evento';
import { BottomSheet } from '../components/bottomSheet';
import { Segmentado } from '../foms/protocolo/avaliacao';
import { HorarioLivre, SessaoCard } from './agenda/SessaoCard';
import { ColunaGrade, GradeHorarios, chaveDaSessao } from './agenda/GradeHorarios';
import { DetalheSessao } from './agenda/DetalheSessao';
import { useIsDesktop } from '../components/Nav/useIsDesktop';
import { PERMISSAO } from '../constants/permissoes';
import { permissionAuth } from '../contexts/permission';
import { CalendarioPeriodo } from '../components/calendarioPeriodo';

type ViewMode = 'dia' | 'semana' | 'mes' | 'periodo';

// Formato de /evento/filtro com ?agrupado=true — dias já ordenados e
// contagens prontas (item 9 de heron-list-nest/docs/pedido-frontend-fase2.md).
type AgendaAgrupada = {
  totalSessoes: number;
  dias: { data: string; totalSessoes: number; itens: any[] }[];
};

const AGENDA_VAZIA: AgendaAgrupada = { totalSessoes: 0, dias: [] };

// sem domingo — não é dia de trabalho, então não faz sentido oferecer
// como atalho de navegação na tira de dias
const DIAS_SEMANA = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];

// segunda-feira da semana que contém `date` — só pra montar a tira de
// navegação (seg-sáb); o intervalo de busca quem resolve é o backend.
const getInicioSemana = (date: Date) =>
  moment(date).startOf('isoWeek').toDate();

export const Schedule = () => {
  const { hasPermition: pode } = permissionAuth();
  const { renderToast } = useToast();
  const navigate = useNavigate();

  const [agenda, setAgenda] = useState<AgendaAgrupada>(AGENDA_VAZIA);
  const [loading, setLoading] = useState<boolean>(false);
  const isDesktop = useIsDesktop();
  // Desktop abre na semana (grade de horários). Na agenda de todos os
  // terapeutas, no dia: uma coluna por terapeuta.
  const [viewMode, setViewMode] = useState<ViewMode>(() =>
    isDesktop && pode(PERMISSAO.AGENDA_FILTRO_PERIODO_SEMANA) && !pode(PERMISSAO.AGENDA_ESCOPO_TODOS)
      ? 'semana'
      : 'dia'
  );
  const [sessaoEscolhida, setSessaoEscolhida] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());

  // filtro de período customizado (aba "Período" -> bottom sheet)
  const [sheetOpen, setSheetOpen] = useState(false);
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const { user } = useAuth();

  // Com APP_AGENDA_ESCOPO_TODOS a agenda abre com as sessões de todos os
  // terapeutas e o filtro "Meus atendimentos" recorta só as do usuário.
  // Sem ela, é sempre a agenda do próprio usuário (o servidor garante).
  const [meusAtendimentos, setMeusAtendimentos] = useState(false);
  const verTodos = pode(PERMISSAO.AGENDA_ESCOPO_TODOS) && !meusAtendimentos;
  const filtroTerapeuta = verTodos ? '' : `&terapeutaId=${user.id}`;

  // async function handleSubmitCheckEvent(item: any) {
  //   try {
  //     await update('/evento/check', {id: item.id});

  //     renderToast({
  //       type: 'success',
  //       title: '',
  //       message: 'Evento atualizado!',
  //       open: true,
  //     });

  //     setTimeout(() => {
  //       getDayTerapeuta()
  //     }, 1000);

  //   } catch (error) {
  //     renderToast({
  //       type: 'failure',
  //       title: '401',
  //       message: 'Evento não atualizado!',
  //       open: true,
  //     });
  //   }
  // }

  const getDayTerapeuta = async (url: string) => {
    setLoading(true);
    try {
      const response: any = await getList(url);
      setAgenda(response || AGENDA_VAZIA);
    } catch (error) {
      setAgenda(AGENDA_VAZIA);
      renderToast({
        type: 'failure',
        title: '401',
        message: 'Período não encontrado!',
        open: true,
      });
    }
    setLoading(false);
  };

  // Intervalo de busca conforme a aba ativa (dia/semana/mês/período),
  // sempre ancorado em `selectedDate` — assim trocar de aba mantém o
  // contexto do dia que a terapeuta estava olhando. "período" é a exceção:
  // usa o intervalo customizado escolhido no bottom sheet.
  //
  // dia/semana/mês: o front manda só `modo` + a data de referência e o
  // backend resolve o intervalo (semana ISO, início/fim do mês) — item 10
  // de heron-list-nest/docs/pedido-frontend-fase2.md. Antes o cálculo
  // morava aqui e já tinha gerado bug de "último dia sumindo" por
  // depender de o filtro ser inclusivo nas duas pontas.
  // `agrupado=true` (item 9): a resposta já vem em dias ordenados com as
  // contagens prontas.
  const buscarPeriodo = (mode: ViewMode, date: Date) => {
    if (mode === 'periodo') {
      if (!customStart || !customEnd) return; // ainda não aplicou nada no sheet
      return getDayTerapeuta(
        `/evento/filtro/${customStart}/${customEnd}?agrupado=true${filtroTerapeuta}`
      );
    }
    return getDayTerapeuta(
      `/evento/filtro?modo=${mode}&data=${formatdateeua(date)}&agrupado=true${filtroTerapeuta}`
    );
  };

  // "período" fica de fora daqui de propósito: ele só busca quando o
  // usuário clica em "Aplicar" (handleAplicarPeriodo), nunca reativamente.
  // Se customStart/customEnd entrassem nessas deps, cada letra digitada
  // nos campos de data já disparava uma busca sozinha, antes mesmo do
  // clique em Aplicar.
  // Trocar "Meus atendimentos" rebusca também o período já aplicado.
  useEffect(() => {
    if (viewMode === 'periodo') return;
    buscarPeriodo(viewMode, selectedDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, selectedDate, verTodos]);

  useEffect(() => {
    if (viewMode === 'periodo') buscarPeriodo('periodo', selectedDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verTodos]);

  const handleAplicarPeriodo = () => {
    if (!customStart || !customEnd) return;
    setViewMode('periodo');
    setSheetOpen(false);
    buscarPeriodo('periodo', selectedDate);
  };

  const abrirSessao = (item: any) =>
    // sem `state`: a tela de Sessão carrega tudo (evento incluso) por
    // GET /sessao/calendario/:id a partir do id na rota. A data vai na
    // query (sobrevive a F5) porque em série recorrente o id é o da série
    // inteira — é ela que diz qual dia foi atendido.
    navigate(`/${CONSTANTES_ROUTERS.SESSION}/${item.id}?data=${item.date}`);

  const abrirMetas = (item: any) => navigate(`/${CONSTANTES_ROUTERS.METAS}`, { state: item });

  const formatItem = (item: any) =>
    isSlotLivre(item) ? (
      <HorarioLivre key={item.id} item={item} />
    ) : (
      <SessaoCard
        key={item.id}
        item={item}
        mostrarTerapeuta={verTodos}
        onAbrir={() => abrirSessao(item)}
        onMetas={() => abrirMetas(item)}
      />
    );

  // total do período já contado pelo backend (item 9)
  const totalSessoesPeriodo = agenda.totalSessoes ?? 0;
  const dias = agenda.dias ?? [];
  const atendidas = dias.reduce(
    (n, dia) => n + (dia.itens || []).filter((it: any) => it?.isAttended === true).length,
    0
  );
  // Sessões por dia, pras bolinhas da tira (só dos dias que vieram na
  // resposta — no modo "Hoje" é só o dia escolhido).
  const sessoesPorDia = useMemo(() => {
    const mapa: Record<string, number> = {};
    dias.forEach((dia) => {
      mapa[moment(dia.data).format('YYYY-MM-DD')] = dia.totalSessoes;
    });
    return mapa;
  }, [dias]);

  // Grade do desktop: a própria semana, ou o dia de todos os terapeutas. Os
  // outros modos continuam em lista.
  const emGrade = isDesktop && (verTodos ? viewMode === 'dia' : viewMode === 'semana');

  const colunasDaSemana = (): ColunaGrade[] => {
    const inicio = getInicioSemana(selectedDate);
    return Array.from({ length: 7 }, (_, i) => {
      const dia = moment(inicio).add(i, 'days');
      const chave = dia.format('YYYY-MM-DD');
      const itens = dias.find((d) => moment(d.data).format('YYYY-MM-DD') === chave)?.itens ?? [];
      const hoje = dia.isSame(new Date(), 'day');
      return {
        chave,
        itens,
        titulo: (
          <span
            className={clsx(
              'flex items-center gap-1.5 text-[13px] font-bold',
              hoje ? 'text-primary' : 'text-gray-800'
            )}
          >
            {DIAS_SEMANA[i] ?? 'DOM'}
            <span
              className={clsx(
                'min-w-[28px] h-7 px-1 flex items-center justify-center rounded-full text-[15px]',
                hoje ? 'bg-primary text-white' : 'text-[#27272a]'
              )}
            >
              {dia.format('D')}
            </span>
          </span>
        ),
      };
      // domingo só aparece se tiver sessão
    }).filter((coluna, i) => i < 6 || coluna.itens.length > 0);
  };

  const colunasPorTerapeuta = (): ColunaGrade[] => {
    const grupos = new Map<string, { nome: string; itens: any[] }>();
    const itensDoDia: any[] = dias.flatMap((dia) => dia.itens ?? []);
    itensDoDia.forEach((item: any) => {
        const nome = item?.terapeuta?.usuario?.nome || 'Sem terapeuta';
        const chave = String(item?.terapeuta?.usuarioId ?? item?.terapeuta?.id ?? nome);
        const grupo = grupos.get(chave) ?? { nome, itens: [] as any[] };
        grupo.itens.push(item);
        grupos.set(chave, grupo);
      });
    return [...grupos.entries()]
      .sort(([, a], [, b]) => a.nome.localeCompare(b.nome))
      .map(([chave, { nome, itens }]) => ({
        chave,
        itens,
        titulo: (
          <span title={nome} className="truncate text-[13px] font-bold text-[#27272a]">
            {nome}
          </span>
        ),
      }));
  };

  const renderGrade = () => (
    <div className="grid grid-cols-[minmax(0,1fr)_240px] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px] xl:gap-6">
      <GradeHorarios
        colunas={verTodos ? colunasPorTerapeuta() : colunasDaSemana()}
        // seg–sáb cabe inteira em 1024px; terapeutas rolam para o lado
        larguraMinima={verTodos ? 150 : 94}
        selecionada={sessaoEscolhida}
        onSelecionar={(item) => setSessaoEscolhida(chaveDaSessao(item))}
      />
      <div className="sticky top-4">
        <DetalheSessao
          item={
            dias
              .flatMap((dia) => dia.itens ?? [])
              .find((item: any) => !isSlotLivre(item) && chaveDaSessao(item) === sessaoEscolhida) ?? null
          }
          mostrarTerapeuta={verTodos}
          onAbrir={abrirSessao}
          onMetas={abrirMetas}
        />
      </div>
    </div>
  );

  // Desktop: anda um dia, uma semana ou um mês, conforme a aba.
  const unidade = viewMode === 'dia' ? 'day' : viewMode === 'semana' ? 'week' : 'month';
  const andar = (n: number) => setSelectedDate(moment(selectedDate).add(n, unidade).toDate());
  const tituloPeriodo = () => {
    const data = moment(selectedDate);
    if (viewMode === 'dia') return firtUpperCase(data.format('dddd, D [de] MMMM'));
    if (viewMode === 'mes') return firtUpperCase(data.format('MMMM [de] YYYY'));
    const inicio = moment(getInicioSemana(selectedDate));
    return `${inicio.format('DD/MM')} a ${moment(inicio).add(6, 'days').format('DD/MM')}`;
  };

  const renderNavegacao = isDesktop && viewMode !== 'periodo' && (
    <div className="flex items-center gap-2">
      {[
        { passo: -1, icone: 'pi-chevron-left', rotulo: 'Período anterior' },
        { passo: 1, icone: 'pi-chevron-right', rotulo: 'Próximo período' },
      ].map(({ passo, icone, rotulo }) => (
        <button
          key={passo}
          type="button"
          onClick={() => andar(passo)}
          aria-label={rotulo}
          className="w-10 h-10 flex items-center justify-center rounded-[10px] border border-gray-200 bg-white text-primary"
        >
          <i aria-hidden className={clsx('pi text-[13px]', icone)} />
        </button>
      ))}
      <span className="px-1 text-[15px] font-bold text-[#27272a]">{tituloPeriodo()}</span>
    </div>
  );

  // "nesta semana"/"neste mês" só vale para o período atual; o desktop
  // também navega para outros.
  const foraDoAtual =
    (viewMode === 'semana' && !moment(selectedDate).isSame(new Date(), 'isoWeek')) ||
    (viewMode === 'mes' && !moment(selectedDate).isSame(new Date(), 'month'));

  const rotuloPeriodo = foraDoAtual
    ? viewMode === 'semana'
      ? 'na semana'
      : 'no mês'
    :
    viewMode === 'dia'
      ? moment(selectedDate).isSame(new Date(), 'day')
        ? 'hoje'
        : 'neste dia'
      : viewMode === 'semana'
      ? 'nesta semana'
      : viewMode === 'mes'
      ? 'neste mês'
      : 'no período selecionado';

  const renderContent = () => {
    if (loading) return <LoadingHeron />;
    if (emGrade && (dias.length > 0 || !verTodos)) return renderGrade();
    if (!dias.length) {
      return (
        <div className="py-7 px-4 border border-dashed border-gray-300 rounded-[14px] text-center text-[14px] text-gray-800">
          Nenhuma sessão {rotuloPeriodo}.
        </div>
      );
    }

    return dias.map((dia) => {
      const total = dia.totalSessoes;
      const dataMoment = moment(dia.data);
      const ehHoje = dataMoment.isSame(new Date(), 'day');
      return (
        <section key={dia.data} className="flex flex-col gap-2">
          <div className="flex items-center gap-2 px-1 pt-2.5">
            <h2 className="m-0 text-[15px] font-bold text-[#27272a]">
              {firtUpperCase(dataMoment.format('dddd').replace('-feira', ''))},{' '}
              {dataMoment.format('DD/MM')}
            </h2>
            {ehHoje && (
              <span className="rounded-full px-2 py-px bg-primary text-white text-[11px] font-bold">
                Hoje
              </span>
            )}
            {total > 0 && (
              <span className="ml-auto text-[12px] font-semibold text-gray-800">
                {total} {total === 1 ? 'sessão' : 'sessões'}
              </span>
            )}
          </div>
          <div className="flex flex-col gap-2 lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:items-start">
            {dia.itens.map((item: any) => formatItem(item))}
          </div>
        </section>
      );
    });
  };

  // "Período" não troca de aba na hora — abre o bottom sheet pra
  // escolher data inicial/final, e só vira a aba ativa quando o usuário
  // aplicar um intervalo. Tocar de novo com "período" ativo reabre o sheet.
  const renderTabs = (
    <Segmentado
      rotulo="Período da agenda"
      variante="forte"
      opcoes={[
        { valor: 'dia' as ViewMode, label: 'Hoje', permissao: PERMISSAO.AGENDA_FILTRO_PERIODO_HOJE },
        { valor: 'semana' as ViewMode, label: 'Semana', permissao: PERMISSAO.AGENDA_FILTRO_PERIODO_SEMANA },
        { valor: 'mes' as ViewMode, label: 'Mês', permissao: PERMISSAO.AGENDA_FILTRO_PERIODO_MES },
        { valor: 'periodo' as ViewMode, label: 'Período', permissao: PERMISSAO.AGENDA_FILTRO_PERIODO_CUSTOMIZADO },
      ]
        .filter((opcao) => pode(opcao.permissao))
        .map(({ valor, label }) => ({ valor, label }))}
      valor={viewMode}
      onChange={(mode) => {
        if (mode === 'periodo') {
          setSheetOpen(true);
          return;
        }
        setViewMode(mode);
        if (mode === 'dia') setSelectedDate(new Date());
      }}
    />
  );

  // segunda a sábado (sem domingo) da semana que contém selectedDate, pra
  // dar um atalho rápido de navegação sem precisar trocar de aba
  const diasDaSemana = useMemo(() => {
    const inicio = getInicioSemana(selectedDate);
    return Array.from({ length: 6 }, (_, i) => moment(inicio).add(i, 'days').toDate());
  }, [selectedDate]);

  const renderDiaStrip = (
    // grid de 6 colunas em vez de flex+overflow-x-auto: como são sempre
    // exatamente 6 dias (seg-sáb), distribuir igualmente a largura evita
    // cortar os últimos dias fora da viewport e dá alvos de toque maiores.
    <div className="grid grid-cols-6 gap-1.5">
      {diasDaSemana.map((dia, i) => {
        const isSelected = viewMode === 'dia' && moment(dia).isSame(selectedDate, 'day');
        const isToday = moment(dia).isSame(new Date(), 'day');
        const qtd = sessoesPorDia[moment(dia).format('YYYY-MM-DD')] || 0;
        return (
          <button
            key={dia.toISOString()}
            type="button"
            onClick={() => {
              setSelectedDate(dia);
              setViewMode('dia');
            }}
            aria-pressed={isSelected}
            aria-label={`${DIAS_SEMANA[i]} ${moment(dia).format('D')}${
              qtd ? `, ${qtd} ${qtd === 1 ? 'sessão' : 'sessões'}` : ''
            }`}
            className={clsx(
              'h-[60px] flex flex-col items-center justify-center gap-[3px] rounded-xl duration-200',
              isSelected
                ? 'bg-primary text-white'
                : clsx(
                    'bg-white text-[#27272a]',
                    isToday ? 'border-[1.5px] border-primary' : 'border border-gray-200'
                  )
            )}
          >
            <span className="text-[10px] font-bold tracking-[0.04em] opacity-80">
              {DIAS_SEMANA[i]}
            </span>
            <span className="text-[16px] font-bold leading-none">{moment(dia).format('D')}</span>
            {/* bolinhas = quantas sessões (até 3) */}
            <span className="h-[5px] flex gap-0.5">
              {Array.from({ length: Math.min(qtd, 3) }, (_, n) => (
                <span
                  key={n}
                  className={clsx('w-1 h-1 rounded-full', isSelected ? 'bg-white' : 'bg-primary')}
                />
              ))}
            </span>
          </button>
        );
      })}
    </div>
  );

  // Resumo numa linha só (antes era um card grande pra uma frase).
  const renderResumo = !loading && (
    <div className="flex items-baseline justify-between px-1 pt-0.5">
      <span className="text-[14px] text-[#27272a]">
        <span className="font-bold">{totalSessoesPeriodo}</span>{' '}
        {totalSessoesPeriodo === 1 ? 'sessão' : 'sessões'} {rotuloPeriodo}
      </span>
      {atendidas > 0 && (
        <span className="text-[13px] text-gray-800">
          {atendidas} {atendidas === 1 ? 'atendida' : 'atendidas'}
        </span>
      )}
    </div>
  );

  const renderMeusAtendimentos = pode(PERMISSAO.AGENDA_ESCOPO_TODOS) && (
    <button
      type="button"
      role="switch"
      aria-checked={meusAtendimentos}
      onClick={() => setMeusAtendimentos((v) => !v)}
      className={clsx(
        'self-start lg:self-center h-9 flex items-center gap-1.5 px-3 rounded-full border text-[13px] font-bold duration-200',
        meusAtendimentos
          ? 'bg-primary border-primary text-white'
          : 'bg-white border-gray-300 text-[#3f3f46]'
      )}
    >
      <i aria-hidden className={clsx('pi text-[12px]', meusAtendimentos ? 'pi-check' : 'pi-user')} />
      Meus atendimentos
    </button>
  );

  const renderPeriodoSheet = (
    <BottomSheet
      open={sheetOpen}
      onClose={() => setSheetOpen(false)}
      titulo="Filtrar por período"
    >
      <div>
        {(pode(PERMISSAO.AGENDA_FILTRO_DATA_INICIAL) || pode(PERMISSAO.AGENDA_FILTRO_DATA_FINAL)) && (
          <CalendarioPeriodo
            inicio={customStart}
            fim={customEnd}
            onChange={(inicio, fim) => {
              setCustomStart(inicio);
              setCustomEnd(fim);
            }}
          />
        )}

        <div className="mt-4">
          {pode(PERMISSAO.AGENDA_FILTRO_BOTAO_APLICAR) && (
            <ButtonHeron
              text="Aplicar"
              type="primary"
              size="full"
              disabled={!customStart || !customEnd}
              loading={loading}
              typeButton="button"
              onClick={handleAplicarPeriodo}
            />
          )}
        </div>
      </div>
    </BottomSheet>
  );

  return (
    <div className="mt-2 flex flex-col gap-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="lg:w-[420px]">{renderTabs}</div>
        {renderNavegacao}
        {renderMeusAtendimentos}
      </div>
      {viewMode !== 'periodo' && !(isDesktop && viewMode !== 'dia') && pode(PERMISSAO.AGENDA_FILTRO_DIA_SEMANA) && renderDiaStrip}
      {renderResumo}
      {renderPeriodoSheet}
      {renderContent()}
    </div>
  );
};
