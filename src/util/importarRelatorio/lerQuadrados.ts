// Lê a folha do VB-MAPP pela cor dos quadrados. Recebe a página desenhada em
// pixels (quem desenha é extrairTexto.ts): no relatório a folha é uma imagem,
// sem texto. Cor que não dá para distinguir volta null e a tela pergunta.
import type { Linha } from './lerRelatorio';

export interface Pixels {
  largura: number;
  altura: number;
  dados: Uint8ClampedArray | Uint8Array; // RGBA
}

// Como no app: "Sim", "Às vezes" e "Não".
export type RespostaQuadrado = '1' | '0.5' | '0';

export interface Grade {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  // colunas[programa][marco]: o marco 1 é o de baixo na folha.
  colunas: (RespostaQuadrado | null)[][];
}

export const MARCOS = 5;
const LINHAS = MARCOS * 2; // Cada marco ocupa duas linhas.
// A menor folha (Nível 1) tem 9 programas; a maior (Nível 3), 13.
const MINIMO_DE_COLUNAS = 7;

type Trecho = [number, number];

const trechos = (tamanho: number, vale: (i: number) => boolean, minimo = 1): Trecho[] => {
  const achados: Trecho[] = [];
  let inicio = -1;
  for (let i = 0; i <= tamanho; i += 1) {
    const sim = i < tamanho && vale(i);
    if (sim && inicio < 0) inicio = i;
    if (!sim && inicio >= 0) {
      if (i - inicio >= minimo) achados.push([inicio, i]);
      inicio = -1;
    }
  }
  return achados;
};

interface Contorno {
  x0: number;
  x1: number;
  linhas: Trecho[];
}

// Linhas pretas compridas, uma embaixo da outra e com a mesma largura: o
// contorno de uma tabela.
const acharContornos = ({ largura, altura }: Pixels, escuro: (x: number, y: number) => boolean) => {
  const contornos: Contorno[] = [];
  const folga = largura * 0.006;
  // Até uma linha fina perdida. Mais longe que isso já é a tabela de baixo.
  const alcance = ({ linhas }: Contorno) => {
    if (linhas.length < 3) return altura * 0.04;
    const passos = linhas.slice(1).map((linha, i) => linha[0] - linhas[i][0]);
    return passos.sort((a, b) => a - b)[Math.floor(passos.length / 2)] * 2.3;
  };
  for (let y = 0; y < altura; y += 1) {
    trechos(largura, (x) => escuro(x, y), largura * 0.2).forEach(([x0, x1]) => {
      const dona = contornos.find((c) => {
        const [ultima] = c.linhas[c.linhas.length - 1];
        return (
          Math.abs(c.x0 - x0) <= folga &&
          Math.abs(c.x1 - x1) <= folga &&
          y - ultima <= alcance(c)
        );
      });
      if (!dona) {
        contornos.push({ x0, x1, linhas: [[y, y + 1]] });
        return;
      }
      const ultima = dona.linhas[dona.linhas.length - 1];
      if (y <= ultima[1]) ultima[1] = y + 1;
      else dona.linhas.push([y, y + 1]);
    });
  }
  return contornos;
};

// Pintado, em branco ou sem certeza (null), pelo miolo do quadrado.
const lerQuadrado = ({ largura, dados }: Pixels, [x0, x1]: Trecho, y0: number, y1: number) => {
  let pintados = 0;
  let brancos = 0;
  let total = 0;
  const margemX = (x1 - x0) * 0.2;
  const margemY = (y1 - y0) * 0.3;
  for (let y = Math.round(y0 + margemY); y < y1 - margemY; y += 1) {
    for (let x = Math.round(x0 + margemX); x < x1 - margemX; x += 1) {
      const i = (y * largura + x) * 4;
      const maior = Math.max(dados[i], dados[i + 1], dados[i + 2]);
      const menor = Math.min(dados[i], dados[i + 1], dados[i + 2]);
      total += 1;
      if (maior - menor > 70) pintados += 1;
      else if (menor > 225 && maior - menor < 20) brancos += 1;
    }
  }
  if (!total) return null;
  if (pintados / total > 0.8) return true;
  return brancos / total > 0.8 ? false : null;
};

/** Grades do VB-MAPP desenhadas na página, de cima para baixo. */
export const lerGrades = (pixels: Pixels): Grade[] => {
  const { largura, dados } = pixels;
  const escuro = (x: number, y: number) => {
    const i = (y * largura + x) * 4;
    return Math.max(dados[i], dados[i + 1], dados[i + 2]) < 110;
  };

  return acharContornos(pixels, escuro).flatMap(({ x0, x1, linhas }) => {
    const topo = linhas[0][0];
    const fim = linhas[linhas.length - 1][1];
    const alturaLinha = (fim - topo) / (LINHAS + 1);
    if (linhas.length < LINHAS / 2 || alturaLinha < 4) return [];

    // O cabeçalho pode ser mais alto que as linhas; abaixo dele são sempre 10
    // partes iguais, mesmo que uma linha fina tenha se perdido na imagem.
    const distancia = (linha: Trecho) => Math.abs(linha[0] - topo - alturaLinha);
    const cabecalho = linhas
      .slice(1, -1)
      .reduce((melhor, linha) => (distancia(linha) < distancia(melhor) ? linha : melhor));
    if (distancia(cabecalho) > alturaLinha * 0.5) return [];
    const corpo = (cabecalho[0] + cabecalho[1]) / 2;
    const passo = (fim - corpo) / LINHAS;

    const verticais = trechos(x1 - x0, (i) => {
      let escuros = 0;
      for (let y = Math.round(corpo); y < fim; y += 1) if (escuro(x0 + i, y)) escuros += 1;
      return escuros > (fim - corpo) * 0.85;
    }).map(([a, b]): Trecho => [a + x0, b + x0]);
    // A imagem pode vir cortada na beirada, sem a borda da tabela.
    const perto = (x: number) => verticais.some(([a, b]) => Math.abs((a + b) / 2 - x) < passo / 2);
    if (!perto(x0)) verticais.unshift([x0, x0]);
    if (!perto(x1)) verticais.push([x1, x1]);

    const colunas = verticais
      .slice(1)
      .map(([a], i): Trecho => [verticais[i][1], a])
      .filter(([a, b]) => b - a > passo * 0.5);
    if (colunas.length < MINIMO_DE_COLUNAS) return [];

    return [
      {
        x0,
        y0: topo,
        x1,
        y1: fim,
        colunas: colunas.map((coluna) =>
          Array.from({ length: MARCOS }, (_, marco) => {
            const metades = [1, 2].map((n) => {
              const y = fim - (marco * 2 + n) * passo;
              return lerQuadrado(pixels, coluna, y, y + passo);
            });
            if (metades.includes(null)) return null;
            return metades.every(Boolean) ? '1' : metades.some(Boolean) ? '0.5' : '0';
          })
        ),
      },
    ];
  });
};

export interface FolhaLida<G extends Grade = Grade> {
  // O que a legenda diz: "2026", ou a data inteira (YYYY-MM-DD).
  ano: string;
  data: string;
  grades: G[];
}

/**
 * Junta os níveis de cada aplicação: estão um embaixo do outro, e as
 * aplicações, lado a lado.
 */
export const agruparFolhas = <G extends Grade>(grades: G[]): G[][] => {
  const folhas: G[][] = [];
  [...grades]
    .sort((a, b) => a.y0 - b.y0)
    .forEach((grade) => {
      const centro = (grade.x0 + grade.x1) / 2;
      const folha = folhas.find(
        (f) =>
          f.some((g) => centro > g.x0 && centro < g.x1) &&
          !f.some((g) => g.colunas.length === grade.colunas.length)
      );
      if (folha) folha.push(grade);
      else folhas.push([grade]);
    });
  const esquerda = (f: G[]) => Math.min(...f.map((g) => g.x0));
  const topo = (f: G[]) => Math.min(...f.map((g) => g.y0));
  const base = (f: G[]) => Math.max(...f.map((g) => g.y1));
  return folhas.sort((a, b) => (base(a) < topo(b) ? -1 : base(b) < topo(a) ? 1 : esquerda(a) - esquerda(b)));
};

const textoDa = (linha: Linha) => linha.trechos.map((t) => t.texto).join(' ');

/** Páginas em que a folha pode estar. */
export const paginasDoVbmapp = (linhas: Linha[]) => [
  ...new Set(
    linhas
      .filter((l) => /vb\s*-?\s*mapp|marcos do desenvolvimento/i.test(textoDa(l)))
      .map((l) => l.pagina)
  ),
];

/** "Aplicação do VB-Mapp: 2025", na ordem em que aparecem na página. */
export const legendasDoVbmapp = (linhas: Linha[], pagina: number) =>
  linhas
    .filter((l) => l.pagina === pagina)
    .flatMap((l) => [
      ...textoDa(l).matchAll(/vb\s*-?\s*mapp\W{0,4}((?:(?:(\d{1,2})\/)?(\d{1,2})\/)?((?:19|20)\d{2}))/gi),
    ])
    .map(([, , dia, mes, ano]) => ({
      ano,
      data:
        dia && mes && Number(mes) <= 12 && Number(dia) <= 31
          ? `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`
          : '',
    }));
