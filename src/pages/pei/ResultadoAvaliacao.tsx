import clsx from 'clsx';
import {
  STATUS_META,
  STATUS_META_LABEL_CURTO,
  STATUS_META_PILL_CLASS,
} from '../../constants/protocolo';
import { formatdate } from '../../util/util';
import { GrupoPendentes, rotuloFaixa, subitensPendentes } from '../../util/metasPendentes';
import { Colunas } from './ProgramaPeiCard';

// Portage / VB-MAPP na tela PEI: resultado (primeira × atual) e o que
// está em aquisição — mesmo desenho do protótipo (board, linha PEI).

const formatarData = (data?: string | null) =>
  data ? formatdate(data).slice(0, 5) : '';

// Avaliação importada do relatório em PDF: só o mês é conhecido.
const dataDaAvaliacao = ({ data, somenteMes }: any) =>
  somenteMes ? `${data.slice(5, 7)}/${data.slice(0, 4)}` : formatarData(data);

// Portage: duas barras por área · faixa — primeira avaliação (clara) e
// atual (roxa). Os percentuais vêm prontos de tabelaComparativa
// (item 17), o front não calcula nada.
export function ResultadoPortage({ dados }: { dados: any }) {
  const avaliacoes: any[] = dados?.avaliacoes || [];
  if (!avaliacoes.length) return null;

  const atual = avaliacoes.find((a) => a.tipo === 'atual') || avaliacoes[avaliacoes.length - 1];
  const primeira =
    avaliacoes.find((a) => a.tipo === 'primeira' && a !== atual) ||
    (avaliacoes.length > 1 ? avaliacoes[0] : null);

  const valorEm = (avaliacao: any, categoria: string, faixa: string) => {
    const cat = (avaliacao?.categorias || []).find((c: any) => c.nome === categoria);
    return cat?.valores?.find((v: any) => v.faixa === faixa)?.percentual ?? null;
  };

  const linhas: { nome: string; antes: number | null; atual: number | null }[] = [];
  (atual.categorias || []).forEach((categoria: any) => {
    (atual.faixasEtarias || []).forEach((faixa: string) => {
      linhas.push({
        nome: `${categoria.nome} · ${rotuloFaixa(faixa)}`,
        antes: valorEm(primeira, categoria.nome, faixa),
        atual: valorEm(atual, categoria.nome, faixa),
      });
    });
  });

  const comparacao = primeira
    ? `Primeira avaliação (${dataDaAvaliacao(primeira)}) × atual (${dataDaAvaliacao(atual)})`
    : `Avaliação de ${dataDaAvaliacao(atual)}`;

  return (
    <div className="flex flex-col gap-3">
      <span className="text-[13px] text-gray-800">{comparacao}</span>
      {primeira && (
        <div className="flex gap-3.5 text-[12px] font-semibold text-gray-800">
          <span className="flex items-center gap-1.5">
            <span className="w-3.5 h-2 rounded bg-[#d8b4e2]" />
            Primeira
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3.5 h-2 rounded bg-primary" />
            Atual
          </span>
        </div>
      )}
      {linhas.map((linha) => {
        const delta =
          linha.antes !== null && linha.atual !== null ? linha.atual - linha.antes : 0;
        const texto =
          linha.atual === null
            ? 'Não se aplica'
            : primeira
              ? `${linha.antes === null ? '—' : `${linha.antes}%`} → ${linha.atual}%`
              : `${linha.atual}%`;

        return (
          <div key={linha.nome} className="flex flex-col gap-1.5">
            <div className="flex justify-between items-baseline gap-2">
              <span className="text-[14px] font-semibold text-[#27272a]">{linha.nome}</span>
              <span
                className={clsx(
                  'shrink-0 text-[13px] font-bold',
                  delta > 0 ? 'text-[#15803d]' : delta < 0 ? 'text-[#b91c1c]' : 'text-gray-800'
                )}
              >
                {texto}
              </span>
            </div>
            {primeira && (
              <div className="h-2 rounded bg-[#f4f4f5] overflow-hidden">
                <div className="h-2 rounded bg-[#d8b4e2]" style={{ width: `${linha.antes ?? 0}%` }} />
              </div>
            )}
            <div className="h-2 rounded bg-[#f4f4f5] overflow-hidden">
              <div className="h-2 rounded bg-primary" style={{ width: `${linha.atual ?? 0}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Só o texto, sem a resposta da avaliação ("Não"/"Às vezes"). Com 3 sessões
// a 100%, "Atingida" entra ao lado.
function Pendente({ texto, atingida = false }: { texto: string; atingida?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-2.5">
      <span className="text-[14px] leading-[1.35] text-[#27272a]">{texto}</span>
      {atingida && (
        <span
          className={clsx(
            'shrink-0 rounded-full px-2 py-px text-[11px] font-bold',
            STATUS_META_PILL_CLASS[STATUS_META.atingida]
          )}
        >
          {STATUS_META_LABEL_CURTO[STATUS_META.atingida]}
        </span>
      )}
    </div>
  );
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
              <Pendente texto={meta?.value} atingida={meta?.atingidaNasSessoes} />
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
