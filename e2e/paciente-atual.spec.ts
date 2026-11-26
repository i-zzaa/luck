import { test, expect, type Page } from '@playwright/test';

// Direção A: as abas continuam (Protocolo, PEI, Resumos), cada uma com o
// seu seletor de paciente, mas a escolha vale para as outras abas. A
// 1ª resposta virou uma aba dentro do PEI.

const json = (body: any) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });

const mockApi = (page: Page, chamadas: string[] = []) =>
  page.route('**/*', (route) => {
    const req = route.request();
    const url = req.url();
    if (url.includes('localhost:')) return route.continue();
    chamadas.push(url);
    if (url.includes('paciente/dropdown')) {
      return route.fulfill(
        json({ data: [{ id: 1, nome: 'Gabriel Luis Guido' }, { id: 2, nome: 'Ana Souza' }] })
      );
    }
    if (url.includes('protocolo/dropdown')) {
      return route.fulfill(
        json({
          data: [
            { id: 1, nome: 'Portage', codigo: 'portage' },
            { id: 2, nome: 'VB-MAPP', codigo: 'vbmapp' },
            { id: 3, nome: 'Manual', codigo: 'pei' },
          ],
        })
      );
    }
    if (url.includes('pei/filtro')) {
      return route.fulfill(
        json({
          itens: [
            {
              id: 1,
              peiIds: [1],
              programa: { id: 7, nome: 'Mando' },
              procedimentoEnsino: { id: 1, nome: 'Tentativa discreta' },
              metas: [],
            },
          ],
          tabelaComparativa: null,
        })
      );
    }
    if (url.includes('sessao/atividade/2')) return route.fulfill(json([]));
    if (url.includes('sessao/resumos')) {
      const sessao = (id: number) => ({
        id,
        data: '2026-11-10',
        horaInicio: '14:00',
        horaFim: '15:00',
        resumo: '<p>Sessão tranquila, atingiu a meta de mando.</p>',
        terapeuta: 'RINELANDIA',
        assinatura: null,
      });
      const ana = { paciente: { id: 2, nome: 'Ana Souza' }, sessoes: [sessao(1)] };
      const gabriel = { paciente: { id: 1, nome: 'Gabriel Luis Guido' }, sessoes: [sessao(2)] };
      const pacientes = url.includes('pacienteId=2') ? [ana] : [ana, gabriel];
      // responseSuccess sem mensagem manda os dados direto, sem { data }.
      return route.fulfill(json({ mes: '2026-11', pacientes }));
    }
    return route.fulfill(json({ data: [] }));
  });

const authInit = (page: Page) => {
  const future = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
  return page.addInitScript(([f]) => {
    sessionStorage.setItem('token', 'token-teste');
    sessionStorage.setItem('expiresAt', f as string);
    sessionStorage.setItem(
      'auth',
      JSON.stringify({
        id: 1,
        login: 'terapeuta.teste',
        nome: 'Teste',
        permissoes: ['PEI_FILTRO_BOTAO_CADASTRAR', 'PEI_FILTRO_SELECT_PROTOCOLO'],
        perfil: { codigo: 'developer' },
      })
    );
  }, [future]);
};

test.describe('Paciente lembrado entre as abas', () => {
  test('escolhido no PEI, já aparece no Protocolo; 1ª resposta é aba do PEI', async ({ page }) => {
    const chamadas: string[] = [];
    await mockApi(page, chamadas);
    await authInit(page);

    await page.goto('/pei');
    await page.waitForLoadState('networkidle');
    await expect(page.getByText('De quem é o PEI?')).toBeVisible();
    await page.locator('.p-dropdown').first().click();
    await page.getByRole('option', { name: 'Ana Souza', exact: true }).click();

    const secao = page.getByRole('radiogroup', { name: 'Seção do PEI' });
    await expect(secao.getByRole('radio', { name: 'Programas' })).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByRole('radiogroup', { name: 'Protocolo' })).toBeVisible();

    // 1ª resposta: sem seletor próprio, carrega o paciente do PEI
    await secao.getByRole('radio', { name: '1ª resposta' }).click();
    await expect(page.getByRole('radiogroup', { name: 'Protocolo' })).toHaveCount(0);
    await expect(page.getByText('De quem você quer ver as respostas?')).toHaveCount(0);
    await expect.poll(() => chamadas.some((u) => u.includes('sessao/atividade/2'))).toBe(true);

    // Troca de aba pela tab bar: o Protocolo abre na Ana, sem perguntar
    await page.locator('nav.rounded-full').getByText('Protocolo', { exact: true }).click();
    await expect(page).toHaveURL(/\/protocolo-av$/);
    await expect(page.getByText('Quem você vai avaliar?')).toHaveCount(0);
    await expect(page.getByText('Ana Souza')).toBeVisible();

    // E de volta ao PEI, continua nela (abre no Manual)
    await page.locator('nav.rounded-full').getByText('PEI', { exact: true }).click();
    await expect(page.getByText('De quem é o PEI?')).toHaveCount(0);
    await expect(page.getByText('Ana Souza')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Mando/ })).toBeVisible();
  });

  test('Resumos: mesmo seletor; sem paciente mostra todos, com paciente lembrado abre nele', async ({
    page,
  }) => {
    const chamadas: string[] = [];
    await mockApi(page, chamadas);
    await authInit(page);

    await page.goto('/resumos');
    await page.waitForLoadState('networkidle');
    await expect(page.getByText('De quem são os resumos?')).toBeVisible();
    await expect(page.getByText('Exportar todos (2 pacientes)')).toBeVisible();

    await page.locator('.p-dropdown').first().click();
    await page.getByRole('option', { name: 'Ana Souza', exact: true }).click();
    await expect(page.getByText('De quem são os resumos?')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Trocar' })).toBeVisible();
    await expect.poll(() => chamadas.some((u) => u.includes('pacienteId=2'))).toBe(true);

    // Lembrado: o PEI já abre na Ana
    await page.locator('nav.rounded-full').getByText('PEI', { exact: true }).click();
    await expect(page.getByText('De quem é o PEI?')).toHaveCount(0);
    await expect(page.getByText('Ana Souza').first()).toBeVisible();

    // E de volta ao Resumos, "Trocar" > "Ver todos" volta para o mês inteiro
    await page.locator('nav.rounded-full').getByText('Resumos', { exact: true }).click();
    await page.getByRole('button', { name: 'Trocar' }).click();
    await page.getByRole('button', { name: 'Ver todos' }).click();
    await expect(page.getByText('De quem são os resumos?')).toBeVisible();
    await expect(page.getByText('Exportar todos (2 pacientes)')).toBeVisible();
  });

  test('Resumos: mês escolhido num bottom sheet, sem o popup nativo', async ({ page }) => {
    const chamadas: string[] = [];
    await mockApi(page, chamadas);
    await authInit(page);
    await page.goto('/resumos');
    await page.waitForLoadState('networkidle');

    await expect(page.locator('input[type="month"]')).toHaveCount(0);
    const agora = new Date();
    const anterior = new Date(agora.getFullYear(), agora.getMonth() - 1, 1);
    const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

    await page.getByRole('button', { name: /de \d{4}$/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Mês' });
    await expect(sheet).toBeVisible();
    // Mês seguinte ao atual não dá para escolher (se estiver no mesmo ano)
    if (agora.getMonth() < 11) {
      const seguinte = new Date(agora.getFullYear(), agora.getMonth() + 1, 1);
      const nome = seguinte.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
      await expect(sheet.getByRole('button', { name: new RegExp(nome, 'i') })).toBeDisabled();
    }
    if (anterior.getFullYear() < agora.getFullYear()) {
      await sheet.getByRole('button', { name: 'Ano anterior' }).click();
    }
    const nomeAnterior = anterior.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    await sheet.getByRole('button', { name: new RegExp(nomeAnterior, 'i') }).click();
    await expect(sheet).toBeHidden();
    await expect.poll(() => chamadas.some((u) => u.includes(`mes=${ym(anterior)}`))).toBe(true);
  });
});
