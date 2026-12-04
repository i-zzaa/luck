import { useState } from 'react';
import clsx from 'clsx';
import moment from 'moment';

// Calendário de intervalo, desenhado dentro do bottom sheet — no celular o
// <input type="date"> vazio virava uma pílula cinza sem texto e abria o
// popup nativo, fora do padrão do app. Valores em 'YYYY-MM-DD'.
//
// Toque 1 marca o início; toque 2 marca o fim (se for antes do início, vira
// o novo início). Com o intervalo completo, um novo toque recomeça.
const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const FORMATO = 'YYYY-MM-DD';
const FAIXA = '#f3e8f7';

const porExtenso = (valor: string) =>
  valor ? moment(valor, FORMATO).format('DD/MM/YYYY') : 'Escolher';

export function CalendarioPeriodo({
  inicio,
  fim,
  onChange,
}: {
  inicio: string;
  fim: string;
  onChange: (inicio: string, fim: string) => void;
}) {
  // Sem data escolhida, abre no mês atual. moment(undefined, FORMATO) é
  // data inválida (cabeçalho "Data Inválida" e mês sem dias).
  const [mes, setMes] = useState(() =>
    (inicio ? moment(inicio, FORMATO) : moment()).startOf('month')
  );

  const escolher = (dia: string) => {
    if (!inicio || fim) return onChange(dia, '');
    if (dia < inicio) return onChange(dia, '');
    onChange(inicio, dia);
  };

  const primeiro = mes.clone().startOf('month');
  const vazios = primeiro.day();
  const total = mes.daysInMonth();
  const hoje = moment().format(FORMATO);
  const titulo = mes.format('MMMM [de] YYYY');

  const campo = (rotulo: string, valor: string, ativo: boolean) => (
    <div
      className={clsx(
        'flex flex-col gap-0.5 rounded-[10px] border px-3 py-2',
        ativo ? 'border-primary ring-1 ring-inset ring-primary' : 'border-gray-300'
      )}
    >
      <span className="text-[12px] font-bold text-gray-800">{rotulo}</span>
      <span className={clsx('text-[15px]', valor ? 'text-black' : 'text-gray-400')}>
        {porExtenso(valor)}
      </span>
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        {campo('Data inicial', inicio, !inicio || Boolean(fim))}
        {campo('Data final', fim, Boolean(inicio) && !fim)}
      </div>

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setMes((m) => m.clone().subtract(1, 'month'))}
          aria-label="Mês anterior"
          className="w-11 h-11 flex items-center justify-center rounded-full text-gray-800"
        >
          <i aria-hidden className="pi pi-chevron-left" />
        </button>
        <span className="text-[16px] font-bold text-[#27272a] capitalize" aria-live="polite">
          {titulo}
        </span>
        <button
          type="button"
          onClick={() => setMes((m) => m.clone().add(1, 'month'))}
          aria-label="Próximo mês"
          className="w-11 h-11 flex items-center justify-center rounded-full text-gray-800"
        >
          <i aria-hidden className="pi pi-chevron-right" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-y-1 text-center">
        {SEMANA.map((d, i) => (
          <span key={i} className="text-[11px] font-bold text-gray-400 pb-1">
            {d}
          </span>
        ))}
        {Array.from({ length: vazios }, (_, i) => (
          <span key={`v${i}`} />
        ))}
        {Array.from({ length: total }, (_, i) => {
          const dia = primeiro.clone().add(i, 'days').format(FORMATO);
          const ponta = dia === inicio || dia === fim;
          const dentro = Boolean(inicio && fim && dia > inicio && dia < fim);
          // faixa clara ligando início e fim (nas pontas, só a metade de dentro)
          const meia = inicio && fim && inicio !== fim;
          const fundo = dentro
            ? FAIXA
            : meia && dia === inicio
            ? `linear-gradient(to right, transparent 50%, ${FAIXA} 50%)`
            : meia && dia === fim
            ? `linear-gradient(to right, ${FAIXA} 50%, transparent 50%)`
            : undefined;
          return (
            <span key={dia} className="flex justify-center" style={{ background: fundo }}>
              <button
                type="button"
                onClick={() => escolher(dia)}
                aria-pressed={ponta}
                aria-label={moment(dia, FORMATO).format('D [de] MMMM')}
                className={clsx(
                  'w-10 h-10 rounded-full text-[15px]',
                  ponta
                    ? 'bg-primary text-white font-bold'
                    : clsx('text-[#27272a]', dia === hoje && 'ring-1 ring-inset ring-primary font-bold')
                )}
              >
                {i + 1}
              </button>
            </span>
          );
        })}
      </div>
    </div>
  );
}
