import { CSSProperties, lazy, Suspense, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import { LayoutDefault } from '../components/layoutDefault';
import { Nav } from '../components/Nav';
import { LARGURA_MENU } from '../components/Nav/MenuLateral';
import { useIsDesktop } from '../components/Nav/useIsDesktop';
import { LoadingHeron } from '../components/loading';
import { MustChangePasswordModal } from '../components/mustChangePasswordModal';
import { useAuth } from '../contexts/auth';
import { PERMISSAO } from '../constants/permissoes';
import { RotaPermitida } from './RotaPermitida';

// Cada rota antes era importada de forma estática, então navegar pra
// QUALQUER tela baixava o JS de TODAS elas de uma vez — incluindo libs
// pesadas usadas só numa página (ex: jodit-react, ~228KB gzip, só é usado
// no editor de resumo da Sessão). lazy() faz cada rota virar um chunk
// separado, baixado só quando o usuário navega até ela.
const Home = lazy(() => import('../pages/Home'));
const Schedule = lazy(() => import('../pages/Schedule').then((m) => ({ default: m.Schedule })));
const Session = lazy(() => import('../pages/session/Session').then((m) => ({ default: m.Session })));
const DTT = lazy(() => import('../components/DTT'));
const PEI = lazy(() => import('../pages/PEI'));
const PrimeiraResposta = lazy(() => import('../pages/PrimeiraResposta'));
const PROTOCOLO = lazy(() => import('../foms/Protocolo'));
const Metas = lazy(() => import('../pages/Metas'));
const PEICADASTRO = lazy(() => import('../foms/pei'));
const ImportarRelatorio = lazy(() => import('../pages/ImportarRelatorio'));
const Resumos = lazy(() => import('../pages/Resumos'));

export enum CONSTANTES_ROUTERS {
  HOME = 'home',
  CRUD = 'cadastro',
  CALENDAR = 'agenda',
  SESSION = 'session',
  DTT = 'dtt',
  PEI = 'pei',
  PEICADASTRO = 'pei-cadastro',
  METAS = 'metas',
  PRIMEIRARESPOSTA = 'primeira-resposta',
  PROTOCOLO = 'protocolo-av',
  RESUMOS = 'resumos',
  IMPORTAR_RELATORIO = 'importar-relatorio',
}
export interface RoutesProps {
  path: string;
  componentRoute: any;
  icon: string;
  menu?: boolean;
  // Nome exibido no header fixo (Nav) e, quando menu:true, no item do
  // menu lateral. Existe separado do path porque formatName(path) não dá
  // conta de nomes com acento/preposição ("protocolo-av" -> "Protocolo de
  // Avaliação") nem de siglas ("pei" -> "PEI").
  title: string;
  // Código que libera a tela (constants/permissoes.ts). Sem ele, a rota
  // não aparece na barra e quem abre pelo link vai para a primeira tela
  // permitida. Lista = basta ter um dos códigos.
  permission?: string | string[];
  // Item só do menu lateral (desktop); a tab bar do celular não mostra.
  menuDesktop?: boolean;
  // Desktop: a tela usa a largura toda (colunas). As outras ficam numa
  // coluna central (ver LayoutDefault).
  larga?: boolean;
}

export const ROUTES: RoutesProps[] = [
  { path: '*', componentRoute: Home, icon: '', menu: false, title: 'Início', permission: PERMISSAO.INICIO, larga: true },
  // Sessão aberta pelo id do calendário na URL (sobrevive a F5/link direto
  // — o evento vem de GET /sessao/calendario/:id).
  { path: `${CONSTANTES_ROUTERS.SESSION}/:calendarioId`, componentRoute: Session, icon: '', menu: false, title: 'Sessão', permission: PERMISSAO.SESSAO, larga: true },
  { path: CONSTANTES_ROUTERS.DTT, componentRoute: DTT, icon: '', menu: false, title: 'DTT', permission: PERMISSAO.DTT },
  { path: CONSTANTES_ROUTERS.METAS, componentRoute: Metas, icon: '', menu: false, title: 'Metas', permission: PERMISSAO.METAS },
  // Tab bar: Início, Protocolo, Agenda (botão central), PEI e Resumos — a
  // ordem aqui é a ordem na barra. No celular a 1ª resposta é uma aba
  // dentro do PEI; no desktop ela é um item próprio do menu lateral.
  { path: CONSTANTES_ROUTERS.HOME, componentRoute: Home, icon: 'pi pi-home', menu: true, title: 'Início', permission: PERMISSAO.INICIO, larga: true },
  // pi-verified (não pi-book, o mesmo do PEI) de propósito: lado a lado
  // na tab bar, o mesmo ícone ficava ambíguo.
  { path: CONSTANTES_ROUTERS.PROTOCOLO, componentRoute: PROTOCOLO, icon: 'pi pi-verified', menu: true, title: 'Protocolo de Avaliação', permission: PERMISSAO.PROTOCOLO },
  { path: CONSTANTES_ROUTERS.PEICADASTRO, componentRoute: PEICADASTRO, icon: '', menu: false, title: 'Cadastro de PEI', permission: PERMISSAO.PEI_CADASTRO },
  { path: CONSTANTES_ROUTERS.CALENDAR, componentRoute: Schedule, icon: 'pi pi-calendar', menu: true, title: 'Agenda', permission: PERMISSAO.AGENDA, larga: true },
  { path: CONSTANTES_ROUTERS.PEI, componentRoute: PEI, icon: 'pi pi-book', menu: true, title: 'PEI', permission: PERMISSAO.PEI, larga: true },
  // Aberta pelo botão do PEI (Manual); só a coordenação.
  { path: CONSTANTES_ROUTERS.IMPORTAR_RELATORIO, componentRoute: ImportarRelatorio, icon: '', menu: false, title: 'Importar relatório', permission: PERMISSAO.PEI_BOTAO_IMPORTAR_RELATORIO },
  // Quem tem a aba do PEI vê o item no menu lateral sem precisar de outro
  // código no grupo.
  { path: CONSTANTES_ROUTERS.PRIMEIRARESPOSTA, componentRoute: PrimeiraResposta, icon: 'pi pi-check-square', menu: false, menuDesktop: true, title: 'Primeira Resposta', permission: [PERMISSAO.PRIMEIRA_RESPOSTA, PERMISSAO.PEI_SECAO_PRIMEIRA_RESPOSTA] },
  // Folha de "Relatório evolutivo de sessão": resumos assinados do mês.
  { path: CONSTANTES_ROUTERS.RESUMOS, componentRoute: Resumos, icon: 'pi pi-file-edit', menu: true, title: 'Resumos de Sessão', permission: PERMISSAO.RESUMOS },
]

const OtherRoutes = () => {

  const routes: RoutesProps[] = ROUTES;
  const { mustChangePassword } = useAuth();
  const isDesktop = useIsDesktop();
  const [menuAberto, setMenuAberto] = useState(false);
  // Largura ocupada pelo menu lateral: lida pelo conteúdo e pelos rodapés
  // fixos (Salvar), que se deslocam juntos quando ele abre.
  const larguraMenu = !isDesktop
    ? '0px'
    : menuAberto
    ? LARGURA_MENU.aberto
    : LARGURA_MENU.fechado;

  return (
    // 100dvh = altura visível de verdade (h-screen/100vh no iOS inclui a
    // barra do navegador). flex-col + main flex-1 min-h-0: o scroll do
    // LayoutDefault ocupa só o que sobra abaixo do header (mt-14). Antes
    // ele tinha h-screen inteiro empurrado 3,5rem pra baixo, então o fim
    // de toda tela (incluindo a reserva da tab bar) ficava fora da tela.
    // A reserva de espaço da tab bar fica no LayoutDefault.
    <div
      className="flex flex-col overflow-hidden bg-background h-[100dvh] w-full"
      style={{ '--menu-lateral': larguraMenu } as CSSProperties}
    >
      <Nav menuAberto={menuAberto} setMenuAberto={setMenuAberto} />
      <main className="flex-1 min-h-0 mt-14 lg:mt-0 lg:pl-[var(--menu-lateral)] duration-700">
        {/* Enquanto a troca de senha obrigatória estiver pendente, as
            páginas não são montadas: evita que telas por trás do modal
            disparem requisições que o backend vai bloquear (e encher a
            tela de toasts de erro) antes do usuário conseguir trocar a
            senha. */}
        {!mustChangePassword && (
          <Suspense fallback={<LoadingHeron />}>
            <Routes>
              {routes.map((route: RoutesProps) => (
                <Route
                  key={route.path}
                  path={route.path}
                  element={
                    <RotaPermitida permission={route.permission}>
                      <LayoutDefault larga={route.larga}>
                        <route.componentRoute />
                      </LayoutDefault>
                    </RotaPermitida>
                  }
                />
              ))}
            </Routes>
          </Suspense>
        )}
      </main>
      <MustChangePasswordModal />
    </div>
  );
};

export default OtherRoutes;
