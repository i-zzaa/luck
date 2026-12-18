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
  Importacao,
  iniciarImportacao,
  juntarLeituras,
  Leitura,
  outroPaciente,
  montarConfirmacao,
  mesCurto,
  nomeDestino,
  Opcao,
  Pendencia,
  pendencias,
  portagePronto,
  ProgramaDoApp,
  programasProntos,
} from '../util/importarRelatorio/importacao';
import type { GradeComImagem } from '../util/importarRelatorio/extrairTexto';
import type { ItemOficial } from '../util/importarRelatorio/itensOficiais';
import type { FolhaLida } from '../util/importarRelatorio/lerQuadrados';
import { lerRelatorio } from '../util/importarRelatorio/lerRelatorio';
import { folhasProntas, nivelDaGrade, nomeDaFolha } from '../util/importarRelatorio/vbmapp';
import { lerPacienteAtual } from '../util/pacienteAtual';
import { FormularioParte, TITULO_PARTE } from './importarRelatorio/FormularioParte';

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

const CARTAO = 'bg-white border border-gray-200 rounded-[14px] px-4 py-4 flex flex-col gap-2';
const PRIMARIO =
  'h-12 shrink-0 rounded-xl bg-primary text-white text-[15px] font-bold disabled:opacity-60';
const SECUNDARIO =
  'h-12 shrink-0 rounded-xl border border-primary bg-white text-[15px] font-bold text-primary disabled:opacity-60';
const TEXTO = 'm-0 text-[14px] leading-[1.45] text-gray-800';

const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

const resumo = (r: Resultado) => {
  const partes = [
    r.importados.length > 0 &&
      contar(r.importados.length, 'programa importado', 'programas importados'),
    (r.avaliacoesPortage ?? 0) > 0 &&
      contar(r.avaliacoesPortage ?? 0, 'avaliação do Portage', 'avaliações do Portage'),
    (r.vbmappFolhas?.guardadas ?? 0) > 0 &&
      contar(r.vbmappFolhas?.guardadas ?? 0, 'folha do VB-MAPP', 'folhas do VB-MAPP'),
    r.ignorados.length > 0 &&
      `${contar(r.ignorados.length, 'programa já estava', 'programas já estavam')} no app`,
  ].filter(Boolean);
  return partes.length ? `${partes.join(', ')}.` : 'Nada novo para importar.';
};

/**
 * Importa os relatórios em PDF para o PEI e para a avaliação (Portage,
 * VB-MAPP e Manual). O PDF é lido no aparelho. Só pergunta o que não dá
 * para saber sozinho, uma parte de cada vez; no fim importa o que está
 * completo e abre o PEI — o relatório não é mostrado de novo. O que ficou
 * para depois continua guardado até completar ou descartar.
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
  const [descartando, setDescartando] = useState(false);
  const [enviando, setEnviando] = useState(false);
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

  const algoPronto = (atual: Importacao) =>
    programasProntos(atual, contexto).length +
      portagePronto(atual, contexto).length +
      folhasProntas(atual, contexto).length >
    0;

  // Sem mais nada para perguntar, importa sozinho o que está completo.
  const abrirProxima = (atual: Importacao, puladas: string[]) => {
    const proxima = pendencias(atual, contexto).find((p) => !puladas.includes(p.chave));
    if (proxima) {
      setParte({ ...proxima, fila: true });
      return;
    }
    setParte(null);
    if (algoPronto(atual)) importar(atual);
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

  const importar = async (atual: Importacao) => {
    if (!dados) return;
    setEnviando(true);
    // O que ficou para depois vai junto na confirmação e continua guardado.
    clearTimeout(relogio.current);
    porGuardar.current = null;
    const faltam = pendencias(atual, contexto).length;
    try {
      await gravacao.current;
      const { data } = await api.post<Resultado>(
        `importacao-relatorio/${pacienteId}/confirmar`,
        montarConfirmacao(atual, contexto, aberto?.id)
      );
      renderToast({
        type: 'success',
        title: 'Relatório importado',
        message: [
          resumo(data),
          faltam > 0 &&
            `${contar(faltam, 'parte ficou', 'partes ficaram')} para completar em “Importar relatório em PDF”.`,
        ]
          .filter(Boolean)
          .join(' '),
        open: true,
      });
      navigate(`/${CONSTANTES_ROUTERS.PEI}`, {
        replace: true,
        state: { pacienteId: dados.paciente },
      });
    } catch (error) {
      // Nada foi importado: a conferência continua guardada.
      porGuardar.current = atual;
      guardar();
      renderToast(buildErrorToast(error, 'Não foi possível importar o relatório.'));
      setEnviando(false);
    }
  };

  const irParaProtocolo = () =>
    navigate(`/${CONSTANTES_ROUTERS.PROTOCOLO}`, { replace: true });

  if (!pacienteId) {
    return (
      <section className={CARTAO}>
        <p className={TEXTO}>
          Escolha o paciente no Protocolo de Avaliação para importar o relatório dele.
        </p>
        <button type="button" onClick={irParaProtocolo} className={PRIMARIO}>
          Ir para o Protocolo de Avaliação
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

  if (!importacao) {
    return (
      <div className="mt-2 flex flex-col gap-3">
        {cabecalho}
        <section className={CARTAO}>
          <h2 className="m-0 text-[18px] font-bold text-[#27272a]">Escolha os relatórios em PDF</h2>
          <p className={TEXTO}>
            O relatório vai direto para o PEI e para a avaliação: programas, metas,
            a data, a tabela do Portage e as folhas do VB-MAPP. O app só pergunta o
            que não consegue saber sozinho.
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
  const pronto = algoPronto(importacao);
  const programaDaParte = importacao.programas.find((p) => p.id === parte?.programaId);
  const avaliacaoDaParte = importacao.portage?.find((a) => a.id === parte?.avaliacaoId);
  const folhaDaParte = importacao.vbmapp?.find((f) => f.id === parte?.folhaId);

  return (
    <div className="mt-2 flex flex-col gap-3">
      {cabecalho}

      {diferencas.length ? (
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
      ) : (
        <section className={CARTAO}>
          <span className="text-[13px] text-gray-800 break-words">{importacao.arquivo}</span>
          <h2 className="m-0 text-[18px] font-bold text-[#27272a]">
            {enviando
              ? 'Importando…'
              : faltam.length
              ? `Falta completar ${contar(faltam.length, 'parte', 'partes')}`
              : 'Tudo completo'}
          </h2>
          <p className={TEXTO}>
            Cada parte abre o formulário dela. O que estiver completo vai para o PEI e
            para a avaliação; o resto fica guardado aqui.
          </p>
          {faltam.length > 0 && (
            <button
              type="button"
              disabled={enviando}
              onClick={() => completar(importacao)}
              className={PRIMARIO}
            >
              Completar o que falta
            </button>
          )}
          {pronto && (
            <button
              type="button"
              disabled={enviando}
              onClick={() => importar(importacao)}
              className={faltam.length ? SECUNDARIO : PRIMARIO}
            >
              {faltam.length ? 'Importar o que está pronto' : 'Importar'}
            </button>
          )}
        </section>
      )}

      <button
        type="button"
        disabled={enviando}
        onClick={() => setDescartando(true)}
        className="h-12 text-[14px] font-bold text-[#b91c1c] disabled:opacity-60"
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
        open={descartando}
        onClose={() => !enviando && setDescartando(false)}
        titulo="Descartar esta importação?"
        descricao="O que ficou para completar é perdido. O que já foi importado continua no PEI."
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
