import { useMemo } from 'react';
import { ROUTES, RoutesProps } from '../../routes/OtherRoutes';
import { permissionAuth } from '../../contexts/permission';

// Alimenta a tab bar flutuante (BottomTabBar): as rotas com menu: true que
// o grupo de permissão do usuário libera.
export function useMenuItems(): RoutesProps[] {
  const { hasPermition } = permissionAuth();
  return useMemo(
    () =>
      ROUTES.filter(
        (route) =>
          route.path !== '*' &&
          route.menu &&
          (!route.permission || hasPermition(route.permission))
      ),
    [hasPermition]
  );
}
