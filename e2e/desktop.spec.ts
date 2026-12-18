import { test, expect, type Page } from './fixtures';

// Navegador de desktop (a partir de 1024px): menu lateral igual ao do
// heron-list-web no lugar da barra do topo e da tab bar, e telas em
// colunas. Abaixo disso nada muda (coberto pelos outros specs, no celular).
test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false });

// Terça-feira, 10h20.
const AGORA = new Date('2026-12-15T10:20:00');

const sessao = (id: number, date: string, hora: string, title: string, extra: any = {}) => ({
  id,
  date,
  title,
  data: { start: `${hora}:00`, end: `${hora}:50` },
  especialidade: { codigo: 'PSICO', nome: 'Psicologia' },
  localExibicao: 'Sala 2',
  modalidadeExibicao: 'Presencial',
  statusEventos: { codigo: 'confirmado', nome: 'Confirmado' },
  terapeuta: { usuarioId: 1, usuario: { nome: 'Marina Alves' } },
  paciente: { id: 1, nome: title },
  podeAbrirSessao: true,
  isAttended: false,
  ...extra,
});

const SEMANA = [
  {
    data: '2026-12-14',
    totalSessoes: 2,
    itens: [
      sessao(1, '2026-12-14', '08', 'Helena Prado', { isAttended: true }),
      sessao(2, '2026-12-14', '09', 'Caio Bastos', { statusEventos: { codigo: 'falta', nome: 'Falta' } }),
    ],
  },
  {
    data: '2026-12-15',
    totalSessoes: 2,
    itens: [
      sessao(3, '2026-12-15', '09', 'Théo Martins', { isAttended: true }),
      { id: 0, tipo: 'livre', date: '2026-12-15', start: '10:00', end: '10:50', title: 'Horário livre' },
      sessao(4, '2026-12-15', '11', 'Davi Lacerda'),
    ],
  },
  { data: '2026-12-17', totalSessoes: 1, itens: [sessao(5, '2026-12-17', '14', 'Lia Moura', { podeAbrirSessao: false })] },
];

const DE_TODOS = [
  {
    data: '2026-12-15',
    totalSessoes: 2,
    itens: [
      sessao(4, '2026-12-15', '11', 'Davi Lacerda'),
      sessao(6, '2026-12-15', '11', 'Nina Teles', {
        terapeuta: { usuarioId: 2, usuario: { nome: 'Bruno Reis' } },
      }),
    ],
  },
];

const slots = (v: string[] = []) => Array.from({ length: 10 }, (_, i) => v[i] ?? null);
const SESSAO = {
  modo: 'nova',
  resumo: '',
  evento: sessao(4, '2026-12-15', '11', 'Davi Lacerda'),
  sessao: [
    {
      key: 'p1',
      label: 'Mando',
      estimuloDiscriminativo: 'O que você quer?',
      resposta: 'Pedir o item',
      estimuloReforcadorPositivo: 'Acesso ao item',
      children: [
        {
          key: 'm1',
          label: 'Emite 2 palavras, sinais ou PECS',
          children: [
            { key: 'a1', label: 'Apontar', children: slots(['C', 'C', 'C', 'C']) },
            { key: 'a2', label: 'Pedir dá', children: slots(['DT']) },
          ],
        },
      ],
    },
  ],
  portage: [],
  vbmapp: [],
  maintenance: { manual: [], portage: [], vbmapp: [] },
};

const programa = (id: number, nome: string, meta: string) => ({
  id,
  peiIds: [id],
  programa: { id, nome },
  procedimentoEnsino: { id: 1, nome: 'Tentativa discreta' },
  estimuloDiscriminativo: 'O que você quer?',
  resposta: 'Pedir o item',
  estimuloReforcadorPositivo: 'Acesso ao item',
  metas: [{ id: `${id}-meta-0`, value: meta, status: 'aquisicao', subitems: [{ id: 'a', value: 'Apontar' }] }],
});

const abrir = async (page: Page, rota: string, { todos = false } = {}) => {
  const urls: string[] = [];
  await page.clock.setFixedTime(AGORA);
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.includes('localhost:')) return route.continue();
    const json = (b: any) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (url.includes('/evento/filtro')) {
      urls.push(url);
      const dias = url.includes('terapeutaId=') ? SEMANA : DE_TODOS;
      return json({ totalSessoes: dias.reduce((n, d) => n + d.totalSessoes, 0), dias });
    }
    if (url.includes('/terapeuta/dashboard')) {
      return json({
        totalSessoes: 5,
        taxaComparecimento: 40,
        horasAtendidas: '4h10',
        resumosPendentes: [{ id: 1, data: '14/12', horario: '08:00', pacienteNome: 'Helena Prado' }],
      });
    }
    if (url.includes('/sessao/config')) return json({ minResumoLength: 20 });
    if (url.includes('/sessao/calendario/')) return json(SESSAO);
    if (url.includes('paciente/app/dropdown')) return json({ data: [{ id: 1, nome: 'Davi Lacerda' }] });
    if (url.includes('protocolo/dropdown')) {
      return json({
        data: [
          { id: 1, nome: 'Portage', codigo: 'portage' },
          { id: 2, nome: 'VB-MAPP', codigo: 'vbmapp' },
          { id: 3, nome: 'Manual', codigo: 'pei' },
        ],
      });
    }
    if (url.includes('pei/filtro')) {
      return json({
        itens: [programa(7, 'Mando', 'Emite 2 palavras.'), programa(8, 'Imitação motora', 'Imita ações amplas.')],
        tabelaComparativa: null,
      });
    }
    return json({ data: [] });
  });
  await page.addInitScript(
    ([escopoTodos]) => {
      // '*' vira todos os códigos no fixture; sem a visão de todos, tira o
      // código dela na leitura.
      const ler = Storage.prototype.getItem;
      Storage.prototype.getItem = function (chave: string) {
        const valor = ler.call(this, chave);
        if (escopoTodos || chave !== 'auth' || !valor) return valor;
        const auth = JSON.parse(valor);
        auth.permissoes = auth.permissoes.filter((p: string) => p !== 'APP_AGENDA_ESCOPO_TODOS');
        return JSON.stringify(auth);
      };
      sessionStorage.setItem('token', 'token-teste');
      sessionStorage.setItem('expiresAt', '2026-12-16T10:20:00.000Z');
      sessionStorage.setItem(
        'auth',
        JSON.stringify({
          id: 1,
          login: 'marina.alves',
          nome: 'Marina Alves',
          permissoes: ['*'],
          perfil: { codigo: 'terapeuta' },
        })
      );
    },
    [todos]
  );
  await page.goto(rota);
  await page.waitForLoadState('networkidle');
  return urls;
};

const menu = (page: Page) => page.getByTestId('menu-lateral');

test.describe('Desktop: menu lateral', () => {
  test('substitui a tab bar; abre no mouse, empurra o conteúdo e navega', async ({ page }) => {
    await abrir(page, '/home');
    await expect(menu(page)).toBeVisible();
    await expect(page.locator('nav.rounded-full')).toHaveCount(0);
    await expect(menu(page).getByRole('link')).toHaveCount(6);

    // fechado: só ícones
    await expect(menu(page).getByText('Agenda')).toHaveCount(0);
    const saudacao = page.getByRole('heading', { name: /Marina/ });
    const antes = (await saudacao.boundingBox())!.x;

    await menu(page).hover();
    await expect(menu(page).getByText('Agenda')).toBeVisible();
    await expect.poll(async () => (await saudacao.boundingBox())!.x).toBeGreaterThan(antes + 50);

    await menu(page).getByRole('link', { name: 'Agenda' }).click();
    await expect(page).toHaveURL(/\/agenda$/);
    await expect(menu(page).getByRole('link', { name: 'Agenda' })).toHaveAttribute('aria-current', 'page');

    await page.mouse.move(1000, 500);
    await expect(menu(page).getByText('Agenda')).toHaveCount(0);
  });

  test('1ª resposta é item do menu, não aba do PEI', async ({ page }) => {
    await abrir(page, '/pei');
    await page.locator('.p-dropdown').first().click();
    await page.getByRole('option', { name: 'Davi Lacerda', exact: true }).click();
    await expect(page.getByText('Emite 2 palavras.')).toBeVisible();
    await expect(page.getByRole('radiogroup', { name: 'Seção do PEI' })).toHaveCount(0);

    await menu(page).hover();
    const item = menu(page).getByRole('link', { name: '1ª resposta' });
    await expect(item).toBeVisible();
    await item.click();
    await expect(page).toHaveURL(/\/primeira-resposta$/);
    await expect(item).toHaveAttribute('aria-current', 'page');
    // abre no paciente escolhido no PEI, sem perguntar de novo
    await expect(page.getByText('De quem você quer ver as respostas?')).toHaveCount(0);
    await expect(page.getByText('Davi Lacerda')).toBeVisible();
  });

  test('sair pede confirmação', async ({ page }) => {
    await abrir(page, '/home');
    await menu(page).getByRole('button', { name: 'Sair da conta' }).click();
    await expect(page.getByText('Deseja realmente sair da sua conta?')).toBeVisible();
    await page.getByRole('button', { name: 'Sair', exact: true }).click();
    await expect(page.locator('#username')).toBeVisible();
  });

  test('estreitar a janela volta para a tab bar', async ({ page }) => {
    await abrir(page, '/home');
    await page.setViewportSize({ width: 900, height: 900 });
    await expect(menu(page)).toHaveCount(0);
    await expect(page.locator('nav.rounded-full')).toBeVisible();
  });
});

test.describe('Desktop: telas em colunas', () => {
  test('Início: o dia à esquerda e as pendências à direita', async ({ page }) => {
    await abrir(page, '/home');
    const proxima = await page.getByText(/Próxima sessão/).boundingBox();
    const pendencias = await page.getByText('1 sessão sem resumo assinado').boundingBox();
    expect(pendencias!.x).toBeGreaterThan(proxima!.x + 400);
  });

  test('Agenda: abre na semana em grade, com detalhes ao lado', async ({ page }) => {
    const urls = await abrir(page, '/agenda');
    expect(urls.some((u) => u.includes('modo=semana'))).toBe(true);
    await expect(page.getByText('Escolha uma sessão na grade')).toBeVisible();

    await page.getByRole('button', { name: /Davi Lacerda, 11:00 às 11:50, Confirmado/ }).click();
    const detalhes = page.getByRole('complementary', { name: 'Detalhes da sessão' });
    await expect(detalhes.getByText('Terça, 15/12 · 11:00–11:50')).toBeVisible();
    await expect(detalhes.getByRole('button', { name: /Metas/ })).toBeVisible();

    // falta: sem Metas; futura bloqueada: sem Abrir sessão
    await page.getByRole('button', { name: /Caio Bastos.*Falta/ }).click();
    await expect(detalhes.getByRole('button', { name: /Metas/ })).toHaveCount(0);
    await page.getByRole('button', { name: /Lia Moura/ }).click();
    await expect(detalhes.getByRole('button', { name: 'Abrir sessão' })).toHaveCount(0);

    await page.getByRole('button', { name: /Davi Lacerda, 11:00/ }).click();
    await detalhes.getByRole('button', { name: 'Abrir sessão' }).click();
    await expect(page).toHaveURL(/\/session\/4\?data=2026-12-15/);
  });

  test('Agenda: em 1024px a semana cabe sem rolar para o lado', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    await abrir(page, '/agenda');
    const sobra = await page.locator('.barra-visivel').evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(sobra).toBeLessThanOrEqual(0);
  });

  test('Agenda: as setas mudam de semana', async ({ page }) => {
    const urls = await abrir(page, '/agenda');
    await page.getByRole('button', { name: 'Próximo período' }).click();
    await expect(page.getByText('21/12 a 27/12')).toBeVisible();
    await expect.poll(() => urls.at(-1)).toContain('data=2026-12-22');
  });

  test('Agenda de todos: abre no dia, uma coluna por terapeuta', async ({ page }) => {
    const urls = await abrir(page, '/agenda', { todos: true });
    expect(urls.every((u) => u.includes('modo=dia'))).toBe(true);
    const bruno = await page.getByRole('button', { name: /Nina Teles/ }).boundingBox();
    const marina = await page.getByRole('button', { name: /Davi Lacerda/ }).boundingBox();
    expect(bruno!.y).toBe(marina!.y);
    expect(marina!.x).toBeGreaterThan(bruno!.x + bruno!.width);
  });

  test('PEI: lista de programas com o escolhido ao lado', async ({ page }) => {
    await abrir(page, '/pei');
    await page.locator('.p-dropdown').first().click();
    await page.getByRole('option', { name: 'Davi Lacerda', exact: true }).click();
    await expect(page.getByText('Emite 2 palavras.')).toBeVisible();
    await page.getByRole('list', { name: 'Programas' }).getByRole('button', { name: /Imitação motora/ }).click();
    await expect(page.getByText('Imita ações amplas.')).toBeVisible();
    await expect(page.getByText('Emite 2 palavras.')).toHaveCount(0);
  });

  test('Sessão: resumo e assinatura ao lado das tentativas', async ({ page }) => {
    await abrir(page, '/session/4?data=2026-12-15');
    const tentativas = await page.getByText('Apontar', { exact: true }).boundingBox();
    const assinar = await page.getByRole('button', { name: /Assinar e finalizar/ }).boundingBox();
    expect(assinar!.x).toBeGreaterThan(tentativas!.x + 400);
    await page.getByRole('button', { name: 'Voltar' }).click();
  });
});

test.describe('Desktop: bottom sheet vira modal', () => {
  const centralizado = async (page: Page) => {
    const sheet = page.locator('.p-sidebar.seletor-sheet.p-sidebar-enter-done');
    await expect(sheet).toBeVisible();
    const caixa = (await sheet.boundingBox())!;
    expect(caixa.width).toBe(576);
    expect(Math.abs(caixa.x + caixa.width / 2 - 720)).toBeLessThan(2);
    expect(Math.abs(caixa.y + caixa.height / 2 - 450)).toBeLessThan(2);
    await expect(sheet.locator('.seletor-alca')).toBeHidden();
    return sheet;
  };

  test('filtro de período da Agenda; Esc fecha', async ({ page }) => {
    await abrir(page, '/agenda');
    await page.getByRole('radio', { name: 'Período' }).click();
    const sheet = await centralizado(page);
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
  });

  test('seletor de paciente', async ({ page }) => {
    await abrir(page, '/pei');
    await page.locator('.p-dropdown').first().click();
    await centralizado(page);
    await page.getByRole('option', { name: 'Davi Lacerda', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Trocar' })).toBeVisible();
  });

  test('assinatura: desenha com o mouse', async ({ page }) => {
    await abrir(page, '/session/4?data=2026-12-15');
    await page.locator('.ProseMirror').fill('Sessão tranquila, com boa evolução do paciente.');
    await page.getByRole('heading', { name: 'Sessão' }).click();
    await page.getByRole('button', { name: /Assinar e finalizar/ }).click();
    const sheet = await centralizado(page);
    await expect(sheet.getByText('Assine aqui com o mouse')).toBeVisible();
    const quadro = (await page.getByTestId('quadro-assinatura').boundingBox())!;
    await page.mouse.move(quadro.x + 60, quadro.y + 40);
    await page.mouse.down();
    await page.mouse.move(quadro.x + 300, quadro.y + 90, { steps: 8 });
    await page.mouse.up();
    await expect(sheet.getByText('Assine aqui com o mouse')).toHaveCount(0);
  });

  test('metas dentro da sessão', async ({ page }) => {
    await abrir(page, '/session/4?data=2026-12-15');
    await page.getByRole('button', { name: 'Metas' }).click();
    await centralizado(page);
  });
});
