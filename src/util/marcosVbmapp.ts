export type SlotVbmapp = {
  atividade: string;
  preenchimento: 'cheio' | 'metade' | 'vazio';
} | null;

// O protocolo VB-MAPP tem sempre 5 marcos por programa em cada nível.
export const MARCOS_POR_PROGRAMA = 5;

// O servidor manda 10 slots por programa, completados com null. Aqui ficam só
// os marcos do protocolo. Passa de 5 apenas se houver resposta de marco que
// saiu do cadastro, para ela não sumir.
export const marcosVbmapp = (slots: SlotVbmapp[] = []): SlotVbmapp[] => {
  const marcos = slots.filter(Boolean);
  while (marcos.length < MARCOS_POR_PROGRAMA) marcos.push(null);
  return marcos;
};

// Linhas da grade: todos os programas do relatório com a mesma altura.
export const linhasDaGrade = (
  niveis: { sessoes: { programas: { slots: SlotVbmapp[] }[] }[] }[]
) =>
  Math.max(
    MARCOS_POR_PROGRAMA,
    ...niveis.flatMap((nivel) =>
      nivel.sessoes.flatMap((sessao) =>
        sessao.programas.map((programa) => marcosVbmapp(programa.slots).length)
      )
    )
  );

// Na folha do protocolo o marco 1 fica embaixo: devolve de cima para baixo.
export const colunaVbmapp = (slots: SlotVbmapp[], linhas: number): SlotVbmapp[] => {
  const marcos = marcosVbmapp(slots);
  while (marcos.length < linhas) marcos.push(null);
  return marcos.reverse();
};
