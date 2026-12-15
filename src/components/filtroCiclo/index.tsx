import { useState } from 'react';
import clsx from 'clsx';
import moment from 'moment';
import { BottomSheet } from '../bottomSheet';
import { CalendarioData } from '../calendarioData';
import type { CicloAvaliacao, CiclosAvaliacao } from './useCiclosAvaliacao';

export { useCiclosAvaliacao } from './useCiclosAvaliacao';
export type { CicloAvaliacao, CiclosAvaliacao } from './useCiclosAvaliacao';

// Mesmo prazo do servidor (MESES_ATE_REAVALIACAO), só para a prévia.
const MESES_ATE_REAVALIACAO = 6;

// "2026-06-12" → "12/06/2026"
export const dataCiclo = (iso?: string | null) => {
  if (!iso) return '';
  const [ano, mes, dia] = iso.slice(0, 10).split('-');
  return `${dia}/${mes}/${ano}`;
};

const periodo = (ciclo: CicloAvaliacao) =>
  ciclo.fim
    ? `${dataCiclo(ciclo.inicio)} a ${dataCiclo(ciclo.fim)}`
    : `Desde ${dataCiclo(ciclo.inicio)}`;

// Linha de apoio do ciclo escolhido: prazo da reavaliação no aberto,
// período no concluído.
const linhaApoio = (ciclo: CicloAvaliacao): { texto: string; alerta: boolean } => {
  if (!ciclo.aberto) return { texto: periodo(ciclo), alerta: false };

  const dias = ciclo.diasParaReavaliacao;
  const data = dataCiclo(ciclo.reavaliacaoEm);
  if (dias === null || !data) return { texto: periodo(ciclo), alerta: false };
  if (dias < 0) return { texto: `Reavaliação vencida desde ${data}`, alerta: true };
  if (dias === 0) return { texto: 'Reavaliação prevista para hoje', alerta: true };
  if (dias <= 30) {
    return {
      texto: `Reavaliação em ${dias} ${dias === 1 ? 'dia' : 'dias'} (${data})`,
      alerta: true,
    };
  }
  return { texto: `Reavaliação prevista para ${data}`, alerta: false };
};

function Selo({ aberto }: { aberto: boolean }) {
  return (
    <span
      className={clsx(
        'shrink-0 px-2 py-0.5 rounded-full text-[12px] font-bold',
        aberto ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#f4f4f5] text-[#3f3f46]'
      )}
    >
      {aberto ? 'Aberto' : 'Somente leitura'}
    </span>
  );
}

/**
 * Filtro de ciclo de avaliação do paciente, junto do paciente no topo do
 * Protocolo e do PEI. Abre no ciclo aberto; os concluídos são só leitura.
 * "Abrir novo ciclo" pede confirmação, avisando que o atual deixa de ser
 * editável. "Ajustar data da avaliação" corrige a data do ciclo aberto (PEI
 * feito antes de ser cadastrado); usa a mesma permissão (`podeNovo`).
 */
export function FiltroCiclo({
  ciclos: estado,
  podeNovo,
  onEscolher,
  onAbrirNovo,
  className,
}: {
  ciclos: CiclosAvaliacao;
  podeNovo: boolean;
  // A tela pode interceptar (respostas não salvas) antes de trocar.
  onEscolher?: (id: number) => void;
  // Idem, antes de abrir o novo. Devolve se abriu.
  onAbrirNovo?: () => Promise<boolean>;
  className?: string;
}) {
  const { ciclos, ciclo, aberto, abrindo, ajustando } = estado;
  const [lista, setLista] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [ajustar, setAjustar] = useState(false);
  const [novaData, setNovaData] = useState('');

  if (!ciclo) return null;

  const apoio = linhaApoio(ciclo);
  const proximo = (aberto?.numero ?? ciclo.numero) + 1;

  const escolher = (id: number) => {
    setLista(false);
    if (id === ciclo.id) return;
    (onEscolher ?? estado.escolher)(id);
  };

  const abrirNovo = async () => {
    const abriu = await (onAbrirNovo ?? estado.abrirNovo)();
    if (abriu) setConfirmar(false);
  };

  const hoje = moment().format('YYYY-MM-DD');
  // O ciclo aberto não começa antes do fim do anterior.
  const fimAnterior = ciclos.find((c) => !c.aberto)?.fim ?? undefined;
  const novaReavaliacao = novaData
    ? moment(novaData, 'YYYY-MM-DD').add(MESES_ATE_REAVALIACAO, 'months').format('YYYY-MM-DD')
    : '';
  const novaVencida = Boolean(novaReavaliacao && novaReavaliacao < hoje);

  const abrirAjuste = () => {
    setNovaData(aberto?.inicio ?? hoje);
    setLista(false);
    setAjustar(true);
  };

  const salvarAjuste = async () => {
    if (await estado.ajustarInicio(novaData)) setAjustar(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setLista(true)}
        aria-haspopup="dialog"
        className={clsx(
          'min-h-[60px] flex items-center gap-3 px-3 py-2.5 rounded-xl border border-gray-200 bg-white text-left',
          className
        )}
      >
        <span className="w-9 h-9 shrink-0 rounded-[10px] bg-[#f3e8f7] text-primary flex items-center justify-center">
          <i className="pi pi-calendar text-[15px]" aria-hidden />
        </span>
        <span className="flex-1 min-w-0 flex flex-col gap-0.5">
          <span className="text-[12px] text-gray-800">Ciclo de avaliação</span>
          <span className="flex items-center gap-2">
            <span className="text-[15px] font-bold text-[#27272a]">Ciclo {ciclo.numero}</span>
            <Selo aberto={ciclo.aberto} />
          </span>
          <span
            className={clsx(
              'text-[13px]',
              apoio.alerta ? 'text-[#9a3412] font-semibold' : 'text-gray-800'
            )}
          >
            {apoio.texto}
          </span>
        </span>
        <i className="pi pi-chevron-down text-primary text-[13px]" aria-hidden />
      </button>

      <BottomSheet
        open={lista}
        onClose={() => setLista(false)}
        titulo="Ciclos de avaliação"
        descricao="Vale para Portage, VB-MAPP, Manual e PEI."
      >
        <div role="radiogroup" aria-label="Ciclo de avaliação" className="flex flex-col gap-2">
          {ciclos.map((c) => {
            const marcado = c.id === ciclo.id;
            return (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={marcado}
                onClick={() => escolher(c.id)}
                className={clsx(
                  'min-h-[64px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-left',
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
                  <span className="flex items-center gap-2">
                    <span className="text-[15px] font-bold text-[#27272a]">Ciclo {c.numero}</span>
                    <Selo aberto={c.aberto} />
                  </span>
                  <span className="text-[13px] text-gray-800">
                    {periodo(c)} · {c.aberto ? 'editável' : 'só consulta'}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {podeNovo && aberto && (
          <>
            <button
              type="button"
              onClick={abrirAjuste}
              className="h-12 mt-1 flex items-center justify-center gap-2 rounded-xl border border-primary bg-white text-[15px] font-bold text-primary"
            >
              <i className="pi pi-calendar text-[13px]" aria-hidden />
              Ajustar data da avaliação
            </button>
            <button
              type="button"
              onClick={() => {
                setLista(false);
                setConfirmar(true);
              }}
              className="h-12 mt-1 flex items-center justify-center gap-2 rounded-xl border border-primary bg-white text-[15px] font-bold text-primary"
            >
              <i className="pi pi-plus text-[13px]" aria-hidden />
              Abrir novo ciclo
            </button>
            <p className="m-0 text-center text-[13px] leading-[1.4] text-gray-800">
              Ao abrir um novo ciclo, o ciclo {aberto.numero} deixa de ser editável.
            </p>
          </>
        )}
      </BottomSheet>

      <BottomSheet
        open={ajustar}
        onClose={() => !ajustando && setAjustar(false)}
        titulo="Data da avaliação"
        descricao={`Ciclo ${aberto?.numero ?? ''}: escolha o dia em que a última avaliação foi feita.`}
      >
        <CalendarioData valor={novaData} min={fimAnterior} max={hoje} onChange={setNovaData} />
        <p
          role="status"
          className="m-0 p-3 rounded-xl bg-[#faf5fc] text-[15px] leading-[1.5] text-[#27272a]"
        >
          Avaliação em <strong>{dataCiclo(novaData)}</strong>.{' '}
          {novaVencida ? 'Reavaliação vencida desde' : 'Reavaliação prevista para'}{' '}
          <strong className={clsx(novaVencida && 'text-[#9a3412]')}>
            {dataCiclo(novaReavaliacao)}
          </strong>
          .
        </p>
        <button
          type="button"
          onClick={salvarAjuste}
          disabled={ajustando || !novaData || novaData === aberto?.inicio}
          className="h-12 mt-1 rounded-xl bg-primary text-white text-[15px] font-bold disabled:opacity-60"
        >
          {ajustando ? 'Salvando…' : 'Salvar data'}
        </button>
        <button
          type="button"
          onClick={() => setAjustar(false)}
          disabled={ajustando}
          className="h-12 rounded-xl text-[15px] font-bold text-primary disabled:opacity-60"
        >
          Cancelar
        </button>
      </BottomSheet>

      <BottomSheet
        open={confirmar}
        onClose={() => !abrindo && setConfirmar(false)}
        titulo={`Abrir o ciclo ${proximo}?`}
      >
        <p className="m-0 text-[15px] leading-[1.5] text-[#27272a]">
          O ciclo {aberto?.numero} será concluído hoje e{' '}
          <strong>não poderá mais ser editado</strong> no Portage, no VB-MAPP, no Manual e no
          PEI. Ele continua disponível para consulta.
        </p>
        <p className="m-0 text-[15px] leading-[1.5] text-[#27272a]">
          O ciclo {proximo} começa com as respostas do ciclo {aberto?.numero}, para você revisar.
        </p>
        <button
          type="button"
          onClick={abrirNovo}
          disabled={abrindo}
          className="h-12 mt-1 rounded-xl bg-primary text-white text-[15px] font-bold disabled:opacity-60"
        >
          {abrindo ? 'Abrindo…' : `Abrir ciclo ${proximo}`}
        </button>
        <button
          type="button"
          onClick={() => setConfirmar(false)}
          disabled={abrindo}
          className="h-12 rounded-xl text-[15px] font-bold text-primary disabled:opacity-60"
        >
          Cancelar
        </button>
      </BottomSheet>
    </>
  );
}

// Aviso no topo do conteúdo quando o ciclo escolhido já foi concluído.
export function AvisoCicloConcluido({ ciclos }: { ciclos: CiclosAvaliacao }) {
  const { ciclo, aberto, irParaAberto } = ciclos;
  if (!ciclo || ciclo.editavel) return null;

  return (
    <div
      role="status"
      className="flex items-start gap-2.5 p-3 rounded-xl border border-gray-300 bg-[#f4f4f5]"
    >
      <i className="pi pi-lock mt-0.5 text-[15px] text-[#3f3f46]" aria-hidden />
      <div className="flex-1 flex flex-col gap-1.5">
        <span className="text-[14px] leading-[1.4] text-[#27272a]">
          Ciclo {ciclo.numero} concluído em {dataCiclo(ciclo.fim)}. Só para consulta: não dá para
          editar.
        </span>
        {aberto && (
          <button
            type="button"
            onClick={irParaAberto}
            className="self-start min-h-[32px] text-[14px] font-bold text-primary"
          >
            Ir para o ciclo {aberto.numero} (aberto)
          </button>
        )}
      </div>
    </div>
  );
}
