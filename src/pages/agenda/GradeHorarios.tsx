import { ReactNode } from 'react';
import clsx from 'clsx';
import { isSlotLivre } from '../../util/evento';
import { horarioDe, intervaloDaGrade, posicionar } from '../../util/gradeHorarios';
import { aparenciaDaSessao } from './SessaoCard';

const ALTURA_HORA = 68;

export interface ColunaGrade {
  chave: string;
  titulo: ReactNode;
  itens: any[];
}

// Em série recorrente o id é o da série: a data e a hora completam a chave.
export const chaveDaSessao = (item: any) =>
  `${item?.id}-${item?.date}-${horarioDe(item).inicio}`;

// Grade de horários do desktop: uma coluna por dia (semana) ou por
// terapeuta (dia, na agenda de todos).
export function GradeHorarios({
  colunas,
  larguraMinima,
  selecionada,
  onSelecionar,
}: {
  colunas: ColunaGrade[];
  larguraMinima: number;
  selecionada: string | null;
  onSelecionar: (item: any) => void;
}) {
  const { de, ate } = intervaloDaGrade(colunas.flatMap((c) => c.itens));
  const horas = Array.from({ length: ate - de }, (_, i) => de + i);
  const grid = { gridTemplateColumns: `56px repeat(${colunas.length}, minmax(${larguraMinima}px, 1fr))` };

  return (
    <div className="barra-visivel min-w-0 overflow-x-auto bg-white border border-gray-200 rounded-[14px]">
      <div className="min-w-fit pr-2 pb-2">
        <div className="grid border-b border-gray-200" style={grid}>
          <span />
          {colunas.map((coluna) => (
            <div key={coluna.chave} className="min-w-0 min-h-[52px] flex items-center justify-center px-1">
              {coluna.titulo}
            </div>
          ))}
        </div>
        <div className="grid pt-3" style={grid}>
          <div aria-hidden className="-mt-2">
            {horas.map((hora) => (
              <span
                key={hora}
                className="block pr-2 text-right text-[12px] text-gray-800"
                style={{ height: ALTURA_HORA }}
              >
                {String(hora).padStart(2, '0')}:00
              </span>
            ))}
          </div>
          {colunas.map((coluna) => (
            <div
              key={coluna.chave}
              className="relative border-l border-gray-200"
              style={{
                height: horas.length * ALTURA_HORA,
                backgroundImage: 'linear-gradient(#ececef 1px, transparent 1px)',
                backgroundSize: `100% ${ALTURA_HORA}px`,
              }}
            >
              {posicionar(coluna.itens).map(({ item, inicio, fim, faixa, faixas }, i) => {
                const posicao = {
                  top: ((inicio - de * 60) / 60) * ALTURA_HORA + 2,
                  height: Math.max(((fim - inicio) / 60) * ALTURA_HORA - 3, 24),
                  left: `calc(${(faixa / faixas) * 100}% + 3px)`,
                  width: `calc(${100 / faixas}% - 6px)`,
                };
                const { inicio: horaInicio, fim: horaFim } = horarioDe(item);

                if (isSlotLivre(item)) {
                  return (
                    <div
                      key={`livre-${i}`}
                      style={posicao}
                      className="absolute overflow-hidden px-2 py-1.5 rounded-[10px] border border-dashed border-gray-300 bg-white text-[12px] text-gray-800"
                    >
                      {item?.title || 'Horário livre'}
                    </div>
                  );
                }

                const { corBarra, status } = aparenciaDaSessao(item);
                const chave = chaveDaSessao(item);
                const ativa = chave === selecionada;
                return (
                  <button
                    key={chave}
                    type="button"
                    onClick={() => onSelecionar(item)}
                    aria-pressed={ativa}
                    aria-label={[item?.title, `${horaInicio} às ${horaFim}`, status?.label]
                      .filter(Boolean)
                      .join(', ')}
                    title={item?.title}
                    style={posicao}
                    className={clsx(
                      'absolute flex overflow-hidden rounded-[10px] border text-left',
                      ativa
                        ? 'z-[1] border-primary bg-[#f3e8f7] ring-1 ring-[#662977]'
                        : 'border-gray-200 bg-[#fcfcfd] hover:bg-[#faf5fc]'
                    )}
                  >
                    <span aria-hidden className="w-1 shrink-0" style={{ background: corBarra }} />
                    <span className="min-w-0 flex-1 flex flex-col gap-0.5 px-1.5 py-1">
                      <span className="shrink-0 truncate text-[13px] leading-[18px] font-bold text-[#27272a]">
                        {item?.title}
                      </span>
                      <span className="min-w-0 flex items-center gap-1.5 text-[11px] leading-4 text-gray-800">
                      <span className="shrink-0">{horaInicio}</span>
                      {status && (
                        <span
                          className={clsx(
                            'min-w-0 truncate rounded-full px-1.5 text-[11px] font-bold',
                            status.className
                          )}
                        >
                          {status.label}
                        </span>
                      )}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
