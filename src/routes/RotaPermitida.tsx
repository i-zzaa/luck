import { Navigate } from 'react-router-dom';
import { permissionAuth } from '../contexts/permission';
import { useMenuItems } from '../components/Nav/useMenuItems';

// Tela aberta sem o código dela (link direto, aba que saiu do grupo): vai
// para a primeira tela da barra que a pessoa pode ver. Sem nenhuma, avisa
// em vez de deixar a tela em branco.
export function RotaPermitida({
  permission,
  children,
}: {
  permission?: string;
  children: JSX.Element;
}) {
  const { hasPermition } = permissionAuth();
  const menu = useMenuItems();

  if (!permission || hasPermition(permission)) return children;

  if (menu.length) return <Navigate to={`/${menu[0].path}`} replace />;

  return (
    <div className="mx-4 mt-6 rounded-[14px] border border-gray-200 bg-white px-4 py-5 text-center">
      <h2 className="m-0 text-[18px] font-bold text-[#27272a]">Sem acesso às telas do app</h2>
      <p className="m-0 mt-1.5 text-[14px] leading-[1.45] text-gray-800">
        Seu grupo de permissão não libera nenhuma tela. Peça à coordenação para
        liberar o acesso.
      </p>
    </div>
  );
}
