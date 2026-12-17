import clsx from 'clsx';
import {
  AvaliacaoPortage,
  celulaFalta,
  Contexto,
  faltaNaAvaliacao,
  Importacao,
  mesCurto,
  portageQueEntra,
} from '../../util/importarRelatorio/importacao';
import { AREAS_PORTAGE, FAIXAS_PORTAGE } from '../../util/importarRelatorio/lerRelatorio';
import { rotuloFaixa } from '../../util/metasPendentes';

const CELULA = 'border-r border-b border-gray-300 px-1.5 py-2 text-center font-normal';

const valorDe = (avaliacao: AvaliacaoPortage, area: string, faixa: string) => {
  const celula = avaliacao.valores.find((v) => v.categoria === area && v.faixa === faixa);
  if (!celula) return { texto: '', falta: false };
  if (celulaFalta(celula)) return { texto: celula.ilegivel || 'falta', falta: true };
  return {
    texto: celula.percentual === null ? 'Não se aplica' : `${celula.percentual}%`,
    falta: false,
  };
};

/** A tabela do Portage lida do PDF, como no relatório da clínica. */
export function PortageConferencia({
  importacao,
  contexto,
  onEditar,
  onIncluir,
}: {
  importacao: Importacao;
  contexto: Contexto;
  onEditar: (avaliacaoId: string) => void;
  onIncluir: (incluir: boolean) => void;
}) {
  const avaliacoes = importacao.portage ?? [];
  if (!avaliacoes.length) return null;
  const incluir = importacao.incluirPortage !== false;
  const entram = portageQueEntra(importacao, contexto);
  const guardadas = avaliacoes.filter((a) => contexto.mesesPortage.includes(a.mes));
  const faltam = entram.some((a) => faltaNaAvaliacao(a, importacao, contexto));
  const faixas = FAIXAS_PORTAGE.filter((faixa) =>
    avaliacoes.some((a) => a.valores.some((v) => v.faixa === faixa))
  );

  return (
    <section
      aria-label="Histórico do Portage"
      className="bg-white border border-gray-200 rounded-[14px] px-3.5 py-4 flex flex-col gap-2.5"
    >
      <h2 className="m-0 text-[16px] font-bold text-[#27272a]">Histórico do Portage</h2>
      <p className="m-0 text-[14px] leading-[1.45] text-gray-800">
        {!incluir
          ? 'Esta tabela não será importada.'
          : !entram.length
            ? 'Estas avaliações já estão guardadas e não mudam.'
            : 'Estas avaliações ficam guardadas. O Relatório de Evolução mostra as 3 últimas. Toque no mês para corrigir.'}
      </p>
      {incluir && !!entram.length && !!guardadas.length && (
        <p className="m-0 text-[14px] leading-[1.45] text-gray-800">
          Já guardadas, não mudam: {guardadas.map((a) => mesCurto(a.mes)).join(', ')}.
        </p>
      )}
      {faltam && (
        <p className="m-0 text-[14px] leading-[1.45] text-[#9a3412]">
          O que está em laranja não deu para ler no PDF.
        </p>
      )}
      {incluir && (
        <div className="overflow-x-auto">
          <table className="w-full border-separate border-spacing-0 border-t border-l border-gray-300 text-[13px] leading-[1.35] text-[#27272a]">
            {AREAS_PORTAGE.map((area) => (
              <tbody key={area}>
                <tr>
                  <th scope="col" className={clsx(CELULA, 'font-bold')}>
                    {area}
                  </th>
                  {avaliacoes.map((a) => (
                    <th key={a.id} scope="col" className={clsx(CELULA, 'p-0')}>
                      {entram.includes(a) ? (
                        <button
                          type="button"
                          onClick={() => onEditar(a.id)}
                          aria-label={`Corrigir a avaliação de ${mesCurto(a.mes)} em ${area}`}
                          className={clsx(
                            'w-full h-11 px-1 text-[13px] font-bold underline',
                            faltaNaAvaliacao(a, importacao, contexto)
                              ? 'text-[#9a3412]'
                              : 'text-primary'
                          )}
                        >
                          {mesCurto(a.mes)}
                        </button>
                      ) : (
                        mesCurto(a.mes)
                      )}
                    </th>
                  ))}
                </tr>
                {faixas.map((faixa) => (
                  <tr key={faixa}>
                    <th scope="row" className={CELULA}>
                      {rotuloFaixa(faixa)}
                    </th>
                    {avaliacoes.map((a) => {
                      const { texto, falta } = valorDe(a, area, faixa);
                      return (
                        <td
                          key={a.id}
                          className={clsx(CELULA, falta && 'bg-[#ffedd5] font-bold text-[#9a3412]')}
                        >
                          {texto}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      )}
      {(!incluir || !!entram.length) && (
        <button
          type="button"
          onClick={() => onIncluir(!incluir)}
          className={clsx(
            'h-11 rounded-xl text-[14px] font-bold',
            incluir ? 'text-[#b91c1c]' : 'border border-primary text-primary'
          )}
        >
          {incluir ? 'Não importar o histórico' : 'Importar o histórico'}
        </button>
      )}
    </section>
  );
}
