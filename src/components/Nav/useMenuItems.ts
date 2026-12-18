import { useMemo } from 'react';
import { ROUTES, RoutesProps } from '../../routes/OtherRoutes';
import { permissionAuth } from '../../contexts/permission';

// Rota liberada quando o grupo tem o código dela (ou um deles, se for
// lista).
export function usePodeRota(): (permission?: string | string[]) => boolean {
  const { hasPermition } = permissionAuth();
  return useMemo(
    () => (permission?: string | string[]) => {
      if (!permission) return true;
      const codigos = Array.isArray(permission) ? permission : [permission];
      return codigos.some((codigo) => hasPermition(codigo));
    },
    [hasPermition]
  );
}

// Alimenta a tab bar flutuante (BottomTabBar) e o menu lateral: as rotas
// com menu: true que o grupo de permissão do usuário libera. O menu
// lateral (desktop) também leva as menuDesktop: true.
export function useMenuItems({ desktop = false }: { desktop?: boolean } = {}): RoutesProps[] {
  const podeRota = usePodeRota();
  return useMemo(
    () =>
      ROUTES.filter(
        (route) =>
          route.path !== '*' &&
          (route.menu || (desktop && route.menuDesktop)) &&
          podeRota(route.permission)
      ),
    [podeRota, desktop]
  );
}
