import { useState } from 'react';
import { PERMISSAO } from '../../constants/permissoes';
import { permissionAuth } from '../../contexts/permission';
import clsx from 'clsx';
import { Controller, useWatch } from 'react-hook-form';
import {
  STATUS_META_LABEL_CURTO,
  STATUS_META_PILL_CLASS,
} from '../../constants/protocolo';
import { AutoTextarea } from './AutoTextarea';
import { metaObsFieldId } from './metaObsField';

interface MetaCardProps {
  meta: any;
  index: number;
  control: any;
  open: boolean;
  onToggle: () => void;
  // Manual (pei): meta em texto livre — descrição editável e menu
  // (duplicar/excluir). Portage/VB-MAPP reaproveitam o card pra editar
  // os itens e a observação de uma meta que vem do protocolo.
  isPei: boolean;
  invalid: boolean;
  focusId: string | null;
  onDescChange: () => void;
  onAddItem: (afterIndex?: number) => void;
  onRemoveItem: (index: number) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

// Um card por meta: recolhido mostra um resumo (descrição em 2 linhas,
// nº de itens, se tem observação); aberto mostra os campos.
// Quem decide qual está aberto é o pai (uma meta aberta por vez).
export function MetaCard({
  meta,
  index,
  control,
  open,
  onToggle,
  isPei,
  invalid,
  focusId,
  onDescChange,
  onAddItem,
  onRemoveItem,
  onDuplicate,
  onRemove,
}: MetaCardProps) {
  const { hasPermition: pode } = permissionAuth();
  const subitems: any[] = meta.subitems || [];
  const obsId = metaObsFieldId(meta.id);

  const [desc, obs, ...itens] = useWatch({
    control,
    name: [meta.id, obsId, ...subitems.map((s) => s.id)],
  }) as any[];

  // A observação é opcional: fica atrás de um botão "+" até ser usada —
  // ou aberta direto quando já tem texto.
  const [showObs, setShowObs] = useState(false);
  const [focusOpcional, setFocusOpcional] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  // Vale pros três protocolos. Atividade do VB-MAPP que não aceita itens
  // fica fora do salvar (ver montarSubitensVBMapp), então não tem
  // observação.
  const aceitaObs = !meta.semItens;
  const obsVisivel = aceitaObs && (showObs || !!obs);

  const itensPreenchidos = itens.filter((v) => `${v ?? ''}`.trim()).length;
  const status = meta.status;
  // VB-MAPP: número no protocolo (as metas "Sim" não vêm pra edição).
  const numero = meta.numero ?? index + 1;

  return (
    <article
      className={clsx(
        'relative bg-white rounded-[14px]',
        invalid ? 'border-[1.5px] border-[#b91c1c]' : 'border border-gray-200'
      )}
    >
      <div className="flex items-start">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex-1 min-w-0 min-h-[56px] flex flex-col gap-1.5 pt-3.5 pb-3 pl-3.5 pr-1 text-left"
        >
          <span className="flex items-center gap-2 flex-wrap">
            <span className="text-[15px] font-bold text-[#27272a]">
              Meta {numero}
            </span>
            {status && STATUS_META_LABEL_CURTO[status] && (
              <span
                className={clsx(
                  'whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                  STATUS_META_PILL_CLASS[status]
                )}
              >
                {STATUS_META_LABEL_CURTO[status]}
              </span>
            )}
          </span>
          {!open && (
            <>
              {/* Tailwind 3.2 não tem line-clamp nativo */}
              <span
                className="text-[14px] leading-[1.4] text-[#3f3f46] overflow-hidden"
                style={{
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                }}
              >
                {desc || 'Sem descrição'}
              </span>
              <span className="flex items-center gap-2.5 text-[12px] font-semibold text-gray-800">
                {meta.semItens ? (
                  <span className="flex items-center gap-1">
                    <i className="pi pi-lock text-[11px]" />
                    Não aceita itens
                  </span>
                ) : (
                  <span>
                    {itensPreenchidos}{' '}
                    {itensPreenchidos === 1 ? 'item' : 'itens'}
                  </span>
                )}
                {!!obs && (
                  <span className="flex items-center gap-1">
                    <i className="pi pi-pencil text-[11px]" />
                    Observação
                  </span>
                )}
              </span>
            </>
          )}
        </button>

        {isPei && (
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={`Mais ações da meta ${numero}`}
            aria-expanded={menuOpen}
            className="w-11 h-11 mt-1.5 shrink-0 flex items-center justify-center rounded-full text-gray-800"
          >
            <i className="pi pi-ellipsis-h" />
          </button>
        )}
        <button
          type="button"
          onClick={onToggle}
          aria-label={`${open ? 'Recolher' : 'Abrir'} meta ${numero}`}
          className="w-11 h-11 mt-1.5 mr-1.5 shrink-0 flex items-center justify-center rounded-full text-primary"
        >
          <i
            className={clsx(
              'pi pi-chevron-down transition-transform',
              open && 'rotate-180'
            )}
          />
        </button>
      </div>

      {menuOpen && (
        <>
          {/* fecha o menu ao tocar fora dele */}
          <button
            type="button"
            aria-label="Fechar menu"
            className="fixed inset-0 z-[4] cursor-default"
            onClick={() => setMenuOpen(false)}
          />
          <div
            role="menu"
            className="absolute top-[52px] right-[50px] z-[5] w-[188px] p-1.5 flex flex-col bg-white border border-gray-200 rounded-xl shadow-lg"
          >
            {pode(PERMISSAO.PEI_CADASTRO_META_BOTAO_DUPLICAR) && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onDuplicate();
                }}
                className="h-11 flex items-center gap-2.5 px-2.5 rounded-lg text-[14px] font-semibold text-[#27272a] text-left"
              >
                <i className="pi pi-copy" />
                Duplicar meta
              </button>
            )}
            {pode(PERMISSAO.PEI_CADASTRO_META_BOTAO_EXCLUIR) && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onRemove();
                }}
                className="h-11 flex items-center gap-2.5 px-2.5 rounded-lg text-[14px] font-semibold text-[#b91c1c] text-left"
              >
                <i className="pi pi-trash" />
                Excluir meta
              </button>
            )}
          </div>
        </>
      )}

      {open && (
        <div className="flex flex-col gap-3.5 px-3.5 pb-4">
          <AutoTextarea
            id={meta.id}
            label="Descrição"
            control={control}
            placeholder="O que a criança deve conseguir fazer?"
            disabled={
              !isPei || !pode(PERMISSAO.PEI_CADASTRO_META_CAMPO_DESCRICAO)
            }
            autoFocus={focusId === meta.id}
            invalid={invalid}
            onValueChange={onDescChange}
          />
          {invalid && (
            <span className="-mt-2 text-[13px] font-semibold text-[#b91c1c]">
              Descreva a meta ou exclua-a pelo menu ⋯
            </span>
          )}

          {meta.semItens ? (
            <div
              role="note"
              className="flex gap-2.5 items-start px-3.5 py-3 rounded-xl bg-[#f4f4f5] text-[#3f3f46] text-[14px] leading-[1.35]"
            >
              <i className="pi pi-info-circle mt-0.5 text-primary" />
              <span>
                Esta meta não aceita itens. Ela aparece aqui só como
                referência do protocolo.
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold text-gray-800">
                Itens
              </span>
              {subitems.map((subitem, i) => (
                <div
                  key={subitem.id}
                  className="flex items-center h-11 border border-gray-300 rounded-[10px] bg-white overflow-hidden focus-within:border-2 focus-within:border-primary"
                >
                  <span className="w-[34px] shrink-0 text-center text-[13px] font-bold text-primary">
                    {i + 1}
                  </span>
                  <Controller
                    name={subitem.id}
                    control={control}
                    render={({ field }: any) => (
                      <input
                        {...field}
                        value={field.value ?? ''}
                        disabled={!pode(PERMISSAO.PEI_CADASTRO_META_CAMPO_ITEM)}
                        aria-label={`Item ${i + 1}`}
                        placeholder="Novo item"
                        autoComplete="off"
                        autoFocus={focusId === subitem.id}
                        // Enter cria o próximo item logo abaixo — e não
                        // submete o <form> de Protocolo.tsx que envolve
                        // esta tela.
                        onKeyDown={(e) => {
                          if (e.key !== 'Enter') return;
                          e.preventDefault();
                          if (
                            pode(
                              PERMISSAO.PEI_CADASTRO_META_BOTAO_ADICIONAR_ITEM
                            )
                          )
                            onAddItem(i);
                        }}
                        className="flex-1 min-w-0 h-full px-1 border-0 bg-transparent text-[15px] text-[#27272a] outline-none placeholder:text-[#71717a]"
                      />
                    )}
                  />
                  {pode(PERMISSAO.PEI_CADASTRO_META_BOTAO_EXCLUIR_ITEM) && (
                    <button
                      type="button"
                      onClick={() => onRemoveItem(i)}
                      aria-label={`Excluir item ${i + 1}`}
                      className="w-11 h-full shrink-0 flex items-center justify-center text-[#71717a]"
                    >
                      <i className="pi pi-times text-[14px]" />
                    </button>
                  )}
                </div>
              ))}
              {pode(PERMISSAO.PEI_CADASTRO_META_BOTAO_ADICIONAR_ITEM) && (
                <button
                  type="button"
                  onClick={() => onAddItem()}
                  className="self-start h-11 flex items-center gap-2 px-2.5 rounded-[10px] text-[14px] font-bold text-primary"
                >
                  <i className="pi pi-plus text-[13px]" />
                  Adicionar item
                </button>
              )}
            </div>
          )}

          {obsVisivel && (
            <AutoTextarea
              id={obsId}
              label="Observação"
              control={control}
              placeholder="Algo a registrar sobre esta meta"
              disabled={!pode(PERMISSAO.PEI_CADASTRO_META_CAMPO_OBSERVACAO)}
              autoFocus={focusOpcional === 'obs'}
            />
          )}
          {pode(PERMISSAO.PEI_CADASTRO_META_CAMPO_OBSERVACAO) &&
            aceitaObs &&
            !obsVisivel && (
              <div className="flex flex-wrap gap-2">
                <ChipOpcional
                  label="Observação"
                  onClick={() => {
                    setShowObs(true);
                    setFocusOpcional('obs');
                  }}
                />
              </div>
            )}
        </div>
      )}
    </article>
  );
}

function ChipOpcional({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Adicionar ${label.toLowerCase()}`}
      className="h-9 flex items-center gap-1.5 px-3.5 rounded-full border border-dashed border-primary bg-[#faf5fc] text-[13px] font-bold text-primary"
    >
      <i className="pi pi-plus text-[11px]" />
      {label}
    </button>
  );
}
