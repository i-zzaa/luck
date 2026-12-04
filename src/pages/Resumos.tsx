import { useCallback, useEffect, useState } from 'react';
import { PERMISSAO } from '../constants/permissoes';
import { permissionAuth } from '../contexts/permission';
import moment from 'moment';
import { useForm } from 'react-hook-form';
import { useLocation } from 'react-router-dom';
import { Input } from '../components';
import { ButtonHeron } from '../components/button';
import { LoadingHeron } from '../components/loading';
import { SeletorMes } from '../components/seletorMes';
import { AssinaturaECarimbo } from '../components/assinatura';
import { useToast } from '../contexts/toast';
import { dropDown, getList } from '../server';
import { buildErrorToast } from '../util/error';
import { guardarPacienteAtual, lerPacienteAtual } from '../util/pacienteAtual';
import {
  gerarPdfResumoSessoes,
  htmlParaTexto,
  mesPorExtenso,
  terapeutasDoMes,
  type FolhaPaciente,
  type ResumosDoMes,
} from '../constants/pdfResumoSessoes';

// Menu "Resumos": a folha de "Relatório evolutivo de sessão" de cada
// paciente no mês, montada com os resumos registrados e assinados no app —
// Data, Hora inicial/final, o resumo e a assinatura com o carimbo de quem
// atendeu. Só entram sessões assinadas e carimbadas (regra do backend).
// Seletor de paciente igual ao do Protocolo/PEI, e abre no paciente
// escolhido por último em outra aba; sem paciente, mostra o mês de todos.
// Terapeuta vê só as sessões dela (regra do backend).
const iniciais = (nome = '') => {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return '';
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : '';
  return `${partes[0][0]}${ultima}`.toUpperCase();
};

const Resumos = () => {
  const { hasPermition: pode } = permissionAuth();
  const { renderToast } = useToast();
  const { state } = useLocation() as { state: { pacienteId?: any } | null };
  const { control, watch, setValue } = useForm<any>({
    defaultValues: { pacienteId: state?.pacienteId ?? lerPacienteAtual() ?? null },
  });
  const paciente = watch('pacienteId');
  const [trocando, setTrocando] = useState(false);

  useEffect(() => {
    guardarPacienteAtual(paciente);
  }, [paciente]);
  const [mes, setMes] = useState(() => moment().format('YYYY-MM'));
  const [pacientes, setPacientes] = useState<any[]>([]);
  const [dados, setDados] = useState<ResumosDoMes | null>(null);
  const [carregando, setCarregando] = useState(false);
  // id do paciente sendo exportado, ou 'todos'.
  const [exportando, setExportando] = useState<number | 'todos' | null>(null);

  // O servidor recorta a lista pelo grupo de permissão de quem está logado
  // (meus pacientes, da especialidade ou todos).
  useEffect(() => {
    dropDown('paciente/app', 'para=resumos')
      .then((lista) => setPacientes(lista || []))
      .catch((error) => renderToast(buildErrorToast(error, 'Não foi possível carregar os pacientes.')));
  }, [renderToast]);

  const buscar = useCallback(async () => {
    if (!mes) return;
    setCarregando(true);
    try {
      const filtro = paciente?.id ? `&pacienteId=${paciente.id}` : '';
      const resultado = await getList(`/sessao/resumos?mes=${mes}${filtro}`);
      setDados(resultado);
    } catch (error) {
      setDados(null);
      renderToast(buildErrorToast(error, 'Não foi possível carregar os resumos.'));
    } finally {
      setCarregando(false);
    }
  }, [paciente?.id, mes, renderToast]);

  useEffect(() => {
    buscar();
  }, [buscar]);

  const exportar = async (folhas: FolhaPaciente[], quem: number | 'todos') => {
    if (!dados || !folhas.length) return;
    setExportando(quem);
    try {
      await gerarPdfResumoSessoes({ mes: dados.mes, pacientes: folhas });
    } catch (error) {
      renderToast(buildErrorToast(error, 'Não foi possível gerar o PDF.'));
    } finally {
      setExportando(null);
    }
  };

  const folhas = dados?.pacientes ?? [];

  return (
    <div className="mt-2 flex flex-col gap-3 pb-28">
      {!paciente?.id || trocando ? (
        <section className="bg-white border border-gray-200 rounded-[14px] px-4 pt-5 pb-4 flex flex-col gap-2">
          {!paciente?.id && (
            <div className="flex flex-col gap-1.5">
              <h2 className="m-0 text-[18px] font-bold text-[#27272a]">De quem são os resumos?</h2>
              <p className="m-0 text-[14px] leading-[1.45] text-gray-800">
                Escolha o paciente para ver a folha do mês. Abaixo, os resumos
                assinados de todos os pacientes.
              </p>
            </div>
          )}
          {pode(PERMISSAO.RESUMOS_FILTRO_SELECT_PACIENTE) && (
            <div className="grid grid-cols-6">
              <Input
                labelText="Paciente"
                id="pacienteId"
                type="select"
                customCol="col-span-6"
                control={control}
                options={pacientes}
                onChange={(valor) => {
                  if (valor?.id) setTrocando(false);
                }}
              />
            </div>
          )}
          {paciente?.id && (
            <div className="flex justify-end gap-1">
              {pode(PERMISSAO.RESUMOS_FILTRO_BOTAO_VER_TODOS) && (
                <button
                  type="button"
                  onClick={() => {
                    setTrocando(false);
                    setValue('pacienteId', null);
                  }}
                  className="h-11 px-3 rounded-[10px] text-[14px] font-bold text-primary"
                >
                  Ver todos
                </button>
              )}
              <button
                type="button"
                onClick={() => setTrocando(false)}
                className="h-11 px-3 rounded-[10px] text-[14px] font-bold text-primary"
              >
                Cancelar
              </button>
            </div>
          )}
        </section>
      ) : (
        <section className="bg-white border border-gray-200 rounded-[14px] py-3 pl-3.5 pr-2 flex items-center gap-3">
          <div className="w-11 h-11 shrink-0 rounded-full bg-[#f3e8f7] text-primary flex items-center justify-center text-[15px] font-bold">
            {iniciais(paciente?.nome)}
          </div>
          <span className="flex-1 min-w-0 text-[16px] font-bold text-[#27272a] truncate">
            {paciente?.nome}
          </span>
          {pode(PERMISSAO.RESUMOS_FILTRO_BOTAO_TROCAR_PACIENTE) && (
            <button
              type="button"
              onClick={() => setTrocando(true)}
              className="h-11 px-3 rounded-[10px] text-[14px] font-bold text-primary"
            >
              Trocar
            </button>
          )}
        </section>
      )}

      {pode(PERMISSAO.RESUMOS_FILTRO_MES) && (
        <SeletorMes rotulo="Mês" valor={mes} onChange={setMes} max={moment().format('YYYY-MM')} />
      )}

      {carregando && <LoadingHeron />}

      {!carregando && dados && !folhas.length && (
        <span className="px-1 text-center text-[13px] text-gray-800">
          Nenhuma sessão assinada em {mesPorExtenso(dados.mes).toLowerCase()}.
        </span>
      )}

      {pode(PERMISSAO.RESUMOS_BOTAO_EXPORTAR_TODOS) && !carregando && folhas.length > 1 && (
        <ButtonHeron
          text={`Exportar todos (${folhas.length} pacientes)`}
          icon="pi pi-file-pdf"
          type="second"
          size="full"
          loading={exportando === 'todos'}
          disabled={exportando !== null}
          onClick={() => exportar(folhas, 'todos')}
        />
      )}

      {!carregando &&
        dados &&
        folhas.map((folha) => (
          <article
            key={folha.paciente.id}
            className="flex flex-col gap-3 rounded-[14px] border border-gray-200 bg-white px-3.5 py-3"
          >
            <header className="flex items-start gap-2">
              <div className="flex-1 min-w-0 flex flex-col gap-0.5 text-[13px] text-black">
                <span>
                  <b>Cliente:</b> {folha.paciente.nome}
                </span>
                <span>
                  <b>Terapeuta:</b> {terapeutasDoMes(folha.sessoes).join(', ') || '—'}
                </span>
                <span>
                  <b>Mês:</b> {mesPorExtenso(dados.mes)}
                </span>
              </div>
              {pode(PERMISSAO.RESUMOS_BOTAO_EXPORTAR_PDF) && (
                <button
                  type="button"
                  aria-label={`Exportar PDF de ${folha.paciente.nome}`}
                  disabled={exportando !== null}
                  onClick={() => exportar([folha], folha.paciente.id)}
                  className="h-9 shrink-0 flex items-center gap-1.5 px-3 rounded-[10px] border border-primary bg-white text-[12px] font-bold text-primary disabled:opacity-50"
                >
                  <i
                    className={
                      exportando === folha.paciente.id ? 'pi pi-spin pi-spinner text-[11px]' : 'pi pi-file-pdf text-[11px]'
                    }
                  />
                  PDF
                </button>
              )}
            </header>

            <h2 className="m-0 text-center text-[14px] font-bold uppercase text-red-900 underline">
              Relatório evolutivo de sessão
            </h2>

            {folha.sessoes.map((sessao) => (
              <section
                key={sessao.id}
                className="flex flex-col gap-2 border-t border-gray-200 pt-3 first-of-type:border-t-0 first-of-type:pt-0"
              >
                <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[13px] text-black">
                  <span>
                    <b>Data:</b> {moment(sessao.data, 'YYYY-MM-DD').format('DD/MM/YY')}
                  </span>
                  <span>
                    <b>Hora inicial:</b> {sessao.horaInicio || '—'}
                  </span>
                  <span>
                    <b>Hora final:</b> {sessao.horaFim || '—'}
                  </span>
                </div>
                <p className="m-0 whitespace-pre-line break-words [overflow-wrap:anywhere] text-[14px] leading-5 text-black">
                  {htmlParaTexto(sessao.resumo)}
                </p>
                {/* O backend só manda sessões assinadas e carimbadas. */}
                {sessao.assinatura && (
                  <AssinaturaECarimbo
                    traco={sessao.assinatura.traco}
                    carimbo={sessao.assinatura.carimbo}
                    assinadaEm={sessao.assinatura.assinadaEm}
                  />
                )}
              </section>
            ))}
          </article>
        ))}
    </div>
  );
};

export default Resumos;
