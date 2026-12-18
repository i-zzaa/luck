import { test, expect, type Page } from './fixtures';

// Tela PEI (pages/PEI.tsx): paciente + seletor de protocolo no topo (sem
// o Filter), Relatório de Evolução num bottom sheet, programas em cards
// com SD/Resposta/SR+ em colunas, e excluir confirmado num sheet.

const MANUAL = [
  {
    id: 10,
    peiIds: [10, 11],
    programa: { id: 7, nome: 'Mando' },
    procedimentoEnsino: { id: 1, nome: 'Tentativa discreta' },
    estimuloDiscriminativo: 'O que você quer?',
    resposta: 'Pedir o item desejado',
    estimuloReforcadorPositivo: 'Acesso ao item',
    metas: [
      {
        id: '7-meta-0',
        value: 'Emite 2 palavras, sinais ou PECS.',
        status: 'aquisicao',
        atingidaNasSessoes: true, // 3 sessões a 100%
        observacao: 'Melhor com objetos reais.',
        subitems: [
          { id: 'a', value: 'Apontar' },
          { id: 'b', value: 'Pedir dá' },
        ],
      },
      {
        id: '7-meta-1',
        value: 'Faz pedidos com gesto ou figura.',
        status: 'atingida',
        conclusao: 'Atingida sem dica.',
        subitems: [{ id: 'c', value: 'Entregar figura (PECS)' }],
      },
    ],
  },
  {
    id: 12,
    peiIds: [12],
    programa: { id: 8, nome: 'Imitação motora' },
    procedimentoEnsino: { id: 1, nome: 'Tentativa discreta' },
    estimuloDiscriminativo: 'Faz assim',
    resposta: 'Imitar',
    estimuloReforcadorPositivo: 'Elogio',
    metas: [{ id: '8-meta-0', value: 'Imita ações motoras grossas.', status: 'manutencao', subitems: [] }],
  },
  // Gravado no Manual, mas Tato é do VB-MAPP: aparece só na aba VB-MAPP.
  // Veio do relatório em PDF sem cabeçalho.
  {
    id: 20,
    peiIds: [20],
    protocolo: 'vbmapp',
    programa: { id: 26, nome: 'Tato' },
    procedimentoEnsino: null,
    estimuloDiscriminativo: '',
    resposta: '',
    estimuloReforcadorPositivo: '',
    metas: [{ id: '26-meta-0', value: 'Nomeia 10 ações em figuras.', status: null, subitems: [] }],
  },
];

const TABELA_PORTAGE = {
  avaliacoes: [
    {
      tipo: 'primeira',
      titulo: 'Primeira avaliação',
      data: '2026-08-01',
      faixasEtarias: ['0 a 1'],
      categorias: [
        { nome: 'Socialização', valores: [{ faixa: '0 a 1', percentual: 50, classificacao: 'medio' }] },
        { nome: 'Cognição', valores: [{ faixa: '0 a 1', percentual: 60, classificacao: 'medio' }] },
      ],
    },
    {
      tipo: 'atual',
      titulo: 'Avaliação atual',
      data: '2026-09-20',
      faixasEtarias: ['0 a 1'],
      categorias: [
        { nome: 'Socialização', valores: [{ faixa: '0 a 1', percentual: 88, classificacao: 'alto' }] },
        { nome: 'Cognição', valores: [{ faixa: '0 a 1', percentual: 50, classificacao: 'medio' }] },
      ],
    },
  ],
};

const PORTAGE = [
  {
    id: 20,
    programa: { id: 1, nome: 'Socialização' },
    metas: [
      {
        id: 'p1',
        value: 'Imita um adulto num jogo simples',
        status: 'aquisicao',
        selected: '0.5',
        atingidaNasSessoes: true,
        faixaEtaria: '1 a 2',
        procedimentoEnsino: { nome: 'Modelagem' },
        estimuloDiscriminativo: 'Vamos brincar?',
        observacao: 'Prefere jogos com bola.',
        // o backend só manda os pendentes no Portage
        subitems: [{ id: '0-meta-5-sub-item-0', value: 'Bater palmas', selected: '0' }],
      },
    ],
  },
];

// VB-MAPP: o backend manda todos os subitens, inclusive os atingidos.
const VBMAPP = [
  {
    id: 30,
    programa: { id: 2, nome: 'Tato' },
    procedimentoEnsino: { id: 1, nome: 'Tentativa discreta' },
    estimuloDiscriminativo: 'O que é isso?',
    resposta: '',
    estimuloReforcadorPositivo: 'Elogio',
    metas: [
      {
        id: 6,
        value: 'Emite 2 tatos com dica ecóica',
        observacao: 'Responde melhor de manhã.',
        status: 'aquisicao',
        selected: '0',
        subitems: [
          { id: '1-meta-6-sub-item-0', value: 'Bola', selected: '0.5' },
          { id: '1-meta-6-sub-item-1', value: 'Carro', selected: '1' },
          { id: '1-meta-6-sub-item-2', value: 'Copo', selected: null },
        ],
      },
      { id: 7, value: 'Emite tatos para 4 itens', status: 'aquisicao', selected: '0', subitems: null },
      { id: 8, value: 'Meta nunca avaliada', status: null, selected: '', subitems: null },
    ],
  },
];

const mockApi = (page: Page, excluidos: any[]) =>
  page.route('**/*', (route) => {
    const req = route.request();
    const url = req.url();
    if (url.includes('localhost:')) return route.continue();
    const json = (body: any) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });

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
    if (url.includes('pei/filtro')) {
      const b = req.postDataJSON() || {};
      if (b.protocoloId?.id === 1) return json({ itens: PORTAGE, tabelaComparativa: TABELA_PORTAGE });
      if (b.protocoloId?.id === 2) return json({ itens: VBMAPP, tabelaComparativa: null });
      return json({
        itens: excluidos.length ? MANUAL.slice(1) : MANUAL,
        tabelaComparativa: null,
      });
    }
    if (req.method() === 'DELETE' && /\/pei$/.test(new URL(url).pathname)) {
      excluidos.push(req.postDataJSON());
      return json(MANUAL.slice(1));
    }
    return json({ data: [] });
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
        permissoes: ['*'],
        perfil: { codigo: 'developer' },
      })
    );
  }, [future]);
};

const abrir = async (page: Page, excluidos: any[] = []) => {
  await mockApi(page, excluidos);
  await authInit(page);
  await page.goto('/pei');
  await page.waitForLoadState('networkidle');
  await expect(page.getByText('De quem é o PEI?')).toBeVisible();
  await page.locator('.p-dropdown').first().click();
  await page.getByRole('option', { name: 'Gabriel Luis Guido', exact: true }).click();
};

test.describe('PEI', () => {
  test('Manual: programas em cards, colunas SD/Resposta/SR+ e excluir com confirmação', async ({
    page,
  }) => {
    const erros: string[] = [];
    page.on('pageerror', (e) => erros.push(e.message));
    const excluidos: any[] = [];
    await abrir(page, excluidos);

    // abre direto no Manual, sem precisar escolher o protocolo
    await expect(
      page.getByRole('radiogroup', { name: 'Protocolo' }).getByRole('radio', { name: 'Manual' })
    ).toHaveAttribute('aria-checked', 'true');

    await expect(page.getByText('PROGRAMAS · 2')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Novo programa' })).toBeVisible();
    const mando = page.getByRole('button', { name: /^Mando/ }).first();
    await expect(mando).toContainText('Tentativa discreta · 2 metas, 2 atingidas');

    await mando.click();
    await expect(page.getByTitle('Estímulo discriminativo')).toContainText('O que você quer?');
    await expect(page.getByTitle('Estímulo reforçador positivo')).toContainText('Acesso ao item');
    await expect(page.getByText('META 2')).toBeVisible();
    // 3 sessões a 100% mostram "Atingida" no lugar do status gravado
    await expect(page.getByText('Atingida', { exact: true })).toHaveCount(2);
    await expect(page.getByText('Em aquisição', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Observação:')).toBeVisible();
    await expect(page.getByText('Entregar figura (PECS)')).toBeVisible();

    // relatório num sheet
    await page.getByRole('button', { name: /Relatório de Evolução/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Relatório de Evolução' });
    await expect(sheet.getByRole('button', { name: 'Gerar PDF' })).toBeVisible();
    await sheet.getByRole('button', { name: 'Fechar' }).first().click();
    await expect(sheet).toHaveCount(0);

    // excluir: menu ⋯ → sheet → confirma
    await page.getByRole('button', { name: 'Mais ações de Mando' }).click();
    await page.getByRole('menuitem', { name: 'Excluir programa' }).click();
    const confirma = page.getByRole('dialog', { name: 'Excluir “Mando”?' });
    await confirma.getByRole('button', { name: 'Excluir programa' }).click();

    await expect.poll(() => excluidos.length).toBe(1);
    expect(excluidos[0]).toEqual({ peiIds: [10, 11], pacienteId: 1 });
    await expect(page.getByText('PROGRAMAS · 1')).toBeVisible();

    expect(erros).toEqual([]);
  });

  test('Portage: o que está em aquisição, sem gráfico, com atalho pra avaliar', async ({
    page,
  }) => {
    await abrir(page);
    await page.getByRole('radiogroup', { name: 'Protocolo' }).getByRole('radio', { name: 'Portage' }).click();

    // em aquisição primeiro: o gráfico fica só no Relatório de Evolução em PDF
    await expect(page.getByText('EM AQUISIÇÃO · 1')).toBeVisible();
    await expect(page.getByText('Resultado do Portage')).toHaveCount(0);
    await expect(page.getByText('50% → 88%')).toHaveCount(0);
    // o relatório é um só por paciente: fica só no Manual
    await expect(page.getByRole('button', { name: /Relatório de Evolução/ })).toHaveCount(0);

    // em aquisição, agrupado por área · faixa, com a última resposta
    await expect(page.getByText('EM AQUISIÇÃO · 1')).toBeVisible();
    await expect(page.getByText('Socialização · 1 a 2 anos')).toBeVisible();
    await expect(page.getByText('Imita um adulto num jogo simples')).toBeVisible();
    // a resposta da avaliação não aparece
    await expect(page.getByText(/^(Às vezes|Não|Não avaliado)$/)).toHaveCount(0);
    // numerada como no Manual, com "Atingida" ao lado (3 sessões a 100%)
    await expect(page.getByText('META 1', { exact: true })).toBeVisible();
    await expect(page.getByText('Atingida', { exact: true })).toBeVisible();
    await expect(page.getByTestId('subitem-pendente')).toHaveText(['Bater palmas']);
    await expect(page.getByText('Observação: Prefere jogos com bola.')).toBeVisible();
    // procedimento/estímulos da meta, só os preenchidos
    await expect(page.getByText('Modelagem')).toBeVisible();
    await expect(page.getByTitle('Estímulo discriminativo')).toContainText('Vamos brincar?');
    await expect(page.getByTitle('Estímulo reforçador positivo')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Novo programa' })).toHaveCount(0);

    // "Avaliar" abre o Protocolo de Avaliação no mesmo paciente e protocolo
    await page.getByRole('button', { name: 'Avaliar' }).click();
    await expect(page).toHaveURL(/\/protocolo-av$/);
    await expect(
      page.getByRole('radiogroup', { name: 'Protocolo' }).getByRole('radio', { name: 'Portage' })
    ).toHaveAttribute('aria-checked', 'true');
  });

  test('VB-MAPP: mostra os subitens ainda não atingidos embaixo da meta', async ({ page }) => {
    await abrir(page);
    await page.getByRole('radiogroup', { name: 'Protocolo' }).getByRole('radio', { name: 'VB-MAPP' }).click();

    await expect(page.getByText('EM AQUISIÇÃO · 2')).toBeVisible();
    // o gráfico fica só nos relatórios
    await expect(page.getByText('Resultado do VB-MAPP')).toHaveCount(0);
    // numeradas dentro do programa, como no Manual
    await expect(page.getByText('META 1', { exact: true })).toBeVisible();
    await expect(page.getByText('META 2', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /Relatório de Evolução/ })).toHaveCount(0);
    await expect(page.getByTestId('subitem-pendente')).toHaveText(['Bola']);
    // Tato tem metas escritas à mão (gravadas no Manual): aparece aqui, não no Manual
    await expect(page.getByText('PROGRAMAS · 1')).toBeVisible();
    const tato = page.getByRole('button', { name: /^Tato/ });
    await expect(tato).toContainText('Falta preencher: procedimento, SD, Resposta, SR+');
    await tato.click();
    await expect(page.getByText('Nomeia 10 ações em figuras.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Mais ações de Tato' })).toBeVisible();
    // sem avaliação não entra: nem o subitem, nem a meta
    await expect(page.getByText('Copo')).toHaveCount(0);
    await expect(page.getByText('Meta nunca avaliada')).toHaveCount(0);
    await expect(page.getByText(/^(Às vezes|Não|Não avaliado)$/)).toHaveCount(0);
    await expect(page.getByText('Carro')).toHaveCount(0);
    await expect(page.getByText('Atingida', { exact: true })).toHaveCount(0);
    // procedimento/SD/SR+ do programa, uma vez só; Resposta vazia não aparece
    await expect(page.getByText('Tentativa discreta')).toHaveCount(1);
    await expect(page.getByTitle('Estímulo discriminativo')).toContainText('O que é isso?');
    await expect(page.getByTitle('Estímulo reforçador positivo')).toContainText('Elogio');
    await expect(page.getByTitle('Resposta')).toHaveCount(0);
    // só a meta que tem observação mostra
    await expect(page.getByText('Observação: Responde melhor de manhã.')).toBeVisible();
    await expect(page.getByText('Observação:')).toHaveCount(1);
  });
});
