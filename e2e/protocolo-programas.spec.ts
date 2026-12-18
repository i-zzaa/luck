import { test, expect, type Page } from './fixtures';

// Protocolo de Avaliação mostra os programas do PEI de cada protocolo
// (foms/protocolo/ProgramasDoPei.tsx), editáveis ali: o relatório importado
// aparece inteiro junto com a avaliação. Dados inventados.

const programa = (id: number, nome: string, protocolo: string, meta: string) => ({
  id,
  peiIds: [id],
  protocolo,
  paciente: { id: 1, nome: 'Helena Duarte Prado' },
  programa: { id, nome },
  procedimentoEnsino: { id: 1, nome: 'Tentativa discreta' },
  estimuloDiscriminativo: 'Ver a bola',
  resposta: 'Falar bola',
  estimuloReforcadorPositivo: 'Ganhar a bola',
  metas: [{ id: `${id}-meta-0`, value: meta, status: 'aquisicao', subitems: [] }],
});

const PEI = [
  programa(18, 'Mando', 'vbmapp', 'Pedir bola'),
  programa(2, 'Lúdico', 'manual', 'Brincar de faz de conta'),
];

const preparar = async (page: Page) => {
  const salvos: any[] = [];
  await page.route('**/*', (route) => {
    const req = route.request();
    const url = req.url();
    if (url.includes('localhost:')) return route.continue();
    const caminho = new URL(url).pathname;
    const json = (body: any) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    if (req.method() === 'PUT' && caminho.endsWith('/pei')) {
      salvos.push(req.postDataJSON());
      return json({});
    }
    if (caminho.endsWith('ciclo-avaliacao/1')) {
      return json([
        { id: 12, numero: 1, inicio: '2026-06-12', fim: null, aberto: true, editavel: true },
      ]);
    }
    if (url.includes('paciente/app/dropdown')) {
      return json({ data: [{ id: 1, nome: 'Helena Duarte Prado' }] });
    }
    if (url.includes('protocolo/dropdown')) {
      return json({
        data: [
          { id: 1, nome: 'Portage', codigo: 'portage' },
          { id: 2, nome: 'VB-MAPP', codigo: 'vbmapp' },
          { id: 3, nome: 'Manual', codigo: 'pei' },
        ],
      });
    }
    if (url.includes('programa/3/dropdown')) {
      return json({ data: PEI.map((p) => p.programa) });
    }
    if (url.includes('procedimento-ensino/dropdown')) {
      return json({ data: [{ id: 1, nome: 'Tentativa discreta' }] });
    }
    if (url.includes('pei/filtro')) return json({ itens: PEI, tabelaComparativa: null });
    if (url.includes('protocolo/filtro')) return json({ data: {}, portage: {} });
    return json({ data: [] });
  });
  await page.addInitScript(() => {
    sessionStorage.setItem('token', 'token-teste');
    sessionStorage.setItem('expiresAt', new Date(Date.now() + 864e5).toISOString());
    sessionStorage.setItem('pacienteAtual', JSON.stringify({ id: 1, nome: 'Helena Duarte Prado' }));
    sessionStorage.setItem(
      'auth',
      JSON.stringify({
        id: 1,
        login: 'teste',
        nome: 'Teste',
        permissoes: ['*'],
        perfil: { codigo: 'terapeuta' },
      })
    );
  });
  return salvos;
};

const protocolo = (page: Page) => page.getByRole('radiogroup', { name: 'Protocolo' });
const programas = (page: Page) => page.getByRole('region', { name: 'Programas do PEI' });

test.describe('Protocolo de Avaliação: programas do PEI', () => {
  test('cada protocolo mostra os programas dele, como no relatório', async ({ page }) => {
    await preparar(page);
    await page.goto('/protocolo-av');

    await protocolo(page).getByRole('radio', { name: 'VB-MAPP' }).click();
    await expect(programas(page)).toContainText('PROGRAMAS DO PEI · 1');
    await page.getByRole('button', { name: 'Abrir Mando' }).click();
    await expect(programas(page)).toContainText('Pedir bola');
    await expect(programas(page)).toContainText('Ver a bola');
    await expect(programas(page)).not.toContainText('Lúdico');

    await protocolo(page).getByRole('radio', { name: 'Manual' }).click();
    await expect(programas(page)).toContainText('Lúdico');
    await expect(programas(page)).not.toContainText('Mando');
    await expect(page.getByRole('heading', { name: 'NOVO PROGRAMA' })).toBeVisible();

    // Portage sem programa escrito: só a avaliação.
    await protocolo(page).getByRole('radio', { name: 'Portage' }).click();
    await expect(programas(page)).toHaveCount(0);
  });

  test('editar a meta no Protocolo salva e volta para a mesma aba', async ({ page }) => {
    const salvos = await preparar(page);
    await page.goto('/protocolo-av');
    await protocolo(page).getByRole('radio', { name: 'VB-MAPP' }).click();

    await page.getByRole('button', { name: 'Mais ações de Mando' }).click();
    await page.getByRole('menuitem', { name: 'Editar programa' }).click();
    const meta = page.getByRole('textbox', { name: 'Descrição' });
    await expect(meta).toHaveValue('Pedir bola');
    await meta.fill('Pedir carro');
    await page.getByRole('button', { name: 'Salvar' }).click();

    await expect.poll(() => salvos.length).toBe(1);
    expect(salvos[0].metas[0].value).toBe('Pedir carro');
    await expect(protocolo(page).getByRole('radio', { name: 'VB-MAPP' })).toHaveAttribute(
      'aria-checked',
      'true'
    );
    await expect(programas(page)).toBeVisible();
  });
});
