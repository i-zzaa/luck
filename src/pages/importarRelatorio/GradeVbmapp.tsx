import clsx from 'clsx';
import type { Resposta } from '../../util/importarRelatorio/importacao';
import { MARCOS } from '../../util/importarRelatorio/lerQuadrados';
import type { ColunaVbmapp, NivelVbmapp } from '../../util/importarRelatorio/vbmapp';

export const ROTULO_RESPOSTA: Record<Resposta, string> = {
  '1': 'Sim',
  '0.5': 'Às vezes',
  '0': 'Não',
};

// As cores da folha do protocolo, como no gráfico do relatório.
const COR: Record<number, string> = { 1: '#e36b05', 2: '#03ae4e', 3: '#0071bd' };

// Na folha o marco 1 fica embaixo.
const DE_CIMA_PARA_BAIXO = Array.from({ length: MARCOS }, (_, i) => MARCOS - 1 - i);

// Cada marco são duas linhas: as duas pintadas, só a de baixo ou nenhuma.
const pintura = (resposta: Resposta | null, cor: string) =>
  resposta === null
    ? { background: '#ffedd5' }
    : {
        background:
          resposta === '1'
            ? cor
            : resposta === '0.5'
            ? `linear-gradient(to bottom, #fff 50%, ${cor} 50%)`
            : '#fff',
      };

/**
 * Um nível da folha do VB-MAPP. Com `onTrocar`, cada marco é um botão com a
 * resposta escrita; sem, é só o desenho, para comparar com o PDF.
 */
export function GradeVbmapp({
  nivel,
  colunas,
  onTrocar,
}: {
  nivel: NivelVbmapp;
  colunas: ColunaVbmapp[];
  onTrocar?: (id: number) => void;
}) {
  const cor = COR[nivel.nivel];
  return (
    <div className="overflow-x-auto">
      <table
        aria-label={`Nível ${nivel.nivel}`}
        className={clsx(
          'border-separate border-spacing-0 border-t border-l border-gray-400 text-[#27272a]',
          onTrocar ? 'w-max' : 'w-full table-fixed'
        )}
      >
        <thead>
          <tr>
            {onTrocar && (
              <th
                scope="col"
                className="sticky left-0 z-[1] w-9 border-r border-b border-gray-400 bg-[#f4f4f5] p-0"
              >
                <span className="sr-only">Marco</span>
              </th>
            )}
            {colunas.map(({ programa }) => (
              <th
                key={programa}
                scope="col"
                className="border-r border-b border-gray-400 bg-[#f4f4f5] px-0 py-1.5 text-[12px] font-bold"
              >
                {onTrocar ? (
                  programa
                ) : (
                  // Na vertical: 13 colunas cabem na largura do celular.
                  <span className="inline-block h-[76px] [writing-mode:vertical-rl] rotate-180 text-left">
                    {programa}
                  </span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {DE_CIMA_PARA_BAIXO.map((marco) => (
            <tr key={marco}>
              {onTrocar && (
                <th
                  scope="row"
                  className="sticky left-0 z-[1] border-r border-b border-gray-400 bg-[#f4f4f5] text-[13px] font-bold"
                >
                  {marco + 1}
                </th>
              )}
              {colunas.map(({ programa, itens }) => {
                const item = itens[marco];
                const resposta = nivel.respostas[item.id] ?? null;
                const rotulo = resposta ? ROTULO_RESPOSTA[resposta] : 'falta';
                return (
                  <td
                    key={item.id}
                    className="h-5 border-r border-b border-gray-400 p-0"
                    style={pintura(resposta, cor)}
                  >
                    {onTrocar ? (
                      <button
                        type="button"
                        aria-label={`${programa}, marco ${marco + 1}: ${rotulo}`}
                        title={item.nome}
                        onClick={() => onTrocar(item.id)}
                        className={clsx(
                          'flex h-11 w-[84px] items-center justify-center',
                          resposta === null && 'border-2 border-[#ea580c]'
                        )}
                      >
                        <span
                          className={clsx(
                            'rounded bg-white px-1.5 text-[13px] font-bold leading-[22px]',
                            resposta === null && 'text-[#9a3412]'
                          )}
                        >
                          {resposta ? rotulo : 'Falta'}
                        </span>
                      </button>
                    ) : (
                      <span className="sr-only">{rotulo}</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
