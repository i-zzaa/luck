import { VALOR_PORTAGE } from '../constants/protocolo';

// "0 a 1" → "0 a 1 ano"; "1 a 2" → "1 a 2 anos".
export const rotuloFaixa = (faixa?: string) => {
  const m = /^\s*(\d+)\s*a\s*(\d+)\s*$/.exec(faixa || '');
  if (!m) return faixa || '';
  return `${m[1]} a ${m[2]} ${m[2] === '1' ? 'ano' : 'anos'}`;
};

const semResposta = (valor: any) => valor === null || valor === undefined || valor === '';

// Subitens avaliados e ainda não atingidos.
export const subitensPendentes = (meta: any): any[] =>
  (meta?.subitems || []).filter(
    (sub: any) => !semResposta(sub?.selected) && `${sub.selected}` !== VALOR_PORTAGE.sim
  );

// Meta sem avaliação não entra no PEI, a não ser que tenha subitem avaliado
// para trabalhar.
const metaAvaliada = (meta: any) =>
  !semResposta(meta?.selected) || subitensPendentes(meta).length > 0;

export type GrupoPendentes = { titulo: string; metas: any[]; fonte?: any };

// Agrupa por área · faixa (Portage, quando a meta traz faixaEtaria) ou
// pelo programa (VB-MAPP). Procedimento/SD/Resposta/SR+ são de cada meta no
// Portage e do programa no VB-MAPP (`fonte` do grupo).
export const agruparPendentes = (itens: any[] = []) => {
  const grupos: GrupoPendentes[] = [];
  itens.forEach((item) => {
    const programa = item?.programa?.nome ?? item?.programa ?? '';
    (item?.metas || []).filter(metaAvaliada).forEach((meta: any) => {
      const titulo = meta?.faixaEtaria ? `${programa} · ${rotuloFaixa(meta.faixaEtaria)}` : programa;
      const grupo = grupos.find((g) => g.titulo === titulo);
      if (grupo) grupo.metas.push(meta);
      else grupos.push({ titulo, metas: [meta], fonte: meta?.faixaEtaria ? null : item });
    });
  });
  return grupos;
};
