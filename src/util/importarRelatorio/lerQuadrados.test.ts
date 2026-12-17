import { describe, expect, it } from 'vitest';
import {
  agruparFolhas,
  legendasDoVbmapp,
  lerGrades,
  paginasDoVbmapp,
  Pixels,
} from './lerQuadrados';

type Cor = [number, number, number];
const PRETO: Cor = [0, 0, 0];
const AZUL: Cor = [68, 114, 196];

const folhaEmBranco = (largura: number, altura: number) => {
  const pixels: Pixels = {
    largura,
    altura,
    dados: new Uint8ClampedArray(largura * altura * 4).fill(255),
  };
  const pintar = (x0: number, y0: number, w: number, h: number, cor: Cor) => {
    for (let y = y0; y < y0 + h; y += 1)
      for (let x = x0; x < x0 + w; x += 1) pixels.dados.set(cor, (y * largura + x) * 4);
  };
  return { pixels, pintar };
};

// `linhas`: 10, de cima para baixo. "#" pintado, "." em branco, "c" cinza.
const desenhar = (
  pintar: ReturnType<typeof folhaEmBranco>['pintar'],
  x: number,
  y: number,
  linhas: string[],
  { cabecalho = 18, semLinha = -1, semBordaEsquerda = false } = {}
) => {
  const L = 36;
  const A = 14;
  const largura = linhas[0].length * L;
  const corpo = y + cabecalho;
  linhas.forEach((linha, i) =>
    [...linha].forEach((c, j) => {
      const cor = c === '#' ? AZUL : c === 'c' ? ([170, 168, 170] as Cor) : null;
      if (cor) pintar(x + j * L, corpo + i * A, L, A, cor);
    })
  );
  pintar(x, y, largura + 2, 2, PRETO);
  for (let i = 0; i <= 10; i += 1)
    if (i !== semLinha) pintar(x, corpo + i * A, largura + 2, i % 2 ? 1 : 2, PRETO);
  for (let j = semBordaEsquerda ? 1 : 0; j <= linhas[0].length; j += 1)
    pintar(x + j * L, y, 2, cabecalho + 10 * A + 2, PRETO);
};

const VAZIA = Array(10).fill('.........');
const comLinhas = (trocas: Record<number, string>) => VAZIA.map((l, i) => trocas[i] ?? l);

describe('quadrados do VB-MAPP', () => {
  it('duas linhas é Sim, uma é Às vezes, nenhuma é Não; o marco 1 fica embaixo', () => {
    const { pixels, pintar } = folhaEmBranco(800, 600);
    desenhar(pintar, 60, 50, comLinhas({ 8: '#........', 9: '##.......', 0: '........#' }));
    const [grade] = lerGrades(pixels);
    expect(grade.colunas).toHaveLength(9);
    expect(grade.colunas[0]).toEqual(['1', '0', '0', '0', '0']);
    expect(grade.colunas[1]).toEqual(['0.5', '0', '0', '0', '0']);
    expect(grade.colunas[8]).toEqual(['0', '0', '0', '0', '0.5']);
  });

  it('cor sem certeza volta null', () => {
    const { pixels, pintar } = folhaEmBranco(800, 600);
    desenhar(pintar, 60, 50, comLinhas({ 9: 'c#.......' }));
    expect(lerGrades(pixels)[0].colunas.map((c) => c[0])).toEqual([
      null, '0.5', '0', '0', '0', '0', '0', '0', '0',
    ]);
  });

  it('linha fina perdida e imagem cortada na beirada não mudam a leitura', () => {
    const { pixels, pintar } = folhaEmBranco(800, 600);
    desenhar(pintar, 60, 50, comLinhas({ 6: '#........', 7: '#........', 9: '..#......' }), {
      semLinha: 5,
      semBordaEsquerda: true,
    });
    const [grade] = lerGrades(pixels);
    expect(grade.colunas).toHaveLength(9);
    expect(grade.colunas[0]).toEqual(['0', '1', '0', '0', '0']);
    expect(grade.colunas[2][0]).toBe('0.5');
  });

  it('junta os níveis de cada aplicação, da esquerda para a direita', () => {
    const { pixels, pintar } = folhaEmBranco(1200, 700);
    const nivel2 = VAZIA.map((l) => `${l}...`);
    desenhar(pintar, 640, 40, nivel2);
    desenhar(pintar, 690, 260, VAZIA.map(() => '#########'));
    desenhar(pintar, 40, 60, nivel2);
    desenhar(pintar, 90, 280, VAZIA);
    const folhas = agruparFolhas(lerGrades(pixels));
    expect(folhas.map((f) => f.map((g) => g.colunas.length))).toEqual([[12, 9], [12, 9]]);
    expect(folhas.map((f) => f[1].colunas[0][0])).toEqual(['0', '1']);
  });

  it('tabela comum não é folha do VB-MAPP', () => {
    const { pixels, pintar } = folhaEmBranco(800, 600);
    desenhar(pintar, 60, 50, Array(10).fill('...'));
    expect(lerGrades(pixels)).toEqual([]);
  });

  it('lê o ano ou a data da legenda', () => {
    const linha = (pagina: number, ...textos: string[]) => ({
      pagina,
      trechos: textos.map((texto, i) => ({ texto, x: i * 200, fim: i * 200 + 100 })),
    });
    const linhas = [
      linha(1, 'Relatório de Intervenção ABA'),
      linha(2, 'Aplicação do VB-Mapp: 2025', 'Aplicação do VB-Mapp: 10/04/2026'),
    ];
    expect(paginasDoVbmapp(linhas)).toEqual([2]);
    expect(legendasDoVbmapp(linhas, 2)).toEqual([
      { ano: '2025', data: '' },
      { ano: '2026', data: '2026-04-10' },
    ]);
  });
});
