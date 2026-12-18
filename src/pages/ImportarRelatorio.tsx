import { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import moment from 'moment';
import { useLocation, useNavigate } from 'react-router-dom';
import { BottomSheet } from '../components/bottomSheet';
import { dataCiclo, useCiclosAvaliacao } from '../components/filtroCiclo';
import { LoadingHeron } from '../components/loading';
import { useToast } from '../contexts/toast';
import { CONSTANTES_ROUTERS } from '../routes/OtherRoutes';
import { api } from '../server';
import { buildErrorToast } from '../util/error';
import {
  Contexto,
  diferencasDoPaciente,
  entra,
  Importacao,
  iniciarImportacao,
  juntarLeituras,
  Leitura,
  metasQueEntram,
  outroPaciente,
  montarConfirmacao,
  mesCurto,
  nomeDestino,
  oficialDaMeta,
  respostaDaMeta,
  Opcao,
  Pendencia,
  pendencias,
  portagePronto,
  portageQueEntra,
  ProgramaDoApp,
  programasProntos,
} from '../util/importarRelatorio/importacao';
import type { GradeComImagem } from '../util/importarRelatorio/extrairTexto';
import type { ItemOficial } from '../util/importarRelatorio/itensOficiais';
import type { FolhaLida } from '../util/importarRelatorio/lerQuadrados';
import { lerRelatorio } from '../util/importarRelatorio/lerRelatorio';
import {
  folhasProntas,
  folhasQueEntram,
  montarFolhas,
  nivelDaGrade,
  nomeDaFolha,
  preencheAvaliacao,
} from '../util/importarRelatorio/vbmapp';
import { lerPacienteAtual } from '../util/pacienteAtual';
import { FormularioParte, TITULO_PARTE } from './importarRelatorio/FormularioParte';
import { FolhaConferencia } from './importarRelatorio/FolhaConferencia';
import { PortageConferencia } from './importarRelatorio/PortageConferencia';
import { ProgramaConferencia } from './importarRelatorio/ProgramaConferencia';

interface DadosPaciente {
  paciente: { id: number; nome: string; dataNascimento?: string | null };
  programas: ProgramaDoApp[];
  programasDoPaciente: number[];
  itensOficiais: ItemOficial[];
  itensRespondidos: string[];
  portageHistorico?: string[];
  vbmappHistorico?: string[];
  procedimentos: Opcao[];
}

interface Resultado {
  importados: string[];
  ignorados: string[];
  respostas?: { portage: number; vbmapp: number };
  avaliacoesPortage?: number;
  vbmappFolhas?: { guardadas: number; preenchidos: number };
}

const TAMANHO_MAXIMO = 20 * 1024 * 1024;
const ESPERA_PARA_GUARDAR = 800;
const MESES_ATE_REAVALIACAO = 6;

const CARTAO = 'bg-white border border-gray-200 rounded-[14px] px-4 py-4 flex flex-col gap-2';
const PRIMARIO =
  'h-12 shrink-0 rounded-xl bg-primary text-white text-[15px] font-bold disabled:opacity-60';
const SECUNDARIO =
  'h-12 shrink-0 rounded-xl border border-primary bg-white text-[15px] font-bold text-primary disabled:opacity-60';
const TEXTO = 'm-0 text-[14px] leading-[1.45] text-gray-800';

const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/**
 * Importa para o Manual do PEI os programas e as metas de um relatório em
 * PDF. O PDF é lido no aparelho; só vai para o servidor o que foi conferido.
 * O que o PDF não traz abre o formulário daquela parte.
 */
const ImportarRelatorio = () => {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { renderToast } = useToast();
  const [pacienteId] = useState(() => state?.pacienteId?.id ?? lerPacienteAtual()?.id ?? null);
  const { ciclos, aberto } = useCiclosAvaliacao(pacienteId);

  const [dados, setDados] = useState<DadosPaciente | null>(null);
  const [erro, setErro] = useState(false);
  const [lendo, setLendo] = useState(false);
  const [importacao, setImportacao] = useState<Importacao | null>(null);
  // Recortes da folha do VB-MAPP, por folha e nível. Ficam só no aparelho.
  const [imagens, setImagens] = useState<Record<string, string>>({});
  // Formulário aberto. `fila`: passa ao próximo ao salvar ou adiar.
  const [parte, setParte] = useState<(Pendencia & { fila: boolean }) | null>(null);
  const [adiadas, setAdiadas] = useState<string[]>([]);
  const [revisando, setRevisando] = useState(false);
  const [descartando, setDescartando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const arquivoRef = useRef<HTMLInputElement>(null);

  const carregar = useCallback(async () => {
    if (!pacienteId) return;
    setErro(false);
    try {
      const { data } = await api.get(`importacao-relatorio/${pacienteId}`);
      const { rascunho, ...resto } = data;
      setDados(resto);
      setImportacao(rascunho?.versao === 1 ? rascunho : null);
    } catch (error) {
      setErro(true);
      renderToast(buildErrorToast(error, 'Não foi possível abrir a importação.'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pacienteId]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const contexto: Contexto = useMemo(
    () => ({
      programas: dados?.programas ?? [],
      programasDoPaciente: dados?.programasDoPaciente ?? [],
      itensOficiais: dados?.itensOficiais ?? [],
      itensRespondidos: dados?.itensRespondidos ?? [],
      mesesPortage: dados?.portageHistorico ?? [],
      datasVbmapp: dados?.vbmappHistorico ?? [],
      dataMinima: ciclos.find((c) => !c.aberto)?.fim ?? undefined,
      dataMaxima: moment().format('YYYY-MM-DD'),
    }),
    [dados, ciclos]
  );

  // Guarda a conferência no servidor enquanto a pessoa preenche. Uma
  // gravação por vez, para a mais nova nunca ser trocada pela anterior.
  const porGuardar = useRef<Importacao | null>(null);
  const relogio = useRef<ReturnType<typeof setTimeout>>();
  const gravacao = useRef<Promise<unknown>>(Promise.resolve());
  const guardar = useCallback(() => {
    clearTimeout(relogio.current);
    const rascunho = porGuardar.current;
    porGuardar.current = null;
    if (rascunho) {
      gravacao.current = gravacao.current.then(() =>
        api
          .put(`importacao-relatorio/${pacienteId}/rascunho`, { rascunho })
          .catch((error) =>
            renderToast(buildErrorToast(error, 'Não foi possível guardar a conferência.'))
          )
      );
    }
    return gravacao.current;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pacienteId]);

  useEffect(
    () => () => {
      guardar();
    },
    [guardar]
  );

  const mudar = (nova: Importacao) => {
    setImportacao(nova);
    porGuardar.current = nova;
    clearTimeout(relogio.current);
    relogio.current = setTimeout(guardar, ESPERA_PARA_GUARDAR);
  };

  const abrirProxima = (atual: Importacao, puladas: string[]) => {
    const proxima = pendencias(atual, contexto).find((p) => !puladas.includes(p.chave));
    setParte(proxima ? { ...proxima, fila: true } : null);
  };

  const completar = (atual: Importacao) => {
    setAdiadas([]);
    abrirProxima(atual, []);
  };

  // Um ou mais relatórios do mesmo paciente: viram uma conferência só (ver
  // juntarLeituras). PDF que não dá para ler fica de fora com aviso; de
  // outro paciente, nada é importado.
  const escolherArquivo = async (evento: ChangeEvent<HTMLInputElement>) => {
    const arquivos = Array.from(evento.target.files ?? []);
    evento.target.value = '';
    if (!arquivos.length || !dados) return;

    const falhar = (message: string) =>
      renderToast({ type: 'failure', title: 'PDF não importado', message, open: true });
    const varios = arquivos.length > 1;
    const deFora: string[] = [];
    const recusar = (arquivo: File, motivo: string) =>
      varios ? deFora.push(`${arquivo.name}: ${motivo}`) : falhar(motivo);

    setLendo(true);
    try {
      const { extrairTexto } = await import('../util/importarRelatorio/extrairTexto');
      const leituras: Leitura<FolhaLida<GradeComImagem>>[] = [];
      for (const arquivo of arquivos) {
        if (arquivo.type !== 'application/pdf' && !/\.pdf$/i.test(arquivo.name)) {
          recusar(arquivo, 'não é PDF.');
          continue;
        }
        if (arquivo.size > TAMANHO_MAXIMO) {
          recusar(arquivo, 'passa de 20 MB.');
          continue;
        }
        try {
          const { linhas, folhas } = await extrairTexto(arquivo);
          const lido = lerRelatorio(linhas, dados.programas.map((p) => p.nome));
          if (!lido.programas.length && !lido.portage.length && !folhas.length) {
            recusar(
              arquivo,
              linhas.length
                ? 'Não encontrei programas com metas, a tabela do Portage nem a folha do VB-MAPP.'
                : 'Este PDF não tem texto. Foto ou papel escaneado não é lido.'
            );
            continue;
          }
          leituras.push({ arquivo: arquivo.name, lido, folhas });
        } catch {
          recusar(arquivo, 'Não foi possível ler o arquivo. Veja se ele abre e não tem senha.');
        }
      }
      if (!leituras.length) {
        if (varios) falhar(`Nenhum relatório lido. ${deFora.join(' ')}`);
        return;
      }
      const outro = outroPaciente(leituras);
      if (outro) {
        falhar(`${outro} é de outro paciente. Escolha só relatórios do mesmo paciente.`);
        return;
      }
      if (deFora.length) {
        renderToast({
          type: 'warning',
          title: `${contar(deFora.length, 'PDF ficou', 'PDFs ficaram')} de fora`,
          message: deFora.join(' '),
          open: true,
        });
      }

      const { lido, folhas, arquivo } = juntarLeituras(leituras);
      const guardarImagens = (vbmapp: Importacao['vbmapp']) =>
        setImagens(
          Object.fromEntries(
            folhas.flatMap(({ grades }, i) =>
              grades.map((grade) => [
                `${vbmapp?.[i]?.id}-${nivelDaGrade(grade, dados.itensOficiais)}`,
                grade.imagem,
              ])
            )
          )
        );

      // Conferência já começada, sem as folhas: entra só o que falta, e o que
      // a pessoa preencheu não muda.
      if (importacao) {
        if (lido.paciente !== importacao.paciente || lido.data !== importacao.data) {
          falhar('Estes não são os relatórios desta conferência. Escolha os mesmos PDFs.');
          return;
        }
        if (!folhas.length) {
          falhar('Não encontrei a folha do VB-MAPP nestes PDFs.');
          return;
        }
        const vbmapp = montarFolhas(folhas, dados.itensOficiais);
        guardarImagens(vbmapp);
        mudar({ ...importacao, vbmapp });
        return;
      }
      const nova = iniciarImportacao(lido, arquivo, dados.programas, folhas, dados.itensOficiais);
      guardarImagens(nova.vbmapp);
      mudar(nova);
      // Paciente diferente: primeiro confirma que o PDF é dele.
      if (!diferencasDoPaciente(nova, dados.paciente).length) completar(nova);
    } finally {
      setLendo(false);
    }
  };

  const descartar = async () => {
    setEnviando(true);
    clearTimeout(relogio.current);
    porGuardar.current = null;
    try {
      await gravacao.current;
      await api.delete(`importacao-relatorio/${pacienteId}/rascunho`);
      setImportacao(null);
      setDescartando(false);
    } catch (error) {
      renderToast(buildErrorToast(error, 'Não foi possível descartar a importação.'));
    }
    setEnviando(false);
  };

  const importar = async () => {
    if (!importacao) return;
    setEnviando(true);
    // O que ficou para depois vai junto na confirmação.
    clearTimeout(relogio.current);
    porGuardar.current = null;
    try {
      await gravacao.current;
      const { data } = await api.post(
        `importacao-relatorio/${pacienteId}/confirmar`,
        montarConfirmacao(importacao, contexto, aberto?.id)
      );
      setResultado(data);
      setRevisando(false);
      await carregar();
    } catch (error) {
      // Nada foi importado: a conferência continua guardada.
      porGuardar.current = importacao;
      guardar();
      renderToast(buildErrorToast(error, 'Não foi possível importar o relatório.'));
    }
    setEnviando(false);
  };

  const irParaPei = () =>
    navigate(`/${CONSTANTES_ROUTERS.PEI}`, {
      replace: true,
      state: dados ? { pacienteId: dados.paciente } : undefined,
    });

  if (!pacienteId) {
    return (
      <section className={CARTAO}>
        <p className={TEXTO}>Escolha o paciente no PEI para importar o relatório dele.</p>
        <button type="button" onClick={irParaPei} className={PRIMARIO}>
          Ir para o PEI
        </button>
      </section>
    );
  }

  if (erro) {
    return (
      <section className={CARTAO}>
        <p className={TEXTO}>Não foi possível abrir a importação deste paciente.</p>
        <button type="button" onClick={carregar} className={PRIMARIO}>
          Tentar de novo
        </button>
      </section>
    );
  }

  if (!dados) return <LoadingHeron />;

  const cabecalho = (
    <section className={CARTAO}>
      <span className="text-[13px] text-gray-800">Paciente</span>
      <h2 className="m-0 text-[18px] font-bold text-[#27272a] break-words">{dados.paciente.nome}</h2>
    </section>
  );

  const campoArquivo = (
    <input
      ref={arquivoRef}
      type="file"
      accept="application/pdf,.pdf"
      multiple
      aria-label="Relatório em PDF"
      onChange={escolherArquivo}
      className="sr-only"
      tabIndex={-1}
    />
  );

  if (resultado) {
    const restam = importacao?.programas.length ?? 0;
    const restaPortage = importacao?.portage?.length ?? 0;
    const avaliacoes = resultado.avaliacoesPortage ?? 0;
    const restaVbmapp = importacao?.vbmapp?.length ?? 0;
    const { guardadas = 0, preenchidos = 0 } = resultado.vbmappFolhas ?? {};
    const textoFolhas = contar(guardadas, 'folha do VB-MAPP guardada', 'folhas do VB-MAPP guardadas');
    const textoAvaliacoes = contar(
      avaliacoes,
      'avaliação do Portage guardada',
      'avaliações do Portage guardadas'
    );
    const linhas = [avaliacoes > 0 && textoAvaliacoes, guardadas > 0 && textoFolhas].filter(Boolean);
    // Sem programa, o que entrou é o título.
    const semPrograma = !resultado.importados.length && linhas.length > 0;
    return (
      <div className="mt-2 flex flex-col gap-3">
        {cabecalho}
        <section className={CARTAO} role="status">
          <h2 className="m-0 text-[18px] font-bold text-[#27272a]">
            {semPrograma
              ? linhas[0]
              : contar(resultado.importados.length, 'programa importado', 'programas importados')}
          </h2>
          {!!resultado.importados.length && (
            <p className={TEXTO}>{resultado.importados.join(', ')}</p>
          )}
          {linhas.slice(semPrograma ? 1 : 0).map((linha) => (
            <p key={String(linha)} className={TEXTO}>
              {linha}.
            </p>
          ))}
          {preenchidos > 0 && (
            <p className={TEXTO}>
              {contar(preenchidos, 'marco respondido', 'marcos respondidos')} na avaliação do
              VB-MAPP, pela folha mais recente.
            </p>
          )}
          {!!(resultado.respostas?.portage || resultado.respostas?.vbmapp) && (
            <p className={TEXTO}>
              Respostas das metas na avaliação: {resultado.respostas.portage} do Portage e{' '}
              {resultado.respostas.vbmapp} do VB-MAPP.
            </p>
          )}
          {!!resultado.ignorados.length && (
            <p className={TEXTO}>
              Já estavam no app e não mudaram: {resultado.ignorados.join(', ')}.
            </p>
          )}
          {restam > 0 && (
            <p className="m-0 text-[14px] leading-[1.45] text-[#9a3412]">
              {contar(restam, 'programa ficou guardado', 'programas ficaram guardados')} para
              completar depois.
            </p>
          )}
          {restaPortage > 0 && (
            <p className="m-0 text-[14px] leading-[1.45] text-[#9a3412]">
              {contar(restaPortage, 'avaliação do Portage ficou guardada', 'avaliações do Portage ficaram guardadas')}{' '}
              para completar depois.
            </p>
          )}
          {restaVbmapp > 0 && (
            <p className="m-0 text-[14px] leading-[1.45] text-[#9a3412]">
              {contar(restaVbmapp, 'folha do VB-MAPP ficou guardada', 'folhas do VB-MAPP ficaram guardadas')}{' '}
              para completar depois.
            </p>
          )}
        </section>
        <button type="button" onClick={irParaPei} className={PRIMARIO}>
          Ver no PEI
        </button>
        {restam + restaPortage + restaVbmapp > 0 && (
          <button type="button" onClick={() => setResultado(null)} className={SECUNDARIO}>
            Completar o que falta
          </button>
        )}
      </div>
    );
  }

  if (!importacao) {
    return (
      <div className="mt-2 flex flex-col gap-3">
        {cabecalho}
        <section className={CARTAO}>
          <h2 className="m-0 text-[18px] font-bold text-[#27272a]">Escolha os relatórios em PDF</h2>
          <p className={TEXTO}>
            O app separa os programas, as metas, a data, a tabela do Portage e
            as folhas do VB-MAPP, e diz o que é do Portage, do VB-MAPP ou
            do Manual. Você confere antes de salvar, e o que o
            PDF não trouxer é perguntado.
          </p>
          <p className={TEXTO}>
            Pode escolher vários relatórios do mesmo paciente de uma vez: o mais
            recente vira o PEI, e a tabela do Portage e as folhas do VB-MAPP
            juntam os meses de todos.
          </p>
          <p className={TEXTO}>Funciona com PDF salvo do Word. Foto ou papel escaneado não é lido.</p>
          {campoArquivo}
          <button
            type="button"
            disabled={lendo}
            onClick={() => arquivoRef.current?.click()}
            className={PRIMARIO}
          >
            {lendo ? 'Lendo os relatórios…' : 'Escolher os PDFs'}
          </button>
        </section>
      </div>
    );
  }

  const diferencas = importacao.pacienteConferido
    ? []
    : diferencasDoPaciente(importacao, dados.paciente);
  const faltam = pendencias(importacao, contexto);
  const prontos = programasProntos(importacao, contexto);
  const queEntram = importacao.programas.filter((p) => entra(p, contexto));
  const incompletos = queEntram.length - prontos.length;
  const historico = portagePronto(importacao, contexto);
  const historicoIncompleto = portageQueEntra(importacao, contexto).length - historico.length;
  const folhas = folhasProntas(importacao, contexto);
  const folhasIncompletas = folhasQueEntram(importacao, contexto).length - folhas.length;
  const oQueImporta = (programas: string) =>
    [
      prontos.length && programas,
      historico.length && 'o histórico do Portage',
      folhas.length && 'o VB-MAPP',
    ]
      .filter(Boolean)
      .join(', ')
      .replace(/, ([^,]*)$/, ' e $1');
  // Como em montarConfirmacao: item oficial sem resposta entra como meta
  // escrita; meta sem descrição não entra.
  const destinos = prontos.flatMap((p) =>
    metasQueEntram(p, contexto)
      .filter((m) => m.texto.trim())
      .map((m) => (respostaDaMeta(m) ? oficialDaMeta(m, p, contexto) : null))
  );
  const noPortage = destinos.filter((d) => d?.startsWith('portage')).length;
  const noVbmapp = destinos.filter((d) => d?.startsWith('vbmapp')).length;
  const noManual = destinos.length - noPortage - noVbmapp;
  const novos = prontos.filter((p) => p.destino?.tipo === 'novo');
  const metas = importacao.programas.flatMap((p) => p.metas);
  const usaData = importacao.usarData && !faltam.some((f) => f.tipo === 'data');
  const programaDaParte = importacao.programas.find((p) => p.id === parte?.programaId);
  const avaliacaoDaParte = importacao.portage?.find((a) => a.id === parte?.avaliacaoId);

  const folhaDaParte = importacao.vbmapp?.find((f) => f.id === parte?.folhaId);

  return (
    <div className="mt-2 flex flex-col gap-3">
      {cabecalho}

      {!!diferencas.length && (
        <section role="alert" className="rounded-[14px] border border-[#ea580c] bg-[#fff7ed] px-4 py-4 flex flex-col gap-2.5">
          <h2 className="m-0 text-[16px] font-bold text-[#9a3412]">Este relatório é do paciente certo?</h2>
          <p className="m-0 text-[14px] leading-[1.45] text-[#27272a]">
            {diferencas.includes('nome') &&
              (importacao.paciente
                ? `No PDF, o nome é “${importacao.paciente}”. `
                : 'Não encontrei o nome do paciente no PDF. ')}
            {diferencas.includes('nascimento') &&
              `No PDF, o nascimento é ${dataCiclo(importacao.nascimento)}, diferente do cadastro.`}
          </p>
          <button
            type="button"
            onClick={() => {
              const conferida = { ...importacao, pacienteConferido: true };
              mudar(conferida);
              completar(conferida);
            }}
            className={PRIMARIO}
          >
            Sim, é deste paciente
          </button>
          <button type="button" onClick={() => setDescartando(true)} className={SECUNDARIO}>
            Não, escolher outro PDF
          </button>
        </section>
      )}

      <section className={CARTAO}>
        <span className="text-[13px] text-gray-800 break-words">{importacao.arquivo}</span>
        <h2 className="m-0 text-[18px] font-bold text-[#27272a]">
          {contar(importacao.programas.length, 'programa', 'programas')},{' '}
          {contar(metas.length, 'meta', 'metas')}
        </h2>
        <p className={TEXTO}>
          {contar(metas.filter((m) => m.status === 'atingida').length, 'atingida', 'atingidas')},{' '}
          {metas.filter((m) => m.status === 'aquisicao').length} em aquisição,{' '}
          {metas.filter((m) => !m.status).length} sem status no PDF
        </p>
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-gray-200">
          <span className="text-[14px] leading-[1.45] text-[#27272a]">
            {usaData ? (
              <>
                Data da avaliação: <strong>{dataCiclo(importacao.data)}</strong>
              </>
            ) : importacao.usarData ? (
              'Data da avaliação: falta escolher'
            ) : (
              'A data do ciclo não muda'
            )}
          </span>
          <button
            type="button"
            onClick={() => setParte({ chave: 'data', tipo: 'data', fila: false })}
            className="h-11 px-2 text-[14px] font-bold text-primary"
          >
            Trocar
          </button>
        </div>
      </section>

      {!diferencas.length && (
        <section className={CARTAO}>
          {faltam.length ? (
            <>
              <p className="m-0 text-[15px] leading-[1.45] text-[#27272a]">
                {faltam.length === 1
                  ? 'Falta completar ou confirmar 1 parte.'
                  : `Falta completar ou confirmar ${faltam.length} partes.`}
              </p>
              <button type="button" onClick={() => completar(importacao)} className={PRIMARIO}>
                Completar o que falta
              </button>
            </>
          ) : (
            <p className="m-0 text-[15px] leading-[1.45] text-[#27272a]">
              {queEntram.length || historico.length || folhas.length
                ? 'Está tudo completo. Confira abaixo e importe.'
                : 'Não há nada para importar.'}
            </p>
          )}
          {prontos.length + historico.length + folhas.length > 0 && (
            <button
              type="button"
              onClick={() => setRevisando(true)}
              className={faltam.length ? SECUNDARIO : PRIMARIO}
            >
              Importar {oQueImporta(contar(prontos.length, 'programa pronto', 'programas prontos'))}
            </button>
          )}
        </section>
      )}

      <PortageConferencia
        importacao={importacao}
        contexto={contexto}
        onEditar={(avaliacaoId) =>
          setParte({ chave: `${avaliacaoId}-portage`, tipo: 'portage', avaliacaoId, fila: false })
        }
        onIncluir={(incluirPortage) => mudar({ ...importacao, incluirPortage })}
      />

      {importacao.vbmapp?.map((folha) => (
        <FolhaConferencia
          key={folha.id}
          folha={folha}
          importacao={importacao}
          contexto={contexto}
          imagens={imagens}
          onData={() =>
            setParte({
              chave: `${folha.id}-folhaData`,
              tipo: 'folhaData',
              folhaId: folha.id,
              fila: false,
            })
          }
          onNivel={(nivel) =>
            setParte({
              chave: `${folha.id}-folhaNivel-${nivel}`,
              tipo: 'folhaNivel',
              folhaId: folha.id,
              nivel,
              fila: false,
            })
          }
          onIncluir={(incluir) =>
            mudar({
              ...importacao,
              vbmapp: importacao.vbmapp?.map((f) => (f.id === folha.id ? { ...f, incluir } : f)),
            })
          }
        />
      ))}

      {!importacao.vbmapp && (
        <section aria-label="Folhas do VB-MAPP" className={CARTAO}>
          <h2 className="m-0 text-[16px] font-bold text-[#27272a]">Folhas do VB-MAPP</h2>
          <p className={TEXTO}>
            Agora o app também lê os quadrados da folha do VB-MAPP. Escolha o mesmo PDF de novo. O
            que você já preencheu não muda. Escolheu mais de um relatório? Escolha os mesmos de novo.
          </p>
          {campoArquivo}
          <button
            type="button"
            disabled={lendo}
            onClick={() => arquivoRef.current?.click()}
            className={SECUNDARIO}
          >
            {lendo ? 'Lendo as folhas…' : 'Ler as folhas do PDF'}
          </button>
        </section>
      )}

      {!!importacao.programas.length && (
        <h2 className="m-0 px-1 pt-1.5 text-[13px] font-bold tracking-[0.08em] text-gray-800">
          PROGRAMAS DO RELATÓRIO
        </h2>
      )}
      {importacao.programas.map((programa) => (
        <ProgramaConferencia
          key={programa.id}
          programa={programa}
          importacao={importacao}
          contexto={contexto}
          procedimentos={dados.procedimentos}
          onEditar={(tipo) =>
            setParte({ chave: `${programa.id}-${tipo}`, tipo, programaId: programa.id, fila: false })
          }
          onIncluir={(incluir) =>
            mudar({
              ...importacao,
              programas: importacao.programas.map((p) =>
                p.id === programa.id ? { ...p, incluir } : p
              ),
            })
          }
        />
      ))}

      <p className={`${TEXTO} px-1`}>
        {importacao.vbmapp?.length === 0 &&
          !importacao.vbmappPreenchido &&
          'Não encontrei a folha do VB-MAPP neste PDF. Se ela existir, responda em Protocolo. '}
        Os textos finais do relatório não são importados.
      </p>
      <button
        type="button"
        onClick={() => setDescartando(true)}
        className="h-12 text-[14px] font-bold text-[#b91c1c]"
      >
        Descartar e escolher outro PDF
      </button>

      <BottomSheet
        open={Boolean(parte)}
        onClose={() => setParte(null)}
        titulo={
          programaDaParte
            ? nomeDestino(programaDaParte)
            : folhaDaParte
            ? nomeDaFolha(folhaDaParte)
            : parte?.tipo === 'portage'
            ? TITULO_PARTE.portage
            : TITULO_PARTE.data
        }
        descricao={
          parte &&
          [
            avaliacaoDaParte
              ? `Avaliação de ${mesCurto(avaliacaoDaParte.mes)}`
              : parte.nivel
              ? `Nível ${parte.nivel}`
              : parte.tipo !== 'data' && TITULO_PARTE[parte.tipo],
            parte.fila && `faltam ${faltam.length}`]
            .filter(Boolean)
            .join(', ')
        }
      >
        {parte && (
          <>
            <FormularioParte
              key={parte.chave}
              tipo={parte.tipo}
              programa={programaDaParte}
              avaliacao={avaliacaoDaParte}
              folha={folhaDaParte}
              nivel={parte.nivel}
              imagem={imagens[`${parte.folhaId}-${parte.nivel}`]}
              editando={!parte.fila}
              importacao={importacao}
              contexto={contexto}
              procedimentos={dados.procedimentos}
              onSalvar={(mudanca) => {
                const nova = mudanca(importacao);
                mudar(nova);
                if (parte.fila) abrirProxima(nova, adiadas);
                else setParte(null);
              }}
            />
            {parte.fila && (
              <button
                type="button"
                onClick={() => {
                  const puladas = [...adiadas, parte.chave];
                  setAdiadas(puladas);
                  abrirProxima(importacao, puladas);
                }}
                className="h-12 shrink-0 text-[15px] font-bold text-primary"
              >
                Deixar para depois
              </button>
            )}
          </>
        )}
      </BottomSheet>

      <BottomSheet
        open={revisando}
        onClose={() => !enviando && setRevisando(false)}
        titulo={`Importar ${oQueImporta(contar(prontos.length, 'programa', 'programas'))}?`}
        descricao={`Para o PEI de ${dados.paciente.nome}`}
      >
        {!!prontos.length && (
          <>
            <p className="m-0 text-[15px] leading-[1.5] text-[#27272a]">
              {prontos.map(nomeDestino).join(', ')}.
            </p>
            <p className={TEXTO}>
          {[
            [noPortage, 'na avaliação do Portage'],
            [noVbmapp, 'na avaliação do VB-MAPP'],
            [noManual, 'escritas no PEI'],
          ]
            .filter(([n]) => n)
            .map(([n, onde]) => `${contar(Number(n), 'meta', 'metas')} ${onde}`)
            .join(', ')}
          .
            </p>
          </>
        )}
        {!!historico.length && (
          <p className={TEXTO}>
            Histórico do Portage: {historico.map((a) => mesCurto(a.mes)).join(', ')}.
          </p>
        )}
        {folhas.map((folha) => (
          <p key={folha.id} className={TEXTO}>
            {nomeDaFolha(folha)}
            {preencheAvaliacao(folha, importacao, contexto)
              ? ': preenche a avaliação e entra no gráfico.'
              : ': entra só no gráfico.'}
          </p>
        ))}
        {!!novos.length && (
          <p className={TEXTO}>
            {novos.length === 1 ? 'Programa novo' : 'Programas novos'} no Manual:{' '}
            {novos.map(nomeDestino).join(', ')}.
          </p>
        )}
        {usaData && (
          <p className={TEXTO}>
            O ciclo {aberto?.numero ?? 'aberto'} passa a contar de {dataCiclo(importacao.data)}, com
            reavaliação em{' '}
            {moment(importacao.data).add(MESES_ATE_REAVALIACAO, 'months').format('DD/MM/YYYY')}.
          </p>
        )}
        {incompletos > 0 && (
          <p className="m-0 text-[14px] leading-[1.45] text-[#9a3412]">
            {contar(incompletos, 'programa incompleto fica guardado', 'programas incompletos ficam guardados')}{' '}
            para você completar depois.
          </p>
        )}
        {historicoIncompleto > 0 && (
          <p className="m-0 text-[14px] leading-[1.45] text-[#9a3412]">
            {contar(historicoIncompleto, 'avaliação do Portage fica guardada', 'avaliações do Portage ficam guardadas')}{' '}
            para você completar depois.
          </p>
        )}
        {folhasIncompletas > 0 && (
          <p className="m-0 text-[14px] leading-[1.45] text-[#9a3412]">
            {contar(folhasIncompletas, 'folha do VB-MAPP fica guardada', 'folhas do VB-MAPP ficam guardadas')}{' '}
            para você completar depois.
          </p>
        )}
        <button type="button" onClick={importar} disabled={enviando} className={PRIMARIO}>
          {enviando ? 'Importando…' : 'Importar'}
        </button>
        <button
          type="button"
          onClick={() => setRevisando(false)}
          disabled={enviando}
          className="h-12 shrink-0 text-[15px] font-bold text-primary disabled:opacity-60"
        >
          Voltar e conferir
        </button>
      </BottomSheet>

      <BottomSheet
        open={descartando}
        onClose={() => !enviando && setDescartando(false)}
        titulo="Descartar esta importação?"
        descricao="O que você já completou é perdido. O PEI do paciente não muda."
      >
        <button
          type="button"
          onClick={descartar}
          disabled={enviando}
          className="h-12 rounded-xl bg-[#b91c1c] text-white text-[15px] font-bold disabled:opacity-60"
        >
          Descartar
        </button>
        <button
          type="button"
          onClick={() => setDescartando(false)}
          disabled={enviando}
          className="h-12 rounded-xl border border-gray-300 bg-white text-[15px] font-bold text-[#27272a]"
        >
          Cancelar
        </button>
      </BottomSheet>
    </div>
  );
};

export default ImportarRelatorio;
