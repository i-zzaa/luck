import { useState } from 'react';
import clsx from 'clsx';
import { SeletorMes } from '../../components/seletorMes';
import {
  AvaliacaoPortage,
  celulaFalta,
  Contexto,
  Importacao,
  mesCurto,
  mesValido,
} from '../../util/importarRelatorio/importacao';
import { AREAS_PORTAGE, FAIXAS_PORTAGE } from '../../util/importarRelatorio/lerRelatorio';
import { rotuloFaixa } from '../../util/metasPendentes';

type Campo = { numero: string; naoSeAplica: boolean };

const chaveCelula = (categoria: string, faixa: string) => `${categoria}|${faixa}`;
const numeroValido = (numero: string) => /^\d{1,3}$/.test(numero) && Number(numero) <= 100;

/**
 * Uma avaliação da tabela do Portage. Na fila, só o mês ou as porcentagens
 * que não deu para ler; na correção, a coluna inteira.
 */
export function FormularioPortage({
  avaliacao,
  importacao,
  contexto,
  editando,
  onSalvar,
}: {
  avaliacao: AvaliacaoPortage;
  importacao: Importacao;
  contexto: Contexto;
  editando: boolean;
  onSalvar: (mudar: (importacao: Importacao) => Importacao) => void;
}) {
  const lida = (categoria: string, faixa: string) =>
    avaliacao.valores.find((v) => v.categoria === categoria && v.faixa === faixa);

  const [mes, setMes] = useState(avaliacao.mes);
  const [pedirMes] = useState(editando || !mesValido(avaliacao, importacao, contexto));
  const [campos, setCampos] = useState<Record<string, Campo>>(() =>
    Object.fromEntries(
      AREAS_PORTAGE.flatMap((categoria) =>
        FAIXAS_PORTAGE.map((faixa) => {
          const celula = lida(categoria, faixa);
          return [
            chaveCelula(categoria, faixa),
            {
              numero: celula?.percentual?.toString() ?? '',
              naoSeAplica: Boolean(celula) && !celulaFalta(celula!) && celula!.percentual === null,
            },
          ];
        })
      )
    )
  );

  const visivel = (categoria: string, faixa: string) => {
    const celula = lida(categoria, faixa);
    return editando || Boolean(celula && celulaFalta(celula));
  };
  const mesOk = mesValido({ ...avaliacao, mes }, importacao, contexto);
  const jaGuardado = contexto.mesesPortage.includes(mes);
  const lista = AREAS_PORTAGE.flatMap((categoria) =>
    FAIXAS_PORTAGE.map((faixa) => ({
      categoria,
      faixa,
      celula: lida(categoria, faixa),
      ...campos[chaveCelula(categoria, faixa)],
    }))
  );
  // Só a faixa que o relatório deixou em branco pode continuar em branco.
  const completo =
    mesOk &&
    lista.every(
      ({ celula, numero, naoSeAplica }) =>
        naoSeAplica ||
        (numero ? numeroValido(numero) : !celula || (editando && !celulaFalta(celula)))
    ) &&
    lista.some(({ numero, naoSeAplica }) => !naoSeAplica && numero);

  const salvar = () => {
    const valores = lista
      .filter(({ numero, naoSeAplica }) => naoSeAplica || numero)
      .map(({ categoria, faixa, numero, naoSeAplica }) => ({
        categoria,
        faixa,
        percentual: naoSeAplica ? null : Number(numero),
      }));
    onSalvar((atual) => ({
      ...atual,
      portage: atual.portage?.map((a) => (a.id === avaliacao.id ? { ...a, mes, valores } : a)),
    }));
  };

  return (
    <>
      {!editando && (
        <p className="m-0 text-[15px] leading-[1.45] text-[#27272a]">
          {avaliacao.mes
            ? `Na avaliação de ${mesCurto(avaliacao.mes)}, o relatório não deixa claro o que está abaixo.`
            : 'O relatório não deixa claro o que está abaixo.'}
        </p>
      )}
      {editando && (
        <p className="m-0 text-[15px] leading-[1.45] text-[#27272a]">
          Porcentagem de 0 a 100. Deixe em branco a idade que não foi avaliada.
        </p>
      )}
      {pedirMes && (
        <div className="flex flex-col gap-1.5">
          <SeletorMes
            rotulo="Mês da avaliação"
            valor={mes}
            max={contexto.dataMaxima.slice(0, 7)}
            onChange={setMes}
          />
          {mes && !mesOk && (
            <p role="alert" className="m-0 text-[14px] text-[#9a3412]">
              Outra avaliação desta tabela já está em {mesCurto(mes)}. Escolha outro mês.
            </p>
          )}
          {mesOk && jaGuardado && (
            <p role="status" className="m-0 text-[14px] text-[#9a3412]">
              O paciente já tem a avaliação de {mesCurto(mes)} guardada. Ela não muda.
            </p>
          )}
        </div>
      )}
      {AREAS_PORTAGE.map((categoria) => {
        const faixas = FAIXAS_PORTAGE.filter((faixa) => visivel(categoria, faixa));
        if (!faixas.length) return null;
        return (
          <section key={categoria} aria-label={categoria} className="flex flex-col gap-3">
            <h3 className="m-0 text-[15px] font-bold text-[#27272a]">{categoria}</h3>
            {faixas.map((faixa) => {
              const chave = chaveCelula(categoria, faixa);
              const { numero, naoSeAplica } = campos[chave];
              const celula = lida(categoria, faixa);
              const falta =
                !naoSeAplica &&
                (numero ? !numeroValido(numero) : Boolean(celula && celulaFalta(celula)));
              const mudar = (campo: Campo) => setCampos((c) => ({ ...c, [chave]: campo }));
              return (
                <div key={faixa} className="flex flex-col gap-1.5">
                  <label
                    htmlFor={chave}
                    className={clsx(
                      'text-[13px] font-bold',
                      falta ? 'text-[#9a3412]' : 'text-[#3f3f46]'
                    )}
                  >
                    {rotuloFaixa(faixa)}
                  </label>
                  {celula && celulaFalta(celula) && (
                    <span className="text-[14px] text-gray-800">
                      {celula.ilegivel
                        ? `No PDF está escrito “${celula.ilegivel}”.`
                        : 'No PDF está em branco.'}
                    </span>
                  )}
                  <div className="flex items-center gap-2">
                    <input
                      id={chave}
                      type="text"
                      inputMode="numeric"
                      maxLength={3}
                      value={numero}
                      onChange={(e) =>
                        mudar({ numero: e.target.value.replace(/\D/g, ''), naoSeAplica: false })
                      }
                      className={clsx(
                        'w-20 h-11 px-3 rounded-xl border bg-white text-[16px] text-[#27272a] focus:outline-none focus:border-primary',
                        falta ? 'border-[#ea580c]' : 'border-gray-300'
                      )}
                    />
                    <span aria-hidden className="text-[15px] text-gray-800">
                      %
                    </span>
                    <button
                      type="button"
                      aria-pressed={naoSeAplica}
                      aria-label={`Não se aplica, ${categoria}, ${rotuloFaixa(faixa)}`}
                      onClick={() => mudar({ numero: '', naoSeAplica: !naoSeAplica })}
                      className={clsx(
                        'ml-auto h-11 px-3 rounded-[10px] border text-[14px] font-bold',
                        naoSeAplica
                          ? 'border-primary bg-primary text-white'
                          : 'border-gray-300 bg-white text-[#3f3f46]'
                      )}
                    >
                      Não se aplica
                    </button>
                  </div>
                </div>
              );
            })}
          </section>
        );
      })}
      <button
        type="button"
        disabled={!completo}
        onClick={salvar}
        className="h-12 shrink-0 rounded-xl bg-primary text-white text-[15px] font-bold disabled:opacity-60"
      >
        Salvar
      </button>
    </>
  );
}
