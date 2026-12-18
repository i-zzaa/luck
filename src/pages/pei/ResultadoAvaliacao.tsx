import clsx from 'clsx';
import {
  STATUS_META,
  STATUS_META_LABEL_CURTO,
  STATUS_META_PILL_CLASS,
} from '../../constants/protocolo';
import { GrupoPendentes, subitensPendentes } from '../../util/metasPendentes';
import { Colunas } from './ProgramaPeiCard';

// Portage / VB-MAPP na tela PEI: o que está em aquisição. O resultado
// (gráfico) fica só no Relatório de Evolução em PDF.

// Subitem: só o texto, sem a resposta da avaliação ("Não"/"Às vezes").
function Pendente({ texto }: { texto: string }) {
  return <span className="text-[14px] leading-[1.35] text-[#27272a]">{texto}</span>;
}

// "Em aquisição": o que foi avaliado e ainda não foi atingido (/pei/filtro
// com `pendentes`).
export function PendentesAvaliacao({ grupos }: { grupos: GrupoPendentes[] }) {
  return (
    <>
      {grupos.map((grupo) => (
        <section
          key={grupo.titulo}
          className="bg-white border border-gray-200 rounded-[14px] px-3.5 py-3 flex flex-col gap-2"
        >
          <span className="text-[13px] font-bold text-primary">{grupo.titulo}</span>
          <Colunas fonte={grupo.fonte} />
          {grupo.metas.map((meta: any, i: number) => (
            <div
              key={meta?.id ?? i}
              className="flex flex-col gap-2 pt-2 border-t border-[#f4f4f5]"
            >
              {/* "META N" como no Manual, pra ficar claro onde começa
                  cada meta (subitens vêm logo abaixo). */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-bold tracking-[0.08em] text-primary">
                  META {i + 1}
                </span>
                {meta?.atingidaNasSessoes && (
                  <span
                    className={clsx(
                      'rounded-full px-2 py-px text-[11px] font-bold',
                      STATUS_META_PILL_CLASS[STATUS_META.atingida]
                    )}
                  >
                    {STATUS_META_LABEL_CURTO[STATUS_META.atingida]}
                  </span>
                )}
              </div>
              <span className="text-[14px] font-semibold leading-[1.4] text-[#27272a]">
                {meta?.value}
              </span>
              {!grupo.fonte && <Colunas fonte={meta} />}
              {subitensPendentes(meta).map((sub: any, j: number) => (
                <div
                  key={sub?.id ?? j}
                  className="ml-2 pl-2.5 border-l-2 border-gray-200"
                  data-testid="subitem-pendente"
                >
                  <Pendente texto={sub?.value} />
                </div>
              ))}
              {meta?.observacao && (
                <p className="m-0 text-[13px] leading-[1.4] text-[#3f3f46] break-words">
                  <span className="font-bold">Observação: </span>
                  {meta.observacao}
                </p>
              )}
            </div>
          ))}
        </section>
      ))}
    </>
  );
}
