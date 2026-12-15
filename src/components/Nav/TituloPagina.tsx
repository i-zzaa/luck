import { useLocation, useNavigate } from 'react-router-dom';
import { CONSTANTES_ROUTERS } from '../../routes/OtherRoutes';
import { useIsDesktop } from './useIsDesktop';
import { useIsTabRoute } from './useIsTabRoute';
import { usePageTitle } from './usePageTitle';

// Desktop não tem barra no topo: o título (e o voltar, nas telas internas)
// abre o conteúdo. No Início a saudação já faz esse papel.
export function TituloPagina() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isDesktop = useIsDesktop();
  const isTabRoute = useIsTabRoute();
  const titulo = usePageTitle();

  if (!isDesktop || pathname === '/' || pathname === `/${CONSTANTES_ROUTERS.HOME}`) return null;

  return (
    <header className="flex items-center gap-2 px-1 mb-4">
      {!isTabRoute && (
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Voltar"
          className="-ml-3 w-11 h-11 flex items-center justify-center rounded-full text-primary hover:bg-[#f3e8f7]"
        >
          <i aria-hidden className="pi pi-arrow-left" />
        </button>
      )}
      <h1 className="m-0 text-[24px] leading-tight font-bold text-[#27272a]">{titulo}</h1>
    </header>
  );
}
