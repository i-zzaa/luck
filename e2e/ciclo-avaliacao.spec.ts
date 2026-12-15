import { test, expect, type Page } from './fixtures';

// Ciclo de avaliação do paciente (components/filtroCiclo): filtro junto do
// paciente no Protocolo e no PEI, sempre aberto no ciclo aberto. Ciclo
// concluído é só leitura; abrir um novo pede confirmação e conclui o atual.

const CICLOS = [
  {
    id: 12,
    numero: 2,
    inicio: '2026-06-12',
    fim: null,
    aberto: true,
    editavel: true,
    reavaliacaoEm: '2026-12-12',
    diasParaReavaliacao: 9,
  },
  {
    id: 11,
    numero: 1,
    inicio: '2025-12-10',
    fim: '2026-06-12',
    aberto: false,
    editavel: false,
    reavaliacaoEm: null,
    diasParaReavaliacao: null,
  },
];

const CICLOS_DEPOIS = [
  {
    id: 13,
    numero: 3,
    inicio: '2026-12-03',
    fim: null,
    aberto: true,
    editavel: true,
    reavaliacaoEm: '2027-06-03',
    diasParaReavaliacao: 182,
  },
  { ...CICLOS[0], fim: '2026-12-03', aberto: false, editavel: false, reavaliacaoEm: null, diasParaReavaliacao: null },
  CICLOS[1],
];

const PORTAGE = {
  Socialização: {
    '0 a 1': [
      { id: 1, nome: 'Sorri em resposta à atenção do adulto', selected: '1' },
      { id: 2, nome: 'Vocaliza em resposta à atenção', selected: null },
    ],
  },
  Cognição: { '0 a 1': [{ id: 3, nome: 'Remove um pano do rosto', selected: '0.5' }] },
};

type Chamada = { metodo: string; caminho: string; corpo: any };

const mockApi = (page: Page, chamadas: Chamada[]) =>
  page.route('**/*', (route) => {
    const req = route.request();
    const url = req.url();
    if (url.includes('localhost:')) return route.continue();
    const caminho = new URL(url).pathname;
    const corpo = req.method() === 'GET' ? null : req.postDataJSON();
    chamadas.push({ metodo: req.method(), caminho, corpo });
    const json = (body: any) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });

    if (caminho.endsWith('ciclo-avaliacao/1/novo')) return json(CICLOS_DEPOIS);
    if (caminho.endsWith('ciclo-avaliacao/1/inicio')) {
      return json([
        { ...CICLOS[0], inicio: corpo.inicio, reavaliacaoEm: '2027-01-20', diasParaReavaliacao: 60 },
        CICLOS[1],
      ]);
    }
    if (caminho.endsWith('ciclo-avaliacao/1')) return json(CICLOS);
    if (url.includes('paciente/app/dropdown')) return json({ data: [{ id: 1, nome: 'Gabriel Luis Guido' }] });
    if (url.includes('protocolo/dropdown')) {
      return json({
        data: [
          { id: 1, nome: 'Portage', codigo: 'portage' },
          { id: 2, nome: 'VB-MAPP', codigo: 'vbmapp' },
          { id: 3, nome: 'Manual', codigo: 'pei' },
        ],
      });
    }
    if (url.includes('protocolo/filtro')) return json({ portage: PORTAGE });
    if (url.includes('pei/filtro')) {
      return json({
        itens: [
          {
            id: 1,
            peiIds: [1],
            programa: { id: 1, nome: 'Comportamental' },
            metas: [{ id: '1-meta-0', value: 'Fica sentado à mesa', subitems: [] }],
          },
        ],
        tabelaComparativa: null,
      });
    }
    return json({ data: [] });
  });

const authInit = (page: Page) => {
  const future = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
  return page.addInitScript(([f]) => {
    sessionStorage.setItem('token', 'token-teste');
    sessionStorage.setItem('expiresAt', f as string);
    sessionStorage.setItem('pacienteAtual', JSON.stringify({ id: 1, nome: 'Gabriel Luis Guido' }));
    sessionStorage.setItem(
      'auth',
      JSON.stringify({
        id: 1,
        login: 'terapeuta.teste',
        nome: 'Teste',
        permissoes: ['*'],
        perfil: { codigo: 'developer' },
      })
    );
  }, [future]);
};

const filtroCiclo = (page: Page) => page.getByRole('button', { name: /Ciclo de avaliação/ });

test.describe('Ciclo de avaliação', () => {
  test('Protocolo abre no ciclo aberto; ciclo concluído é só leitura', async ({ page }) => {
    const chamadas: Chamada[] = [];
    await mockApi(page, chamadas);
    await authInit(page);
    await page.goto('/protocolo-av');

    await expect(filtroCiclo(page)).toContainText('Ciclo 2');
    await expect(filtroCiclo(page)).toContainText('Aberto');
    await expect(filtroCiclo(page)).toContainText('Reavaliação em 9 dias (12/12/2026)');

    await page.getByRole('radiogroup', { name: 'Protocolo' }).getByRole('radio', { name: 'Portage' }).click();
    // sempre manda o ciclo aberto na busca
    await expect
      .poll(() => chamadas.filter((c) => c.caminho.endsWith('protocolo/filtro')).pop()?.corpo)
      .toMatchObject({ cicloId: 12, protocoloId: 1 });

    await filtroCiclo(page).click();
    const sheet = page.getByRole('dialog', { name: 'Ciclos de avaliação' });
    await expect(sheet).toContainText('Ao abrir um novo ciclo, o ciclo 2 deixa de ser editável.');
    await sheet.getByRole('radio', { name: /Ciclo 1/ }).click();

    await expect(filtroCiclo(page)).toContainText('Somente leitura');
    await expect(page.getByText('Ciclo 1 concluído em 12/06/2026. Só para consulta')).toBeVisible();
    await expect
      .poll(() => chamadas.filter((c) => c.caminho.endsWith('protocolo/filtro')).pop()?.corpo?.cicloId)
      .toBe(11);

    // respostas travadas
    await page.getByRole('button', { name: /0 a 1 ano/ }).first().click();
    await expect(page.getByRole('radiogroup', { name: /Resposta: Sorri/ })).toHaveAttribute('aria-disabled', 'true');

    await page.getByRole('button', { name: 'Ir para o ciclo 2 (aberto)' }).click();
    await expect(filtroCiclo(page)).toContainText('Aberto');
  });

  test('abrir novo ciclo avisa que o atual deixa de ser editável', async ({ page }) => {
    const chamadas: Chamada[] = [];
    await mockApi(page, chamadas);
    await authInit(page);
    await page.goto('/protocolo-av');

    await filtroCiclo(page).click();
    await page.getByRole('button', { name: 'Abrir novo ciclo' }).click();

    const confirmar = page.getByRole('dialog', { name: 'Abrir o ciclo 3?' });
    await expect(confirmar).toContainText('O ciclo 2 será concluído hoje e não poderá mais ser editado');
    await confirmar.getByRole('button', { name: 'Abrir ciclo 3' }).click();

    await expect(filtroCiclo(page)).toContainText('Ciclo 3');
    await expect(filtroCiclo(page)).toContainText('Aberto');
    const novo = chamadas.find((c) => c.caminho.endsWith('ciclo-avaliacao/1/novo'));
    expect(novo?.metodo).toBe('POST');
    expect(novo?.corpo).toEqual({ cicloAtualId: 12 });
  });

  test('ajustar a data da avaliação recalcula a reavaliação', async ({ page }) => {
    const chamadas: Chamada[] = [];
    await page.clock.setFixedTime(new Date('2026-12-15T12:00:00'));
    await mockApi(page, chamadas);
    await authInit(page);
    await page.goto('/pei');

    await filtroCiclo(page).click();
    await page.getByRole('button', { name: 'Ajustar data da avaliação' }).click();

    const sheet = page.getByRole('dialog', { name: 'Data da avaliação' });
    await expect(sheet.getByRole('button', { name: 'Salvar data' })).toBeDisabled();
    // não passa do fim do ciclo anterior (12/06/2026)
    await expect(sheet.getByRole('button', { name: 'Mês anterior' })).toBeDisabled();
    await expect(sheet.getByRole('button', { name: '11 de junho' })).toBeDisabled();

    await sheet.getByRole('button', { name: 'Próximo mês' }).click();
    await sheet.getByRole('button', { name: '20 de julho' }).click();
    await expect(sheet.getByRole('status')).toContainText('Reavaliação prevista para 20/01/2027');
    await page.screenshot({ path: 'test-results/ajustar-data.png' });
    await sheet.getByRole('button', { name: 'Salvar data' }).click();

    await expect(filtroCiclo(page)).toContainText('Reavaliação prevista para 20/01/2027');
    const ajuste = chamadas.find((c) => c.caminho.endsWith('ciclo-avaliacao/1/inicio'));
    expect(ajuste?.metodo).toBe('PUT');
    expect(ajuste?.corpo).toEqual({ cicloId: 12, inicio: '2026-07-20' });
  });

  test('PEI usa o mesmo filtro e esconde cadastro e edição no ciclo concluído', async ({ page }) => {
    const chamadas: Chamada[] = [];
    await mockApi(page, chamadas);
    await authInit(page);
    await page.goto('/pei');

    await expect(filtroCiclo(page)).toContainText('Ciclo 2');
    await expect(page.getByRole('button', { name: 'Novo programa' })).toBeVisible();

    await filtroCiclo(page).click();
    await page.getByRole('dialog', { name: 'Ciclos de avaliação' }).getByRole('radio', { name: /Ciclo 1/ }).click();

    await expect(page.getByText('Ciclo 1 concluído em 12/06/2026. Só para consulta')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Novo programa' })).toHaveCount(0);
    await expect
      .poll(() => chamadas.filter((c) => c.caminho.endsWith('pei/filtro')).pop()?.corpo?.cicloId)
      .toBe(11);
  });
});
