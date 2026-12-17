import { useState } from 'react';
import { CalendarioData } from '../../components/calendarioData';
import type { Contexto, Importacao, Resposta } from '../../util/importarRelatorio/importacao';
import {
  colunasPorNivel,
  dataFolhaValida,
  folhaAtual,
  FolhaVbmapp,
  marcosSemLeitura,
} from '../../util/importarRelatorio/vbmapp';
import { GradeVbmapp } from './GradeVbmapp';

const TEXTO = 'm-0 text-[15px] leading-[1.45] text-[#27272a]';
const AVISO = 'm-0 text-[14px] leading-[1.45] text-[#9a3412]';
const PRIMARIO =
  'h-12 shrink-0 rounded-xl bg-primary text-white text-[15px] font-bold disabled:opacity-60';
const SECUNDARIO =
  'h-12 shrink-0 rounded-xl border border-primary bg-white text-[15px] font-bold text-primary';

interface Props {
  folha: FolhaVbmapp;
  importacao: Importacao;
  contexto: Contexto;
  onSalvar: (mudar: (importacao: Importacao) => Importacao) => void;
}

const trocarFolha =
  (id: string, mudanca: Partial<FolhaVbmapp>) =>
  (importacao: Importacao): Importacao => ({
    ...importacao,
    vbmapp: importacao.vbmapp?.map((f) => (f.id === id ? { ...f, ...mudanca } : f)),
  });

/** A folha costuma trazer só o ano: a pessoa escolhe o dia. */
export function FormularioFolhaData({ folha, importacao, contexto, onSalvar }: Props) {
  const atual = folhaAtual(importacao)?.id === folha.id;
  // A mais recente costuma ser a do próprio relatório.
  const sugerida =
    !folha.data && atual && importacao.data.startsWith(folha.ano) ? importacao.data : '';
  const [data, setData] = useState(
    folha.data || (sugerida <= contexto.dataMaxima ? sugerida : '')
  );
  const valida = dataFolhaValida({ ...folha, data }, importacao, contexto);
  const fimDoAno = folha.ano ? `${folha.ano}-12-31` : contexto.dataMaxima;

  return (
    <>
      <p className={TEXTO}>
        {folha.data
          ? 'Escolha o dia em que esta avaliação foi feita.'
          : folha.ano
          ? `Na folha está só o ano de ${folha.ano}. Escolha o dia em que esta avaliação foi feita.`
          : 'A folha não diz a data. Escolha o dia em que esta avaliação foi feita.'}
        {sugerida && ' O dia marcado é o do relatório.'}
      </p>
      <CalendarioData
        valor={data}
        max={contexto.dataMaxima}
        abrirEm={fimDoAno < contexto.dataMaxima ? fimDoAno : contexto.dataMaxima}
        onChange={setData}
      />
      {data && !valida && (
        <p role="alert" className={AVISO}>
          A outra folha do relatório já está com esta data. Escolha outro dia.
        </p>
      )}
      {valida && folha.ano && !data.startsWith(folha.ano) && (
        <p role="status" className={AVISO}>
          Na folha, o ano é {folha.ano}.
        </p>
      )}
      {valida && contexto.datasVbmapp.includes(data) && (
        <p role="status" className={AVISO}>
          O paciente já tem uma folha guardada nesta data. Ela não muda.
        </p>
      )}
      <button
        type="button"
        disabled={!valida}
        onClick={() => onSalvar(trocarFolha(folha.id, { data }))}
        className={PRIMARIO}
      >
        Salvar
      </button>
    </>
  );
}

// Toque a toque, na ordem do formulário do VB-MAPP.
const PROXIMA: Record<Resposta, Resposta> = { '1': '0.5', '0.5': '0', '0': '1' };

/** As respostas de um nível, para completar ou corrigir. */
export function FormularioFolhaNivel({
  folha,
  nivel: numero,
  imagem,
  contexto,
  onSalvar,
}: Props & { nivel: number; imagem?: string }) {
  const lido = folha.niveis.find(({ nivel }) => nivel === numero)!;
  const [respostas, setRespostas] = useState(lido.respostas);
  const nivel = { ...lido, avaliado: true, respostas };
  const faltam = marcosSemLeitura(nivel);
  const semLeitura = Object.values(lido.respostas).every((r) => r === null);

  const salvar = (avaliado: boolean) =>
    onSalvar(
      trocarFolha(folha.id, {
        niveis: folha.niveis.map((n) =>
          n.nivel === numero ? { ...n, avaliado, respostas: avaliado ? respostas : n.respostas } : n
        ),
      })
    );

  return (
    <>
      <p className={TEXTO}>
        {semLeitura
          ? `O Nível ${numero} não está na folha ou não deu para ler. Se foi avaliado, toque em cada marco para responder.`
          : faltam.length
          ? 'Não deu para ler os marcos em laranja. Toque neles para responder.'
          : 'Toque num marco para trocar entre Sim, Às vezes e Não.'}
      </p>
      {imagem && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-bold text-[#3f3f46]">No PDF</span>
          <img src={imagem} alt={`Nível ${numero} na folha do PDF`} className="w-full" />
        </div>
      )}
      <GradeVbmapp
        nivel={nivel}
        colunas={colunasPorNivel(contexto.itensOficiais).get(numero) ?? []}
        onTrocar={(id) =>
          setRespostas((atuais) => {
            const resposta = atuais[id];
            return { ...atuais, [id]: resposta ? PROXIMA[resposta] : '1' };
          })
        }
      />
      {faltam.length > 1 && (
        <button
          type="button"
          onClick={() =>
            setRespostas((atuais) => ({
              ...atuais,
              ...Object.fromEntries(faltam.map((id) => [id, '0' as const])),
            }))
          }
          className={SECUNDARIO}
        >
          Marcar os {faltam.length} que faltam como Não
        </button>
      )}
      <button
        type="button"
        disabled={faltam.length > 0}
        onClick={() => salvar(true)}
        className={PRIMARIO}
      >
        Salvar
      </button>
      {semLeitura && (
        <button type="button" onClick={() => salvar(false)} className={SECUNDARIO}>
          Este nível não foi avaliado
        </button>
      )}
    </>
  );
}
