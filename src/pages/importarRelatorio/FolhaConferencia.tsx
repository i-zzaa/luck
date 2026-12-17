import { useState } from 'react';
import clsx from 'clsx';
import type { Contexto, Importacao } from '../../util/importarRelatorio/importacao';
import {
  colunasPorNivel,
  contarRespostas,
  dataFolhaValida,
  FolhaVbmapp,
  folhaPronta,
  marcosSemLeitura,
  nomeDaFolha,
  preencheAvaliacao,
} from '../../util/importarRelatorio/vbmapp';
import { GradeVbmapp } from './GradeVbmapp';

const TEXTO = 'm-0 text-[14px] leading-[1.45] text-gray-800';
const LINK = 'h-11 px-2 text-[14px] font-bold text-primary';

/** Uma folha do VB-MAPP lida do PDF: a imagem e, embaixo, o que o app leu. */
export function FolhaConferencia({
  folha,
  importacao,
  contexto,
  imagens,
  onData,
  onNivel,
  onIncluir,
}: {
  folha: FolhaVbmapp;
  importacao: Importacao;
  contexto: Contexto;
  // Recortes da folha por nível. Só existem logo depois de ler o PDF.
  imagens: Record<string, string>;
  onData: () => void;
  onNivel: (nivel: number) => void;
  onIncluir: (incluir: boolean) => void;
}) {
  const [aberta, setAberta] = useState(false);
  const nome = nomeDaFolha(folha);
  const guardada = contexto.datasVbmapp.includes(folha.data);
  const { sim, asVezes, nao, falta } = contarRespostas(folha.niveis);

  return (
    <article
      aria-label={nome}
      className="bg-white border border-gray-200 rounded-[14px] px-3.5 py-4 flex flex-col gap-2.5"
    >
      <h2 className="m-0 text-[16px] font-bold text-[#27272a]">{nome}</h2>
      <p className={TEXTO}>
        {!folha.incluir
          ? 'Esta folha não será importada.'
          : guardada
          ? 'O paciente já tem uma folha guardada nesta data. Ela não muda.'
          : preencheAvaliacao(folha, importacao, contexto)
          ? 'Preenche a avaliação do VB-MAPP e aparece no gráfico do relatório. O que já tem resposta no app não muda.'
          : 'Fica no histórico e aparece no gráfico do relatório. Não muda a avaliação.'}
      </p>
      {folha.incluir && (
        <>
          {!guardada && !folhaPronta(folha, importacao, contexto) && (
            <p className="m-0 text-[14px] font-bold text-[#9a3412]">Falta completar</p>
          )}
          <p className={TEXTO}>
            {sim} Sim, {asVezes} Às vezes, {nao} Não{falta > 0 && `, ${falta} sem leitura`}
          </p>
          <div className="flex items-center justify-between gap-3 border-t border-gray-200 pt-1">
            <span className="text-[14px] text-[#27272a]">
              {dataFolhaValida(folha, importacao, contexto)
                ? 'Data escolhida'
                : 'Data: falta escolher'}
            </span>
            <button type="button" onClick={onData} className={LINK}>
              {folha.data ? 'Trocar a data' : 'Escolher a data'}
            </button>
          </div>
          <button
            type="button"
            aria-expanded={aberta}
            onClick={() => setAberta(!aberta)}
            className="h-11 rounded-xl border border-primary text-[14px] font-bold text-primary"
          >
            {aberta ? 'Esconder os quadrados' : 'Conferir os quadrados'}
          </button>
          {aberta &&
            folha.niveis.map((nivel) => {
              const imagem = imagens[`${folha.id}-${nivel.nivel}`];
              const faltam = marcosSemLeitura(nivel).length;
              return (
                <section
                  key={nivel.nivel}
                  aria-label={`Nível ${nivel.nivel}, ${nome}`}
                  className="flex flex-col gap-2 border-t border-gray-200 pt-2"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="m-0 text-[15px] font-bold text-[#27272a]">
                      Nível {nivel.nivel}
                    </h3>
                    <button
                      type="button"
                      onClick={() => onNivel(nivel.nivel)}
                      aria-label={`Corrigir o Nível ${nivel.nivel}`}
                      className={LINK}
                    >
                      Corrigir
                    </button>
                  </div>
                  {!nivel.avaliado ? (
                    <p className={TEXTO}>Não foi avaliado.</p>
                  ) : (
                    <>
                      {imagem && (
                        <>
                          <span className="text-[13px] text-gray-800">No PDF</span>
                          <img
                            src={imagem}
                            alt={`Nível ${nivel.nivel} na folha do PDF`}
                            className="w-full"
                          />
                          <span className="text-[13px] text-gray-800">O que o app leu</span>
                        </>
                      )}
                      <GradeVbmapp
                        nivel={nivel}
                        colunas={colunasPorNivel(contexto.itensOficiais).get(nivel.nivel) ?? []}
                      />
                      {faltam > 0 && (
                        <p className="m-0 text-[14px] text-[#9a3412]">
                          O que está em laranja não deu para ler.
                        </p>
                      )}
                    </>
                  )}
                </section>
              );
            })}
        </>
      )}
      {!guardada && (
        <button
          type="button"
          onClick={() => onIncluir(!folha.incluir)}
          className={clsx(
            'h-11 rounded-xl text-[14px] font-bold',
            folha.incluir ? 'text-[#b91c1c]' : 'border border-primary text-primary'
          )}
        >
          {folha.incluir ? 'Não importar esta folha' : 'Importar esta folha'}
        </button>
      )}
    </article>
  );
}
