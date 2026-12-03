import { test, expect, type Page } from './fixtures';
import { PERMISSAO } from '../src/constants/permissoes';

// O app mostra só o que o grupo de permissão do usuário libera, como a
// agenda web: tela sem código some da barra e o link direto cai na primeira
// tela permitida; botão e filtro sem código somem.

const json = (body: any) => ({
  status: 200,
  contentType: 'application/json',
  body: JSON.stringify(body),
});

const mockApi = (page: Page) =>
  page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.includes('localhost:')) return route.continue();
    if (url.includes('paciente/app/dropdown')) {
      return route.fulfill(json({ data: [{ id: 2, nome: 'Ana Souza' }] }));
    }
    if (url.includes('sessao/resumos')) {
      const sessao = (id: number) => ({
        id,
        data: '2026-11-10',
        horaInicio: '14:00',
        horaFim: '15:00',
        resumo: '<p>Sessão tranquila.</p>',
        terapeuta: 'RINELANDIA',
        assinatura: null,
      });
      return route.fulfill(
        json({
          mes: '2026-11',
          pacientes: [
            { paciente: { id: 2, nome: 'Ana Souza' }, sessoes: [sessao(1)] },
            { paciente: { id: 1, nome: 'Gabriel Luis Guido' }, sessoes: [sessao(2)] },
          ],
        })
      );
    }
    return route.fulfill(json({ data: [] }));
  });

const entrarCom = (page: Page, permissoes: string[]) => {
  const future = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
  return page.addInitScript(
    ([f, lista]) => {
      sessionStorage.setItem('token', 'token-teste');
      sessionStorage.setItem('expiresAt', f as string);
      sessionStorage.setItem(
        'auth',
        JSON.stringify({
          id: 1,
          login: 'terapeuta.teste',
          nome: 'Teste',
          permissoes: lista,
          perfil: { codigo: 'terapeuta' },
        })
      );
    },
    [future, permissoes] as const
  );
};

const barra = (page: Page) => page.locator('nav.rounded-full');

test.describe('Permissões do app', () => {
  test('a barra mostra só as telas liberadas', async ({ page }) => {
    await mockApi(page);
    await entrarCom(page, [PERMISSAO.INICIO, PERMISSAO.AGENDA]);
    await page.goto('/home');

    await expect(barra(page).getByText('Início', { exact: true })).toBeVisible();
    await expect(barra(page).getByRole('link', { name: 'Agenda' })).toBeVisible();
    for (const aba of ['Protocolo', 'PEI', 'Resumos']) {
      await expect(barra(page).getByText(aba, { exact: true })).toHaveCount(0);
    }
    await expect(barra(page).getByRole('link')).toHaveCount(2);
  });

  test('link direto de tela sem permissão vai para a primeira tela liberada', async ({ page }) => {
    await mockApi(page);
    await entrarCom(page, [PERMISSAO.INICIO, PERMISSAO.AGENDA]);
    await page.goto('/resumos');

    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByText('De quem são os resumos?')).toHaveCount(0);
  });

  test('sem nenhuma tela liberada, avisa em vez de abrir em branco', async ({ page }) => {
    await mockApi(page);
    await entrarCom(page, []);
    await page.goto('/home');

    await expect(page.getByText('Sem acesso às telas do app')).toBeVisible();
    await expect(barra(page).getByRole('link')).toHaveCount(0);
  });

  test('Resumos sem os códigos de exportar não mostra os botões de PDF', async ({ page }) => {
    await mockApi(page);
    await entrarCom(page, [
      PERMISSAO.RESUMOS,
      PERMISSAO.RESUMOS_FILTRO_SELECT_PACIENTE,
      PERMISSAO.RESUMOS_FILTRO_MES,
    ]);
    await page.goto('/resumos');
    await page.waitForLoadState('networkidle');

    await expect(page.getByText('De quem são os resumos?')).toBeVisible();
    await expect(page.locator('.p-dropdown').first()).toBeVisible();
    await expect(page.getByText(/Exportar todos/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Exportar PDF de/ })).toHaveCount(0);
  });

  // O recorte (meus pacientes, especialidade, todos) é feito no servidor
  // pelo grupo de permissão: o app só pede a lista do app.
  test('Resumos pede a lista de pacientes do app, com o escopo de resumos', async ({ page }) => {
    const listas: string[] = [];
    page.on('request', (req) => {
      if (req.url().includes('/dropdown') && req.url().includes('paciente')) {
        const url = new URL(req.url());
        listas.push(url.pathname + url.search);
      }
    });
    await mockApi(page);
    await entrarCom(page, [PERMISSAO.RESUMOS, PERMISSAO.RESUMOS_FILTRO_SELECT_PACIENTE]);
    await page.goto('/resumos');
    await page.waitForLoadState('networkidle');

    expect(listas.length).toBeGreaterThan(0);
    expect(listas.every((caminho) => caminho.endsWith('/paciente/app/dropdown?para=resumos'))).toBe(true);
  });

  test('Resumos com os códigos de exportar mostra os botões de PDF', async ({ page }) => {
    await mockApi(page);
    await entrarCom(page, [
      PERMISSAO.RESUMOS,
      PERMISSAO.RESUMOS_BOTAO_EXPORTAR_TODOS,
      PERMISSAO.RESUMOS_BOTAO_EXPORTAR_PDF,
    ]);
    await page.goto('/resumos');
    await page.waitForLoadState('networkidle');

    // Sem o código do campo paciente, o seletor não aparece.
    await expect(page.locator('.p-dropdown')).toHaveCount(0);
    await expect(page.getByText('Exportar todos (2 pacientes)')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Exportar PDF de Ana Souza' })).toBeVisible();
  });

  test('Agenda mostra só as opções de período liberadas', async ({ page }) => {
    await mockApi(page);
    await entrarCom(page, [
      PERMISSAO.AGENDA,
      PERMISSAO.AGENDA_FILTRO_PERIODO_HOJE,
      PERMISSAO.AGENDA_FILTRO_PERIODO_SEMANA,
    ]);
    await page.goto('/agenda');

    const periodo = page.getByRole('radiogroup', { name: 'Período da agenda' });
    await expect(periodo.getByRole('radio', { name: 'Hoje' })).toBeVisible();
    await expect(periodo.getByRole('radio', { name: 'Semana' })).toBeVisible();
    await expect(periodo.getByRole('radio', { name: 'Mês' })).toHaveCount(0);
    await expect(periodo.getByRole('radio', { name: 'Período' })).toHaveCount(0);
    // Sem o código, a tira de dias da semana não aparece.
    await expect(page.getByRole('button', { name: /^SEG \d/ })).toHaveCount(0);
  });

  test('Agenda com o código da tira de dias mostra os dias da semana', async ({ page }) => {
    await mockApi(page);
    await entrarCom(page, [
      PERMISSAO.AGENDA,
      PERMISSAO.AGENDA_FILTRO_PERIODO_HOJE,
      PERMISSAO.AGENDA_FILTRO_DIA_SEMANA,
    ]);
    await page.goto('/agenda');

    await expect(page.getByRole('button', { name: /^SEG \d/ })).toBeVisible();
  });
});
