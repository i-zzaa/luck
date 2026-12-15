import clsx from 'clsx';
import moment from 'moment';
import { firtUpperCase } from '../../util/util';
import { PERMISSAO } from '../../constants/permissoes';
import { permissionAuth } from '../../contexts/permission';
import { aparenciaDaSessao, sessaoComMetas } from './SessaoCard';

// Painel ao lado da grade (desktop): a sessão escolhida, com as mesmas
// ações e regras do SessaoCard.
export function DetalheSessao({
  item,
  mostrarTerapeuta = false,
  onAbrir,
  onMetas,
}: {
  item: any | null;
  mostrarTerapeuta?: boolean;
  onAbrir: (item: any) => void;
  onMetas: (item: any) => void;
}) {
  const { hasPermition: pode } = permissionAuth();

  if (!item) {
    return (
      <aside className="p-5 border border-dashed border-gray-300 rounded-[14px] text-[14px] text-gray-800">
        Escolha uma sessão na grade para ver os detalhes.
      </aside>
    );
  }

  const podeAbrir = item.podeAbrirSessao === true && pode(PERMISSAO.AGENDA_EVENTO_ABRIR_SESSAO);
  const mostrarMetas = sessaoComMetas(item) && pode(PERMISSAO.AGENDA_EVENTO_BOTAO_METAS);
  const { corTexto, especialidade, status, detalhes } = aparenciaDaSessao(item);
  const dia = moment(item.date);

  return (
    <aside
      aria-label="Detalhes da sessão"
      className="p-5 flex flex-col gap-3 bg-white border border-gray-200 rounded-[14px]"
    >
      {status && (
        <span className={clsx('self-start rounded-full px-2.5 py-0.5 text-[12px] font-bold', status.className)}>
          {status.label}
        </span>
      )}
      <h2 className="m-0 text-[20px] leading-tight font-bold text-[#27272a] break-words">{item.title}</h2>
      <div className="flex flex-col gap-1 text-[14px] text-gray-800">
        <span className="text-[#27272a]">
          {firtUpperCase(dia.format('dddd').replace('-feira', ''))}, {dia.format('DD/MM')} ·{' '}
          {item.data?.start}–{item.data?.end}
        </span>
        <span>
          {especialidade && (
            <span className="font-bold" style={{ color: corTexto }}>
              {especialidade}
            </span>
          )}
          {especialidade && detalhes && ' · '}
          {detalhes}
        </span>
        {mostrarTerapeuta && item.terapeuta?.usuario?.nome && <span>{item.terapeuta.usuario.nome}</span>}
      </div>
      {podeAbrir && (
        <button
          type="button"
          onClick={() => onAbrir(item)}
          className="h-11 rounded-xl bg-primary text-white text-[14px] font-bold"
        >
          {item.isAttended === true ? 'Ver sessão' : 'Abrir sessão'}
        </button>
      )}
      {mostrarMetas && (
        <button
          type="button"
          onClick={() => onMetas(item)}
          aria-label={`Metas da sessão de ${item.title}`}
          className="h-11 flex items-center justify-center gap-2 rounded-xl border border-primary text-[14px] font-bold text-primary"
        >
          <i aria-hidden className="pi pi-list text-[12px]" />
          Metas
        </button>
      )}
    </aside>
  );
}
