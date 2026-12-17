import { useState } from 'react';
import clsx from 'clsx';
import moment from 'moment';

// Calendário de um dia só, para usar dentro do bottom sheet (o de intervalo
// é o calendarioPeriodo). Valores em 'YYYY-MM-DD'; fora de min/max o dia
// aparece, mas não dá para escolher.
const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const FORMATO = 'YYYY-MM-DD';

export function CalendarioData({
  valor,
  min,
  max,
  abrirEm,
  onChange,
}: {
  valor: string;
  min?: string;
  max?: string;
  // Mês que aparece primeiro quando ainda não há valor.
  abrirEm?: string;
  onChange: (valor: string) => void;
}) {
  const [mes, setMes] = useState(() =>
    (valor || abrirEm ? moment(valor || abrirEm, FORMATO) : moment()).startOf('month')
  );

  const hoje = moment().format(FORMATO);
  const semAnterior = Boolean(min && mes.format(FORMATO) <= min);
  const semProximo = Boolean(max && mes.clone().endOf('month').format(FORMATO) >= max);

  const navegar = (rotulo: string, icone: string, passo: number, desabilitado: boolean) => (
    <button
      type="button"
      onClick={() => setMes((m) => m.clone().add(passo, 'month'))}
      disabled={desabilitado}
      aria-label={rotulo}
      className="w-11 h-11 flex items-center justify-center rounded-full text-gray-800 disabled:opacity-30"
    >
      <i aria-hidden className={clsx('pi', icone)} />
    </button>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        {navegar('Mês anterior', 'pi-chevron-left', -1, semAnterior)}
        <span className="text-[16px] font-bold text-[#27272a] capitalize" aria-live="polite">
          {mes.format('MMMM [de] YYYY')}
        </span>
        {navegar('Próximo mês', 'pi-chevron-right', 1, semProximo)}
      </div>

      <div className="grid grid-cols-7 gap-y-1 text-center">
        {SEMANA.map((d, i) => (
          <span key={i} className="text-[11px] font-bold text-gray-400 pb-1">
            {d}
          </span>
        ))}
        {Array.from({ length: mes.day() }, (_, i) => (
          <span key={`v${i}`} />
        ))}
        {Array.from({ length: mes.daysInMonth() }, (_, i) => {
          const dia = mes.clone().add(i, 'days').format(FORMATO);
          const marcado = dia === valor;
          const fora = Boolean((min && dia < min) || (max && dia > max));
          return (
            <span key={dia} className="flex justify-center">
              <button
                type="button"
                onClick={() => onChange(dia)}
                disabled={fora}
                aria-pressed={marcado}
                aria-label={moment(dia, FORMATO).format('D [de] MMMM')}
                className={clsx(
                  'w-10 h-10 rounded-full text-[15px] disabled:opacity-30',
                  marcado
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
