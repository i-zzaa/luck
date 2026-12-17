// Único ponto que usa o pdf.js: PDF → linhas de texto com a posição de cada
// trecho. O arquivo é lido no aparelho, não sai dele. A biblioteca é pesada
// e só baixa quando alguém escolhe um PDF.
import type { Linha, Trecho } from './lerRelatorio';

// Trechos com diferença de altura menor que isso são da mesma linha.
const MESMA_LINHA = 3.5;

export const extrairTexto = async (arquivo: File): Promise<Linha[]> => {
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
    return linhas;
  } finally {
    await tarefa.destroy();
  }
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
