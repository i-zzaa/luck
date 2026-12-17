import { useState } from 'react';
import clsx from 'clsx';
import { STATUS_META_LABEL_CURTO, STATUS_META_PILL_CLASS } from '../../constants/protocolo';
import {
  Contexto,
  Importacao,
  jaCadastrado,
  metaEntra,
  MetaImportacao,
  nomeDestino,
  oficialDaMeta,
  Opcao,
  pendenciasDoPrograma,
  ProgramaImportacao,
  protocoloDe,
  respostaDaMeta,
  TipoPendencia,
} from '../../util/importarRelatorio/importacao';
import { chaveOficial, NOME_PROTOCOLO } from '../../util/importarRelatorio/itensOficiais';
import { Colunas } from '../pei/ProgramaPeiCard';

const FALTA: Record<TipoPendencia, string> = {
  data: 'a data',
  portage: 'o histórico do Portage',
  folhaData: 'a data da folha do VB-MAPP',
  folhaNivel: 'marcos do VB-MAPP',
  programa: 'o programa no app',
  itens: 'dizer se há metas oficiais',
  campos: 'procedimento, SD, Resposta ou SR+',
  metas: 'status ou resposta de metas',
};

function Status({ status }: { status: 'atingida' | 'aquisicao' | null }) {
  return (
    <span
      className={clsx(
        'shrink-0 rounded-full px-2 py-px text-[11px] font-bold',
        status ? STATUS_META_PILL_CLASS[status] : 'bg-[#ffedd5] text-[#9a3412]'
      )}
    >
      {status ? STATUS_META_LABEL_CURTO[status] : 'Sem status'}
    </span>
  );
}

const RESPOSTA = { '1': 'Sim', '0.5': 'Às vezes', '0': 'Não' };

// Para onde a meta vai: item do Portage/VB-MAPP ou Manual.
function Destino({
  meta,
  programa,
  contexto,
}: {
  meta: MetaImportacao;
  programa: ProgramaImportacao;
  contexto: Contexto;
}) {
  if (!programa.destino) return null;
  const oficial = oficialDaMeta(meta, programa, contexto);
  const item = contexto.itensOficiais.find((i) => chaveOficial(i) === oficial);
  const resposta = respostaDaMeta(meta);
  const entra = metaEntra(meta, programa, contexto);
  return (
    <span
      className={clsx(
        'text-[13px] leading-[1.4] break-words',
        oficial === undefined ? 'text-[#9a3412]' : 'text-gray-800'
      )}
    >
      {oficial === undefined
        ? 'Falta dizer se é um item oficial'
        : item
        ? `${NOME_PROTOCOLO[item.protocolo]}, ${item.programa}, ${item.grupo}: ${item.nome}`
        : 'Manual'}
      {!entra && (item ? ' (já respondido, não muda)' : ' (já está no PEI, não muda)')}
      {entra && item && resposta && ` Resposta: ${RESPOSTA[resposta]}.`}
    </span>
  );
}

const paginas = ([de, ate]: [number, number]) =>
  de === ate ? `página ${de}` : `páginas ${de} ${ate - de > 1 ? 'a' : 'e'} ${ate}`;

/** Um programa lido do PDF: o que entra, o que falta e como corrigir. */
export function ProgramaConferencia({
  programa,
  importacao,
  contexto,
  procedimentos,
  onEditar,
  onIncluir,
}: {
  programa: ProgramaImportacao;
  importacao: Importacao;
  contexto: Contexto;
  procedimentos: Opcao[];
  onEditar: (tipo: TipoPendencia) => void;
  onIncluir: (incluir: boolean) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const nome = nomeDestino(programa);
  const protocolo = protocoloDe(programa, contexto);
  const repetido = jaCadastrado(programa, contexto);
  const faltas = pendenciasDoPrograma(programa, importacao, contexto);
  const situacao = repetido
    ? { texto: 'Já está no app', classe: 'bg-[#f4f4f5] text-[#3f3f46]' }
    : !programa.incluir
    ? { texto: 'Não importar', classe: 'bg-[#f4f4f5] text-[#3f3f46]' }
    : faltas.length
    ? { texto: 'Falta completar', classe: 'bg-[#ffedd5] text-[#9a3412]' }
    : { texto: 'Pronto', classe: 'bg-[#dcfce7] text-[#166534]' };

  const editar = (tipo: TipoPendencia, rotulo: string) => (
    <button
      type="button"
      onClick={() => onEditar(tipo)}
      className="min-h-[44px] px-3 rounded-[10px] border border-primary bg-white text-[14px] font-bold text-primary"
    >
      {rotulo}
    </button>
  );

  return (
    <article aria-label={nome} className="bg-white border border-gray-200 rounded-[14px]">
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto(!aberto)}
        className="w-full min-h-[68px] flex items-center gap-3 px-3.5 py-3 text-left"
      >
        <span className="flex-1 min-w-0 flex flex-col items-start gap-1">
          <span className="text-[16px] font-bold text-[#27272a] break-words">{nome}</span>
          <span className="text-[13px] text-gray-800">
            {programa.metas.length} {programa.metas.length === 1 ? 'meta' : 'metas'},{' '}
            {paginas(programa.paginas)}
            {programa.destino && `, ${NOME_PROTOCOLO[protocolo]}`}
            {programa.destino?.tipo === 'novo' && ' (programa novo)'}
          </span>
          <span className={clsx('rounded-full px-2 py-0.5 text-[12px] font-bold', situacao.classe)}>
            {situacao.texto}
          </span>
        </span>
        <i
          aria-hidden
          className={clsx('pi pi-chevron-down text-primary transition-transform', aberto && 'rotate-180')}
        />
      </button>

      {aberto && (
        <div className="border-t border-gray-200 px-3.5 pt-3 pb-4 flex flex-col gap-3.5">
          {repetido && (
            <p className="m-0 text-[14px] leading-[1.45] text-[#27272a]">
              O paciente já tem estas metas. O que está no app não muda.
            </p>
          )}
          {!!faltas.length && (
            <p className="m-0 text-[14px] leading-[1.45] text-[#9a3412]">
              Falta {faltas.map((f) => FALTA[f.tipo]).join(' e ')}.
            </p>
          )}
          <Colunas
            fonte={{
              ...programa,
              procedimentoEnsino: procedimentos.find((p) => p.id === programa.procedimentoEnsinoId),
            }}
          />
          <div className="flex flex-wrap gap-2">
            {editar('programa', 'Trocar programa')}
            {!repetido && programa.incluir && (
              <>
                {protocolo !== 'manual' && editar('itens', 'Trocar itens oficiais')}
                {editar('campos', 'Editar dados')}
                {editar('metas', 'Editar metas')}
              </>
            )}
          </div>
          {programa.metas.map((meta, i) => (
            <div key={meta.id} className="flex flex-col gap-2 pt-3 border-t border-[#f4f4f5]">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold tracking-[0.08em] text-primary">
                  META {i + 1}
                </span>
                <Status status={meta.status} />
              </div>
              <Destino meta={meta} programa={programa} contexto={contexto} />
              <span className="text-[14px] font-semibold leading-[1.4] text-[#27272a] break-words">
                {meta.texto || 'Sem descrição'}
              </span>
              {!!meta.itens.length && (
                <ul className="m-0 p-0 list-none flex flex-col gap-1.5">
                  {meta.itens.map((item, j) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <li key={j} className="flex items-start justify-between gap-2 text-[13px] text-[#3f3f46]">
                      <span className="min-w-0 break-words">{item.texto}</span>
                      <Status status={item.status} />
                    </li>
                  ))}
                </ul>
              )}
              {meta.observacao && (
                <p className="m-0 text-[13px] leading-[1.4] text-[#3f3f46] break-words">
                  <strong>Observação: </strong>
                  {meta.observacao}
                </p>
              )}
            </div>
          ))}
          {!repetido && (
            <button
              type="button"
              onClick={() => onIncluir(!programa.incluir)}
              className={clsx(
                'h-11 rounded-xl text-[14px] font-bold',
                programa.incluir ? 'text-[#b91c1c]' : 'border border-primary text-primary'
              )}
            >
              {programa.incluir ? 'Não importar este programa' : 'Importar este programa'}
            </button>
          )}
        </div>
      )}
    </article>
  );
}
