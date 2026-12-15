import { VALOR_PORTAGE } from '../../constants/protocolo';

// "Sim" já foi atingido: não vai pra edição (Portage e VB-MAPP).
export const atingido = (item: any): boolean =>
  `${item?.selected ?? ''}` === VALOR_PORTAGE.sim;

// Subitem "Sim" não aparece na edição, mas salvar regrava a lista
// inteira: vai à parte, com a posição, pra ser reposto (reporOcultos).
export const separarAtingidos = (subitems: any[] = []) => ({
  subitems: subitems.filter((sub) => !atingido(sub)),
  subitemsOcultos: subitems
    .map((sub, indice) => ({ ...sub, indice }))
    .filter(atingido),
});

// Devolve à lista os subitens que separarAtingidos escondeu, cada um na
// posição que tinha.
const reporOcultos = (subitems: any[], ocultos: any[] = []) =>
  ocultos.reduce((lista, { id, value, selected, indice }) => {
    lista.splice(indice, 0, { nome: value, id, selected });
    return lista;
  }, [...subitems]);

// `selected` de um subitem do formulário, reposto pelo ID do subitem
// original (não pela posição no array — remover um subitem no meio
// deslocava a resposta dos seguintes pro subitem errado). Subitem novo
// já entra na lista do formulário como "Não" (ver usePeiForm.ts).
export const selectedDoOriginal = (subitemsOriginais: any[] = [], id: any) => {
  const original = subitemsOriginais.find((sub: any) => sub.id === id);
  return original?.selected ? { selected: original.selected } : {};
};

// Portage continua voltando pro cadastro com a meta montada no cliente
// (state.metaEdit — ver foms/Portage.tsx): o PUT
// protocolo/portage/meta/:id/subitens do backend (item 16 do
// heron-list-nest/docs/pedido-frontend-fase2.md) só grava `subitems`/
// `selected`, e o formulário também edita procedimento de ensino,
// SD, resposta e SR+ da meta — usar o PUT perderia esses campos.
export function formatPortage(formvalue: any, metas: any[]) {
  const meta = { ...formvalue.metas[0] };
  delete formvalue.metas;
  const selectedMeta = metas[0]?.selected ? { selected: metas[0].selected } : {};

  return {
    ...formvalue,
    nome: meta.value,
    id: meta.id,
    programa: formvalue.programa.nome,
    faixaEtaria: metas[0].faixaEtaria,
    permiteSubitens: true,
    ...selectedMeta,
    // Vai junto da meta na árvore do Portage do paciente (salva inteira
    // em POST protocolo/portage).
    ...(meta.observacao !== undefined && { observacao: meta.observacao }),
    subitems: reporOcultos(
      meta.subitems.map((item: any) => ({
        nome: item.value,
        id: item.id,
        ...selectedDoOriginal(metas[0]?.subitems, item.id),
      })),
      metas[0]?.subitemsOcultos
    ),
  };
}

// VB-MAPP: monta um corpo de PUT protocolo/vbmapp/meta/:id/subitens por
// atividade editada (item 16 do pedido-frontend-fase2.md) — o backend
// grava cada atividade isoladamente, sem o front reenviar o nível
// inteiro nem costurar a meta de volta na lista do cadastro.
// `vbmappId` é o id real da atividade (ver VBMapp.tsx/onClickAddSubItem)
// — o id do formulário ("N-meta-X") é só chave de campo do
// react-hook-form.
export function montarSubitensVBMapp(payload: any, metasOriginais: any[]) {
  const {
    procedimentoEnsinoId,
    estimuloDiscriminativo,
    estimuloReforcadorPositivo,
    resposta,
    pacienteId,
    metas = [],
  } = payload ?? {};

  return metas.flatMap((metaForm: any) => {
    const original = metasOriginais.find((meta: any) => meta.id === metaForm.id);
    // Atividade que não aceita itens só aparece na edição pra manter a
    // ordem do protocolo — não há o que gravar nela.
    if (original?.semItens) return [];

    return {
      vbmappId: original?.vbmappId,
      body: {
        pacienteId,
        selected: original?.selected,
        procedimentoEnsinoId,
        estimuloDiscriminativo,
        estimuloReforcadorPositivo,
        resposta,
        observacao: metaForm.observacao ?? original?.observacao ?? null,
        subitems: reporOcultos(
          (metaForm.subitems || []).map((item: any) => ({
            nome: item.value,
            id: item.id,
            ...selectedDoOriginal(original?.subitems, item.id),
          })),
          original?.subitemsOcultos
        ),
      },
    };
  });
}
