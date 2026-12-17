import { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import moment from 'moment';
import { CalendarioData } from '../../components/calendarioData';
import { SeletorBottomSheet } from '../../components/seletorBottomSheet';
import {
  AvaliacaoPortage,
  CAMPOS_TEXTO,
  Contexto,
  Destino,
  Importacao,
  MetaImportacao,
  nomeDestino,
  Opcao,
  ProgramaImportacao,
  TipoPendencia,
  dataValida,
  metaIncompleta,
  metasQueEntram,
  metasSemDestino,
  oficialDaMeta,
  ProgramaDoApp,
  Resposta,
  respostaDaMeta,
  sugestoesDaMeta,
} from '../../util/importarRelatorio/importacao';
import {
  chaveOficial,
  identificarPrograma,
  ItemOficial,
  NOME_PROTOCOLO,
} from '../../util/importarRelatorio/itensOficiais';
import type { StatusLido } from '../../util/importarRelatorio/lerRelatorio';
import type { FolhaVbmapp } from '../../util/importarRelatorio/vbmapp';
import { FormularioFolhaData, FormularioFolhaNivel } from './FormularioFolha';
import { FormularioPortage } from './FormularioPortage';

const BOTAO = 'h-12 shrink-0 rounded-xl text-[15px] font-bold disabled:opacity-60';
const CAMPO =
  'w-full p-3 rounded-xl border border-gray-300 bg-white text-[16px] leading-[1.4] text-[#27272a] font-sans focus:outline-none focus:border-primary';

interface Partes {
  importacao: Importacao;
  contexto: Contexto;
  procedimentos: Opcao[];
}

interface FormularioProps extends Partes {
  tipo: TipoPendencia;
  programa?: ProgramaImportacao;
  avaliacao?: AvaliacaoPortage;
  folha?: FolhaVbmapp;
  nivel?: number;
  imagem?: string;
  // Na conferência, mostra tudo da parte; na fila, só o que falta.
  editando: boolean;
  onSalvar: (mudar: (importacao: Importacao) => Importacao) => void;
}

const trocarPrograma =
  (id: string, mudanca: Partial<ProgramaImportacao>) =>
  (importacao: Importacao): Importacao => ({
    ...importacao,
    programas: importacao.programas.map((p) => (p.id === id ? { ...p, ...mudanca } : p)),
  });

export const TITULO_PARTE: Record<TipoPendencia, string> = {
  data: 'Data da avaliação',
  portage: 'Histórico do Portage',
  folhaData: 'Data da avaliação',
  folhaNivel: 'Marcos',
  programa: 'Programa no app',
  itens: 'Itens oficiais',
  campos: 'Dados do programa',
  metas: 'Metas',
};

/**
 * Formulário de uma parte do relatório. É o mesmo para completar o que o PDF
 * não traz e para corrigir o que foi lido.
 */
export function FormularioParte(props: FormularioProps) {
  const topo = useRef<HTMLDivElement>(null);
  // Próximo da fila: volta ao começo do sheet.
  useEffect(() => {
    topo.current?.scrollIntoView?.({ block: 'start' });
  }, []);

  return (
    <div ref={topo} className="flex flex-col gap-4">
      {props.tipo === 'data' && <FormularioData {...props} />}
      {props.tipo === 'portage' && props.avaliacao && (
        <FormularioPortage {...props} avaliacao={props.avaliacao} />
      )}
      {props.tipo === 'folhaData' && props.folha && (
        <FormularioFolhaData {...props} folha={props.folha} />
      )}
      {props.tipo === 'folhaNivel' && props.folha && props.nivel && (
        <FormularioFolhaNivel {...props} folha={props.folha} nivel={props.nivel} />
      )}
      {props.tipo === 'programa' && props.programa && (
        <FormularioPrograma {...props} programa={props.programa} />
      )}
      {props.tipo === 'itens' && props.programa && (
        <FormularioItens {...props} programa={props.programa} />
      )}
      {props.tipo === 'campos' && props.programa && (
        <FormularioCampos {...props} programa={props.programa} />
      )}
      {props.tipo === 'metas' && props.programa && (
        <FormularioMetas {...props} programa={props.programa} />
      )}
    </div>
  );
}

type ComPrograma = FormularioProps & { programa: ProgramaImportacao };

function Salvar({ pode, onClick }: { pode: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={!pode}
      onClick={onClick}
      className={clsx(BOTAO, 'bg-primary text-white')}
    >
      Salvar
    </button>
  );
}

function FormularioData({ importacao, contexto, onSalvar }: FormularioProps) {
  const [data, setData] = useState(dataValida(importacao.data, contexto) ? importacao.data : '');
  return (
    <>
      <p className="m-0 text-[15px] leading-[1.45] text-[#27272a]">
        {importacao.data && !dataValida(importacao.data, contexto)
          ? `O relatório traz ${moment(importacao.data).format('DD/MM/YYYY')}, que não cabe no ciclo aberto. `
          : !importacao.data && 'Não encontrei a data no relatório. '}
        Escolha o dia em que a avaliação foi feita.
      </p>
      <CalendarioData
        valor={data}
        min={contexto.dataMinima}
        max={contexto.dataMaxima}
        onChange={setData}
      />
      <Salvar
        pode={dataValida(data, contexto)}
        onClick={() => onSalvar((i) => ({ ...i, data, usarData: true }))}
      />
      <button
        type="button"
        onClick={() => onSalvar((i) => ({ ...i, usarData: false }))}
        className={clsx(BOTAO, 'border border-primary bg-white text-primary')}
      >
        Manter a data atual do ciclo
      </button>
    </>
  );
}

function OpcaoRadio({
  marcado,
  onClick,
  titulo,
  apoio,
}: {
  marcado: boolean;
  onClick: () => void;
  titulo: string;
  apoio?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={marcado}
      onClick={onClick}
      className={clsx(
        'min-h-[52px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-left',
        marcado ? 'border-2 border-primary bg-[#faf5fc]' : 'border border-gray-200 bg-white'
      )}
    >
      <span
        aria-hidden
        className={clsx(
          'w-5 h-5 shrink-0 rounded-full box-border',
          marcado ? 'border-[6px] border-primary' : 'border-2 border-gray-400'
        )}
      />
      <span className="flex-1 flex flex-col gap-0.5">
        <span className="text-[15px] font-bold text-[#27272a]">{titulo}</span>
        {apoio && <span className="text-[13px] text-gray-800">{apoio}</span>}
      </span>
    </button>
  );
}

// “Mando (VB-MAPP)”: a lista junta os programas dos três protocolos.
const comProtocolo = (p: ProgramaDoApp): Opcao => ({
  id: p.id,
  nome: `${p.nome} (${NOME_PROTOCOLO[p.protocolo]})`,
});

function FormularioPrograma({ programa, importacao, contexto, onSalvar }: ComPrograma) {
  const { destino, nomePdf } = programa;
  const achado = identificarPrograma(nomePdf, contexto.programas)?.programa;
  const [tipo, setTipo] = useState<Destino['tipo'] | 'sugerido' | null>(
    destino?.tipo === 'existente' && destino.id === achado?.id ? 'sugerido' : destino?.tipo ?? null
  );
  const [nome, setNome] = useState(destino?.tipo === 'novo' ? destino.nome : nomePdf);
  const [existenteId, setExistenteId] = useState<number | null>(
    destino?.tipo === 'existente' ? destino.id : null
  );
  const existente = contexto.programas.find((p) => p.id === existenteId);
  const nomeNovo = nome.replace(/\s+/g, ' ').trim();

  // Mesmo nome de um programa do app: é ele, não um segundo igual.
  const igual = contexto.programas.find(
    (p) => p.nome.toLowerCase() === nomeNovo.toLowerCase()
  );
  const escolhido: Destino | null =
    tipo === 'sugerido' && achado
      ? { tipo: 'existente', id: achado.id, nome: achado.nome }
      : tipo === 'existente'
      ? existente
        ? { tipo, id: existente.id, nome: existente.nome }
        : null
      : tipo === 'novo' && nomeNovo
      ? igual
        ? { tipo: 'existente', id: igual.id, nome: igual.nome }
        : { tipo, nome: nomeNovo }
      : null;
  const repetido = importacao.programas.some(
    (p) =>
      p.id !== programa.id &&
      p.incluir &&
      escolhido &&
      p.destino?.nome.toLowerCase() === escolhido.nome.toLowerCase()
  );
  const jaTem =
    escolhido?.tipo === 'existente' && contexto.programasDoPaciente.includes(escolhido.id);

  return (
    <>
      <p className="m-0 text-[15px] leading-[1.45] text-[#27272a]">
        {nomePdf ? (
          <>
            No relatório está <strong>“{nomePdf}”</strong>.{' '}
            {achado
              ? 'Qual é o programa no app?'
              : 'Esse nome não existe no Portage, no VB-MAPP nem no Manual. Quer importar como um programa novo do Manual?'}
          </>
        ) : (
          'Não encontrei o nome deste programa no relatório. Digite o nome ou escolha um programa do app.'
        )}
      </p>
      <div role="radiogroup" aria-label="Programa no app" className="flex flex-col gap-2">
        {achado && (
          <OpcaoRadio
            marcado={tipo === 'sugerido'}
            onClick={() => setTipo('sugerido')}
            titulo={`${achado.nome}, do ${NOME_PROTOCOLO[achado.protocolo]}`}
          />
        )}
        <OpcaoRadio
          marcado={tipo === 'novo'}
          onClick={() => setTipo('novo')}
          titulo="Importar como programa novo do Manual"
          apoio="Fica disponível para todos os pacientes"
        />
        <OpcaoRadio
          marcado={tipo === 'existente'}
          onClick={() => setTipo('existente')}
          titulo={achado ? 'Outro programa que já existe' : 'Usar um programa que já existe'}
        />
      </div>
      {tipo === 'novo' && (
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-bold text-[#3f3f46]">Nome do programa</span>
          <input
            type="text"
            maxLength={191}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            className={CAMPO}
          />
        </label>
      )}
      {tipo === 'existente' && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="programa-existente" className="text-[13px] font-bold text-[#3f3f46]">
            Programa do app
          </label>
          <SeletorBottomSheet
            id="programa-existente"
            titulo="Programa do app"
            options={contexto.programas.map(comProtocolo)}
            value={existente ? comProtocolo(existente) : null}
            onChange={(opcao) => setExistenteId(opcao?.id ?? null)}
            clearable={false}
            className="w-full"
          />
        </div>
      )}
      {repetido && (
        <p role="alert" className="m-0 text-[14px] text-[#9a3412]">
          Outro programa deste relatório já usa “{escolhido?.nome}”. Escolha outro nome.
        </p>
      )}
      {jaTem && !repetido && (
        <p role="status" className="m-0 text-[14px] text-[#9a3412]">
          O paciente já tem “{escolhido?.nome}” no Manual. O que está lá não muda: deste programa,
          só entram metas que forem itens do Portage ou do VB-MAPP ainda sem resposta.
        </p>
      )}
      <Salvar
        pode={Boolean(escolhido) && !repetido}
        onClick={() => onSalvar(trocarPrograma(programa.id, { destino: escolhido }))}
      />
    </>
  );
}

const rotuloItem = (item: ItemOficial) =>
  `${NOME_PROTOCOLO[item.protocolo]}, ${item.programa}, ${item.grupo}`;

/** Cada meta é um item oficial do protocolo ou foi escrita à mão (Manual)? */
function FormularioItens({ programa, importacao, contexto, editando, onSalvar }: ComPrograma) {
  const [metas] = useState(() =>
    editando ? programa.metas : metasSemDestino(programa, importacao, contexto)
  );
  // undefined: falta escolher.
  const [escolhas, setEscolhas] = useState<Record<string, string | null | undefined>>(() =>
    Object.fromEntries(metas.map((m) => [m.id, oficialDaMeta(m, programa, contexto)]))
  );
  const opcoes = useMemo(
    () =>
      contexto.itensOficiais.map((item) => ({
        id: chaveOficial(item),
        nome: `${rotuloItem(item)}: ${item.nome}`,
      })),
    [contexto.itensOficiais]
  );

  // Item que outra meta já usa, aqui ou em outro programa.
  const usados = importacao.programas
    .filter((p) => p.incluir)
    .flatMap((p) =>
      metasQueEntram(p, contexto).map((m) =>
        p.id === programa.id && m.id in escolhas ? escolhas[m.id] : oficialDaMeta(m, p, contexto)
      )
    )
    .filter(Boolean);
  const repetido = (chave?: string | null) =>
    Boolean(chave) && usados.filter((usado) => usado === chave).length > 1;
  const completo = metas.every(
    (m) => escolhas[m.id] !== undefined && !repetido(escolhas[m.id])
  );

  return (
    <>
      <p className="m-0 text-[15px] leading-[1.45] text-[#27272a]">
        Estas metas se parecem com itens do Portage ou do VB-MAPP. Diga qual é o item. A que não for
        nenhum vai para o Manual.
      </p>
      {metas.map((meta) => {
        const numero = programa.metas.findIndex((m) => m.id === meta.id) + 1;
        const escolha = escolhas[meta.id];
        const escolher = (chave: string | null) =>
          setEscolhas((atuais) => ({ ...atuais, [meta.id]: chave }));
        const sugeridos = sugestoesDaMeta(meta, programa, contexto);
        const outro = contexto.itensOficiais.find(
          (item) =>
            chaveOficial(item) === escolha && !sugeridos.some((s) => chaveOficial(s) === escolha)
        );
        return (
          <section
            key={meta.id}
            aria-label={`Meta ${numero}`}
            className="flex flex-col gap-2.5 pt-4 border-t border-gray-200"
          >
            <span className="text-[12px] font-bold tracking-[0.08em] text-primary">
              META {numero}
            </span>
            <span className="text-[15px] font-semibold leading-[1.4] text-[#27272a] break-words">
              {meta.texto}
            </span>
            <div role="radiogroup" aria-label={`Item da meta ${numero}`} className="flex flex-col gap-2">
              {[...sugeridos, ...(outro ? [outro] : [])].map((item) => (
                <OpcaoRadio
                  key={chaveOficial(item)}
                  marcado={escolha === chaveOficial(item)}
                  onClick={() => escolher(chaveOficial(item))}
                  titulo={item.nome}
                  apoio={rotuloItem(item)}
                />
              ))}
              <OpcaoRadio
                marcado={escolha === null}
                onClick={() => escolher(null)}
                titulo="Nenhum destes, vai para o Manual"
              />
            </div>
            {repetido(escolha) && (
              <p role="alert" className="m-0 text-[14px] text-[#9a3412]">
                Outra meta deste relatório já usa esse item. Escolha outro ou o Manual.
              </p>
            )}
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`item-${meta.id}`} className="text-[13px] font-bold text-[#3f3f46]">
                Procurar outro item
              </label>
              <SeletorBottomSheet
                id={`item-${meta.id}`}
                titulo="Item do Portage ou do VB-MAPP"
                options={opcoes}
                value={outro ? { id: chaveOficial(outro), nome: outro.nome } : null}
                onChange={(opcao) => opcao && escolher(opcao.id)}
                clearable={false}
                className="w-full"
              />
            </div>
          </section>
        );
      })}
      <Salvar
        pode={completo}
        onClick={() =>
          onSalvar(
            trocarPrograma(programa.id, {
              metas: programa.metas.map((m) =>
                m.id in escolhas ? { ...m, oficial: escolhas[m.id] } : m
              ),
            })
          )
        }
      />
    </>
  );
}

const camposCompletos = (p: ProgramaImportacao) =>
  Boolean(p.procedimentoEnsinoId) && CAMPOS_TEXTO.every(({ campo }) => p[campo].trim());

function FormularioCampos({ programa, importacao, procedimentos, onSalvar }: ComPrograma) {
  const [valores, setValores] = useState({
    procedimentoEnsinoId: programa.procedimentoEnsinoId,
    estimuloDiscriminativo: programa.estimuloDiscriminativo,
    resposta: programa.resposta,
    estimuloReforcadorPositivo: programa.estimuloReforcadorPositivo,
  });
  const completo = camposCompletos({ ...programa, ...valores });

  // O completo mais perto, de preferência o anterior no relatório.
  const posicao = importacao.programas.findIndex((p) => p.id === programa.id);
  const modelo =
    importacao.programas.slice(0, posicao).reverse().find(camposCompletos) ??
    importacao.programas.slice(posicao + 1).find(camposCompletos);

  const copiar = () =>
    modelo &&
    setValores((v) => ({
      procedimentoEnsinoId: v.procedimentoEnsinoId ?? modelo.procedimentoEnsinoId,
      estimuloDiscriminativo: v.estimuloDiscriminativo.trim() || modelo.estimuloDiscriminativo,
      resposta: v.resposta.trim() || modelo.resposta,
      estimuloReforcadorPositivo:
        v.estimuloReforcadorPositivo.trim() || modelo.estimuloReforcadorPositivo,
    }));

  return (
    <>
      {!completo && (
        <p className="m-0 text-[15px] leading-[1.45] text-[#27272a]">
          O relatório não traz todos os dados deste programa. Preencha os que estão em laranja.
        </p>
      )}
      {!completo && modelo && (
        <button
          type="button"
          onClick={copiar}
          className="min-h-[44px] px-3 py-2 rounded-xl border border-primary bg-white text-[14px] font-bold text-primary"
        >
          Copiar o que falta de {nomeDestino(modelo)}
        </button>
      )}
      <div className="flex flex-col gap-2">
        <span
          id="procedimento-importado"
          className={clsx(
            'text-[13px] font-bold',
            valores.procedimentoEnsinoId ? 'text-[#3f3f46]' : 'text-[#9a3412]'
          )}
        >
          Procedimento de ensino
        </span>
        <div role="radiogroup" aria-labelledby="procedimento-importado" className="flex flex-col gap-2">
          {procedimentos.map((p) => (
            <OpcaoRadio
              key={p.id}
              marcado={valores.procedimentoEnsinoId === p.id}
              onClick={() => setValores((v) => ({ ...v, procedimentoEnsinoId: p.id }))}
              titulo={p.nome}
            />
          ))}
        </div>
      </div>
      {CAMPOS_TEXTO.map(({ campo, rotulo }) => {
        const falta = !valores[campo].trim();
        return (
          <label key={campo} className="flex flex-col gap-1.5">
            <span className={clsx('text-[13px] font-bold', falta ? 'text-[#9a3412]' : 'text-[#3f3f46]')}>
              {rotulo}
            </span>
            <textarea
              rows={2}
              value={valores[campo]}
              onChange={(e) => {
                const { value } = e.target;
                setValores((v) => ({ ...v, [campo]: value }));
              }}
              className={clsx(CAMPO, falta && 'border-[#ea580c]')}
            />
          </label>
        );
      })}
      <Salvar
        pode={completo}
        onClick={() => onSalvar(trocarPrograma(programa.id, valores))}
      />
    </>
  );
}

const STATUS: { valor: 'atingida' | 'aquisicao'; label: string }[] = [
  { valor: 'atingida', label: 'Atingida' },
  { valor: 'aquisicao', label: 'Em aquisição' },
];

function EscolhaStatus({
  rotulo,
  valor,
  onChange,
}: {
  rotulo: string;
  valor: StatusLido;
  onChange: (valor: 'atingida' | 'aquisicao') => void;
}) {
  return (
    <div role="radiogroup" aria-label={rotulo} className="grid grid-cols-2 gap-2">
      {STATUS.map((op) => (
        <button
          key={op.valor}
          type="button"
          role="radio"
          aria-checked={valor === op.valor}
          onClick={() => onChange(op.valor)}
          className={clsx(
            'h-11 rounded-[10px] text-[14px] font-bold border',
            valor === op.valor
              ? 'border-primary bg-primary text-white'
              : valor
              ? 'border-gray-300 bg-white text-[#3f3f46]'
              : 'border-[#ea580c] bg-white text-[#3f3f46]'
          )}
        >
          {op.label}
        </button>
      ))}
    </div>
  );
}

const RESPOSTAS: { valor: Resposta; label: string }[] = [
  { valor: '1', label: 'Sim' },
  { valor: '0.5', label: 'Às vezes' },
  { valor: '0', label: 'Não' },
];

// Meta que é item do Portage/VB-MAPP: a resposta da avaliação.
function EscolhaResposta({
  rotulo,
  valor,
  onChange,
}: {
  rotulo: string;
  valor?: Resposta;
  onChange: (valor: Resposta) => void;
}) {
  return (
    <div role="radiogroup" aria-label={rotulo} className="grid grid-cols-3 gap-2">
      {RESPOSTAS.map((op) => (
        <button
          key={op.valor}
          type="button"
          role="radio"
          aria-checked={valor === op.valor}
          onClick={() => onChange(op.valor)}
          className={clsx(
            'h-11 rounded-[10px] text-[14px] font-bold border',
            valor === op.valor
              ? 'border-primary bg-primary text-white'
              : valor
              ? 'border-gray-300 bg-white text-[#3f3f46]'
              : 'border-[#ea580c] bg-white text-[#3f3f46]'
          )}
        >
          {op.label}
        </button>
      ))}
    </div>
  );
}

function FormularioMetas({ programa, contexto, editando, onSalvar }: ComPrograma) {
  const oficiais = new Map(
    programa.metas.map((m) => [m.id, oficialDaMeta(m, programa, contexto)])
  );
  const incompleta = (m: MetaImportacao) => metaIncompleta(m, Boolean(oficiais.get(m.id)));
  const queEntram = new Set(metasQueEntram(programa, contexto).map((m) => m.id));
  const [metas, setMetas] = useState<MetaImportacao[]>(programa.metas);
  // Fixo ao abrir: a meta não some da tela quando é preenchida.
  const [visiveis] = useState(
    () =>
      new Set(
        programa.metas
          .filter((m) => queEntram.has(m.id) && (editando || incompleta(m)))
          .map((m) => m.id)
      )
  );
  const [itensVisiveis] = useState(
    () =>
      new Set(
        programa.metas.flatMap((m) =>
          m.itens.flatMap((item, i) => (editando || !item.status ? [`${m.id}-${i}`] : []))
        )
      )
  );
  const faltam = metas.some((m) => queEntram.has(m.id) && incompleta(m));
  // “Às vezes” ou “Não” é pergunta de cada meta: o atalho só preenche status.
  const semStatus = metas.some(
    (m) => visiveis.has(m.id) && (!m.status || m.itens.some((item) => !item.status))
  );

  const mudar = (id: string, mudanca: Partial<MetaImportacao>) =>
    setMetas((atuais) => atuais.map((m) => (m.id === id ? { ...m, ...mudanca } : m)));

  const marcarFaltantes = (status: 'atingida' | 'aquisicao') =>
    setMetas((atuais) =>
      atuais.map((m) => ({
        ...m,
        status: m.status ?? status,
        itens: m.itens.map((item) => ({ ...item, status: item.status ?? status })),
      }))
    );

  return (
    <>
      {!editando && (
        <p className="m-0 text-[15px] leading-[1.45] text-[#27272a]">
          Falta o status ou a resposta destas metas. Nas que são do Portage ou do VB-MAPP, escolha a
          resposta da avaliação.
        </p>
      )}
      {semStatus && (
        <div className="flex flex-col gap-2 p-3 rounded-xl bg-[#faf5fc]">
          <span className="text-[13px] font-bold text-[#3f3f46]">Marcar tudo o que falta como</span>
          <div className="grid grid-cols-2 gap-2">
            {STATUS.map((op) => (
              <button
                key={op.valor}
                type="button"
                onClick={() => marcarFaltantes(op.valor)}
                className="h-11 rounded-[10px] border border-primary bg-white text-[14px] font-bold text-primary"
              >
                {op.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {metas.map((meta, n) => {
        if (!visiveis.has(meta.id)) return null;
        const numero = n + 1;
        const pedirTexto = editando || !programa.metas.find((m) => m.id === meta.id)?.texto.trim();
        return (
          <section
            key={meta.id}
            aria-label={`Meta ${numero}`}
            className="flex flex-col gap-2.5 pt-4 border-t border-gray-200"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold tracking-[0.08em] text-primary">
                META {numero}
              </span>
              {editando && metas.length > 1 && (
                <button
                  type="button"
                  onClick={() => setMetas((atuais) => atuais.filter((m) => m.id !== meta.id))}
                  aria-label={`Tirar a meta ${numero}`}
                  className="h-11 px-2 text-[14px] font-bold text-[#b91c1c]"
                >
                  Tirar
                </button>
              )}
            </div>
            {pedirTexto ? (
              <textarea
                rows={3}
                aria-label={`Descrição da meta ${numero}`}
                value={meta.texto}
                onChange={(e) => mudar(meta.id, { texto: e.target.value })}
                className={clsx(CAMPO, !meta.texto.trim() && 'border-[#ea580c]')}
              />
            ) : (
              <span className="text-[15px] font-semibold leading-[1.4] text-[#27272a] break-words">
                {meta.texto}
              </span>
            )}
            {oficiais.get(meta.id) ? (
              <>
                <span className="text-[13px] text-gray-800">
                  {meta.status === 'aquisicao'
                    ? 'No relatório: em aquisição. Qual é a resposta na avaliação?'
                    : meta.status
                    ? 'Resposta na avaliação'
                    : 'Sem status no relatório. Qual é a resposta na avaliação?'}
                </span>
                <EscolhaResposta
                  rotulo={`Resposta da meta ${numero}`}
                  valor={respostaDaMeta(meta)}
                  onChange={(resposta) =>
                    mudar(
                      meta.id,
                      resposta === '1'
                        ? { status: 'atingida', resposta: undefined }
                        : { status: 'aquisicao', resposta }
                    )
                  }
                />
              </>
            ) : (
              <EscolhaStatus
                rotulo={`Status da meta ${numero}`}
                valor={meta.status}
                onChange={(status) => mudar(meta.id, { status })}
              />
            )}
            {meta.itens.map((item, i) => {
              if (!itensVisiveis.has(`${meta.id}-${i}`)) return null;
              return (
                // eslint-disable-next-line react/no-array-index-key
                <div key={i} className="flex flex-col gap-1.5 pl-3 border-l-2 border-gray-200">
                  <span className="text-[14px] leading-[1.4] text-[#27272a] break-words">
                    {item.texto}
                  </span>
                  <EscolhaStatus
                    rotulo={`Status do item ${item.texto}`}
                    valor={item.status}
                    onChange={(status) =>
                      mudar(meta.id, {
                        itens: meta.itens.map((it, j) => (j === i ? { ...it, status } : it)),
                      })
                    }
                  />
                </div>
              );
            })}
            {editando && (
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-bold text-[#3f3f46]">Observação (opcional)</span>
                <textarea
                  rows={2}
                  value={meta.observacao}
                  onChange={(e) => mudar(meta.id, { observacao: e.target.value })}
                  className={CAMPO}
                />
              </label>
            )}
          </section>
        );
      })}
      <Salvar pode={!faltam} onClick={() => onSalvar(trocarPrograma(programa.id, { metas }))} />
    </>
  );
}
