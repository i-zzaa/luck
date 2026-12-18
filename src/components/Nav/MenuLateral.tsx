import { NavLink } from 'react-router-dom';
import clsx from 'clsx';
import { useAuth } from '../../contexts/auth';
import { firtUpperCase } from '../../util/util';
import { useMenuItems } from './useMenuItems';
import { rotuloCurto, useIsActiveTab } from './BottomTabBar';

// Menu lateral do desktop — o mesmo do heron-list-web (components/Nav.tsx):
// pílula roxa flutuante, só com ícones, que abre ao passar o mouse e
// empurra o conteúdo (LARGURA_MENU, aplicada em OtherRoutes). Aqui ele
// também abre com o foco do teclado.
export const LARGURA_MENU = { fechado: '3.5rem', aberto: '9.5rem' };

function Item({
  route,
  open,
}: {
  route: { path: string; icon: string; title: string };
  open: boolean;
}) {
  const ativo = useIsActiveTab(route.path);
  const rotulo = rotuloCurto(route.path, route.title);

  return (
    <li
      className={clsx(
        'mx-1 mb-1 rounded-xl duration-300 hover:bg-primary-hover hover:text-primary-text-hover',
        ativo ? 'bg-primary-hover text-primary-text-hover shadow-sm' : 'text-primary-text'
      )}
    >
      <NavLink
        to={`/${route.path}`}
        aria-label={rotulo}
        aria-current={ativo ? 'page' : undefined}
        className="flex items-center gap-4 px-3 py-3 text-[13px]"
      >
        <i aria-hidden className={route.icon} />
        {open && <span className="whitespace-nowrap">{rotulo}</span>}
      </NavLink>
    </li>
  );
}

export function MenuLateral({
  open,
  setOpen,
  onSair,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  onSair: () => void;
}) {
  const { user, perfil } = useAuth();
  const itens = useMenuItems({ desktop: true });

  return (
    <aside
      data-testid="menu-lateral"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
      className={clsx(
        'fixed z-20 ml-1 mt-[1vh] h-[98vh] flex flex-col overflow-hidden rounded-3xl bg-primary duration-700',
        open ? 'w-36' : 'w-12'
      )}
    >
      {open ? (
        <div className="h-20 shrink-0 bg-logo-md-write bg-cover bg-no-repeat" />
      ) : (
        <div className="h-12 w-12 shrink-0 rounded-full bg-logo-mini bg-cover bg-no-repeat" />
      )}

      <div className="my-6 border-y border-primary-text px-1 py-2 text-center">
        <span className="block truncate text-[12px] text-primary-text">
          {open ? user?.nome : user?.nome?.charAt(0)}
        </span>
        {open && perfil && (
          <span className="block truncate text-[11px] text-gray-200">{firtUpperCase(perfil)}</span>
        )}
      </div>

      <nav aria-label="Principal" className="mt-8 flex-1 overflow-y-auto overflow-x-hidden">
        <ul className="m-0 list-none p-0">
          {itens.map((route) => (
            <Item key={route.path} route={route} open={open} />
          ))}
        </ul>
      </nav>

      <button
        type="button"
        onClick={onSair}
        aria-label="Sair da conta"
        title="Sair da conta"
        className="flex items-center px-4 py-4 text-primary-text"
      >
        <i aria-hidden className="pi pi-sign-out duration-700 hover:scale-125" />
      </button>
    </aside>
  );
}
