import { useState } from 'react';
import clsx from 'clsx';
import moment from 'moment';
import { BottomSheet } from '../bottomSheet';

// Escolha de mês em bottom sheet — no celular o <input type="month"> abria o
// popup nativo do navegador, fora do padrão do app. Valor em 'YYYY-MM', ou
// vazio enquanto ninguém escolheu.
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const porExtenso = (valor: string) => {
  const texto = moment(valor, 'YYYY-MM').format('MMMM [de] YYYY');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

export function SeletorMes({
  rotulo,
  valor,
  onChange,
  max,
}: {
  rotulo: string;
  valor: string;
  onChange: (valor: string) => void;
  // Último mês que dá para escolher ('YYYY-MM'); os seguintes ficam desabilitados.
  max?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const anoInicial = () => Number((valor || max || moment().format('YYYY-MM')).slice(0, 4));
  const [ano, setAno] = useState(anoInicial);
  const anoMax = max ? Number(max.slice(0, 4)) : Infinity;

  const abrir = () => {
    setAno(anoInicial());
    setAberto(true);
  };

  const escolher = (mes: string) => {
    onChange(mes);
    setAberto(false);
  };

  const mesAtual = moment().format('YYYY-MM');

  return (
    <>
      <div className="flex flex-col gap-1">
        <span className="text-[13px] font-bold text-gray-800">{rotulo}</span>
        <button
          type="button"
          onClick={abrir}
          aria-haspopup="dialog"
          className="h-11 flex items-center justify-between gap-2 rounded-[10px] border border-gray-300 bg-white px-3 text-left text-[15px] text-black"
        >
          <span>{valor ? porExtenso(valor) : 'Escolher o mês'}</span>
          <i aria-hidden className="pi pi-calendar text-primary" />
        </button>
      </div>

      <BottomSheet
        open={aberto}
        onClose={() => setAberto(false)}
        titulo={rotulo}
        acoes={
          (!max || mesAtual <= max) && valor !== mesAtual ? (
            <button
              type="button"
              onClick={() => escolher(mesAtual)}
              className="h-9 px-2 text-[14px] font-bold text-primary"
            >
              Este mês
            </button>
          ) : undefined
        }
      >
        <div className="flex flex-col gap-3 pb-2">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setAno((a) => a - 1)}
              aria-label="Ano anterior"
              className="w-11 h-11 flex items-center justify-center rounded-full text-gray-800"
            >
              <i aria-hidden className="pi pi-chevron-left" />
            </button>
            <span className="text-[17px] font-bold text-[#27272a]" aria-live="polite">
              {ano}
            </span>
            <button
              type="button"
              onClick={() => setAno((a) => a + 1)}
              disabled={ano >= anoMax}
              aria-label="Próximo ano"
              className="w-11 h-11 flex items-center justify-center rounded-full text-gray-800 disabled:text-gray-300"
            >
              <i aria-hidden className="pi pi-chevron-right" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {MESES.map((nome, i) => {
              const mes = `${ano}-${String(i + 1).padStart(2, '0')}`;
              const selecionado = mes === valor;
              const desabilitado = Boolean(max && mes > max);
              return (
                <button
                  key={mes}
                  type="button"
                  disabled={desabilitado}
                  aria-pressed={selecionado}
                  aria-label={porExtenso(mes)}
                  onClick={() => escolher(mes)}
                  className={clsx(
                    'h-12 rounded-[12px] text-[15px] font-semibold capitalize',
                    selecionado
                      ? 'bg-primary text-white font-bold'
                      : 'bg-[#f4f4f5] text-[#27272a] disabled:bg-transparent disabled:text-gray-300',
                    !selecionado && mes === mesAtual && 'ring-1 ring-inset ring-primary'
                  )}
                >
                  {nome}
                </button>
              );
            })}
          </div>
        </div>
      </BottomSheet>
    </>
  );
}
