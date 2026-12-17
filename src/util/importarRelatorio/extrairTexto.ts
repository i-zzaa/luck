// Único ponto que usa o pdf.js: PDF → linhas de texto com a posição de cada
// trecho, e as folhas do VB-MAPP, que são imagens. O arquivo é lido no aparelho, não sai dele. A biblioteca é pesada
// e só baixa quando alguém escolhe um PDF.
import {
  agruparFolhas,
  FolhaLida,
  Grade,
  legendasDoVbmapp,
  lerGrades,
  paginasDoVbmapp,
} from './lerQuadrados';
import type { Linha, Trecho } from './lerRelatorio';

// Trechos com diferença de altura menor que isso são da mesma linha.
const MESMA_LINHA = 3.5;

// Tamanho em que a página é desenhada para ler os quadrados. O maior só entra
// se o primeiro deixar dúvida.
const ESCALAS = [3, 4];

export interface GradeComImagem extends Grade {
  imagem: string; // recorte da folha, só para conferir na tela
}

export interface PdfLido {
  linhas: Linha[];
  folhas: FolhaLida<GradeComImagem>[];
}

export const extrairTexto = async (arquivo: File): Promise<PdfLido> => {
  const [pdfjs, { default: workerSrc }] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

  const tarefa = pdfjs.getDocument({
    data: new Uint8Array(await arquivo.arrayBuffer()),
    isEvalSupported: false,
  });
  try {
    const pdf = await tarefa.promise;
    const linhas: Linha[] = [];
    for (let pagina = 1; pagina <= pdf.numPages; pagina += 1) {
      const conteudo = await (await pdf.getPage(pagina)).getTextContent();
      const trechos = conteudo.items
        .flatMap((item: any) =>
          item.str?.trim()
            ? [{ texto: item.str, x: item.transform[4], y: item.transform[5], fim: item.transform[4] + item.width }]
            : []
        )
        .sort((a: any, b: any) => b.y - a.y || a.x - b.x);

      const daPagina: { y: number; trechos: Trecho[] }[] = [];
      trechos.forEach(({ y, ...trecho }: any) => {
        const linha = daPagina.find((l) => Math.abs(l.y - y) < MESMA_LINHA);
        if (linha) linha.trechos.push(trecho);
        else daPagina.push({ y, trechos: [trecho] });
      });
      daPagina.forEach((linha) =>
        linhas.push({ pagina, trechos: juntar(linha.trechos.sort((a, b) => a.x - b.x)) })
      );
    }
    // Sem os quadrados, o resto do relatório ainda pode ser importado.
    const folhas = await lerFolhas(pdf, linhas).catch(() => []);
    return { linhas, folhas };
  } finally {
    await tarefa.destroy();
  }
};

const desenhar = async (pagina: any, escala: number) => {
  const viewport = pagina.getViewport({ scale: escala });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const canvasContext = canvas.getContext('2d', { willReadFrequently: true })!;
  await pagina.render({ canvasContext, viewport }).promise;
  return canvas;
};

const recortar = (canvas: HTMLCanvasElement, { x0, y0, x1, y1 }: Grade) => {
  const MARGEM = 4;
  const recorte = document.createElement('canvas');
  recorte.width = x1 - x0 + MARGEM * 2;
  recorte.height = y1 - y0 + MARGEM * 2;
  recorte.getContext('2d')!.drawImage(canvas, MARGEM - x0, MARGEM - y0);
  return recorte.toDataURL('image/png');
};

const lerPagina = async (pagina: any): Promise<GradeComImagem[]> => {
  let melhor: { grades: GradeComImagem[]; duvidas: number } | null = null;
  for (const escala of ESCALAS) {
    const canvas = await desenhar(pagina, escala);
    const { width: largura, height: altura } = canvas;
    const { data: dados } = canvas.getContext('2d')!.getImageData(0, 0, largura, altura);
    const grades = lerGrades({ largura, altura, dados }).map((grade) => ({
      ...grade,
      imagem: recortar(canvas, grade),
    }));
    const duvidas = grades.flatMap((g) => g.colunas.flat()).filter((r) => r === null).length;
    if (
      !melhor ||
      grades.length > melhor.grades.length ||
      (grades.length === melhor.grades.length && duvidas < melhor.duvidas)
    ) {
      melhor = { grades, duvidas };
    }
    // Libera a memória antes da próxima: no celular ela é pouca.
    canvas.width = 0;
    if (grades.length && grades.length % 3 === 0 && !duvidas) break;
  }
  return melhor?.grades ?? [];
};

const lerFolhas = async (pdf: any, linhas: Linha[]): Promise<PdfLido['folhas']> => {
  const folhas: PdfLido['folhas'] = [];
  for (const numero of paginasDoVbmapp(linhas)) {
    const daPagina = agruparFolhas(await lerPagina(await pdf.getPage(numero)));
    const legendas = legendasDoVbmapp(linhas, numero);
    daPagina.forEach((grades, i) =>
      folhas.push({
        // Legenda a mais ou a menos: não dá para saber de qual folha é.
        ...(legendas.length === daPagina.length ? legendas[i] : { ano: '', data: '' }),
        grades,
      })
    );
  }
  return folhas;
};

// O PDF pode cortar uma palavra em vários trechos ("M" + "ETA"): sem espaço
// entre eles, é a mesma palavra.
const juntar = (trechos: Trecho[]): Trecho[] =>
  trechos.reduce<Trecho[]>((juntos, trecho) => {
    const anterior = juntos[juntos.length - 1];
    if (anterior && trecho.x - anterior.fim < 1 && !/\s$/.test(anterior.texto) && !/^\s/.test(trecho.texto)) {
      juntos[juntos.length - 1] = {
        ...anterior,
        texto: anterior.texto + trecho.texto,
        fim: trecho.fim,
      };
      return juntos;
    }
    return [...juntos, trecho];
  }, []);
