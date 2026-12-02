// src/components/session/SessionMaintenance.tsx
import { memo } from 'react';
import CheckboxSN from '../../components/CheckboxSN';
import { CabecalhoMeta } from './sessaoUi';

type MaintenanceNode = {
  key: string | number;
  label?: string;
  children?: any[]; // pode conter objetos OU null (slots)
  disabled?: boolean;
  [k: string]: any;
};

type MaintenanceArr = MaintenanceNode[];
type MaintenanceObj = {
  manual?: MaintenanceArr;
  vbmapp?: MaintenanceArr;
  portage?: MaintenanceArr;
};

interface Props {
  // objeto com as três categorias já transformadas (com slots)
  listMaintenance: MaintenanceObj;
  // true desabilita edição visual
  isEdit: boolean;
  // setter que recebe o OBJETO listMaintenance atualizado (a árvore com
  // slots — não as selectedMaintenanceKeys, que é outro estado)
  setListMaintenance: (
    next: MaintenanceObj | ((prev: MaintenanceObj) => MaintenanceObj)
  ) => void;
  // Só a manutenção deste protocolo (o do seletor da tela de Sessão).
  // Sem ela, mostra as três.
  categoria?: keyof MaintenanceObj;
}

const isObjNode = (n: any) => n && typeof n === 'object' && !Array.isArray(n);
const hasActs = (children: any[] | undefined) =>
  Array.isArray(children) && children.some((c) => isObjNode(c));

// Ver comentário equivalente em SessionActivity.tsx: evita re-render dessa
// árvore quando o que mudou foi estado de outra seção da tela de Sessão.
export const SessionMaintenance = memo(function SessionMaintenance({
  listMaintenance,
  isEdit,
  setListMaintenance,
  categoria,
}: Props) {
  const hasAny =
    (Array.isArray(listMaintenance?.manual) && listMaintenance.manual!.length > 0) ||
    (Array.isArray(listMaintenance?.vbmapp) && listMaintenance.vbmapp!.length > 0) ||
    (Array.isArray(listMaintenance?.portage) && listMaintenance.portage!.length > 0);

  // Atualiza o slot [children[0]] da folha em `caminho` (índices a partir
  // da raiz da categoria).
  const updateSlot = (cat: keyof MaintenanceObj, caminho: number[], newValue: any) => {
    const aplicar = (nos: any[], [i, ...resto]: number[]): any[] =>
      nos.map((no, idx) => {
        if (idx !== i) return no;
        if (resto.length) return { ...no, children: aplicar(no.children || [], resto) };
        const slots = Array.isArray(no?.children) && no.children.length ? [...no.children] : [null];
        slots[0] = newValue;
        return { ...no, children: slots };
      });

    setListMaintenance({
      ...listMaintenance,
      [cat]: aplicar(listMaintenance[cat] || [], caminho),
    });
  };

  // Uma seção por programa. O VB-MAPP tem o nível acima do programa
  // (nível → programa → meta → subitem); os outros começam no programa.
  const secoesDe = (cat: keyof MaintenanceObj) => {
    const raiz: any[] = listMaintenance?.[cat] || [];
    if (cat !== 'vbmapp') {
      return raiz.map((programa, i) => ({ titulo: programa?.label, programa, caminho: [i] }));
    }
    return raiz.flatMap((nivel: any, n: number) =>
      (nivel?.children || []).map((programa: any, i: number) => ({
        titulo: [nivel?.label, programa?.label].filter(Boolean).join(' · '),
        programa,
        caminho: [n, i],
      }))
    );
  };

  const renderCategory = (cat: keyof MaintenanceObj, title: string) => {
    const secoes = secoesDe(cat).filter(({ programa }) => programa?.children?.length);
    if (!secoes.length) return null;

    return (
      <div className="flex flex-col gap-3">
        <h2 className="m-0 px-1 pt-1.5 text-[13px] font-bold tracking-[0.08em] text-gray-800">
          {title}
        </h2>
        {secoes.map(({ titulo, programa, caminho }) => (
          <section
            key={`${String(cat)}-${caminho.join('-')}`}
            className="bg-white border border-gray-200 rounded-[14px] px-3.5 py-3 flex flex-col gap-3"
          >
            <span className="text-[15px] font-bold text-[#27272a]">{titulo || '—'}</span>
            {(programa?.children || []).map((meta: any, mIdx: number) => {
              const metaHasActs = hasActs(meta?.children);
              const metaDisabled = !!meta?.disabled || isEdit;

              return (
                <div
                  key={`${String(cat)}-${caminho.join('-')}-meta-${mIdx}`}
                  className="flex flex-col gap-2 pt-3 border-t border-[#f4f4f5]"
                >
                  <CabecalhoMeta numero={mIdx + 1} nome={meta?.label ?? '—'} />

                  {/* Caso 1: META é folha (children = [null]) -> 1 checkbox para a meta */}
                  {!metaHasActs && (
                    <div className="flex gap-2.5 items-center min-h-[44px]">
                      <CheckboxSN
                        key={0}
                        value={
                          Array.isArray(meta?.children) && meta.children.length > 0
                            ? meta.children[0]
                            : null
                        }
                        disabled={metaDisabled}
                        onChange={(newValue: any) => updateSlot(cat, [...caminho, mIdx], newValue)}
                      />
                      <span className="text-[14px] text-[#27272a]">{meta?.label ?? '—'}</span>
                    </div>
                  )}

                  {/* Caso 2: META tem ATOS (filhos-objeto) */}
                  {metaHasActs &&
                    (meta?.children || []).map((act: any, aIdx: number) => {
                      if (!isObjNode(act)) return null;
                      const disabled = !!act?.disabled || isEdit;
                      const value =
                        Array.isArray(act?.children) && act.children.length > 0
                          ? act.children[0]
                          : null;

                      return (
                        <div
                          className="flex gap-2.5 items-center min-h-[44px]"
                          key={`${String(cat)}-${caminho.join('-')}-meta-${mIdx}-act-${aIdx}`}
                        >
                          <CheckboxSN
                            key={0}
                            value={value}
                            disabled={disabled}
                            onChange={(newValue: any) =>
                              updateSlot(cat, [...caminho, mIdx, aIdx], newValue)
                            }
                          />
                          <span className="text-[14px] text-[#27272a]">{act?.label ?? '—'}</span>
                        </div>
                      );
                    })}
                </div>
              );
            })}
          </section>
        ))}
      </div>
    );
  };

  if (!hasAny) return null;

  return (
    <>
      {(!categoria || categoria === 'manual') && renderCategory('manual', 'MANUTENÇÃO · MANUAL')}
      {(!categoria || categoria === 'vbmapp') && renderCategory('vbmapp', 'MANUTENÇÃO · VB-MAPP')}
      {(!categoria || categoria === 'portage') && renderCategory('portage', 'MANUTENÇÃO · PORTAGE')}
    </>
  );
});
