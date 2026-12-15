import { describe, expect, it } from 'vitest';
import { montarSubitensVBMapp } from './peiFormat';

const original = {
  id: '0-meta-21',
  vbmappId: 21,
  selected: '0.5',
  subitems: [{ id: 'b', value: 'Bola', selected: '0' }, { id: 'd', value: 'Dado' }],
  subitemsOcultos: [
    { id: 'a', value: 'Água', selected: '1', indice: 0 },
    { id: 'c', value: 'Copo', selected: '1', indice: 2 },
  ],
};
const salvar = (subitems: any[]) =>
  montarSubitensVBMapp({ metas: [{ id: original.id, subitems }] }, [original])[0].body.subitems;

describe('montarSubitensVBMapp', () => {
  it('repõe os subitens "Sim" ocultos na posição original', () => {
    expect(salvar([{ id: 'b', value: 'Bola azul' }, { id: 'd', value: 'Dado' }])).toEqual([
      { id: 'a', nome: 'Água', selected: '1' },
      { id: 'b', nome: 'Bola azul', selected: '0' },
      { id: 'c', nome: 'Copo', selected: '1' },
      { id: 'd', nome: 'Dado' },
    ]);
  });

  it('mantém os ocultos mesmo excluindo todos os visíveis', () => {
    expect(salvar([]).map((s: any) => s.id)).toEqual(['a', 'c']);
  });
});
