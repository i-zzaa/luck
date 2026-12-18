import { jsPDF } from 'jspdf';
import { test, expect, type Page } from './fixtures';

// Importar relatório em PDF (pages/ImportarRelatorio): só pergunta o que não
// dá para saber sozinho, uma parte de cada vez; no fim importa o que está
// completo e abre o PEI, sem mostrar o relatório de novo.
// Dados inventados.

const PROGRAMA = {
  paginas: [1, 1],
  incluir: true,
  destino: null,
  procedimentoEnsinoId: 1,
  estimuloDiscriminativo: 'item à vista',
  resposta: 'pedir',
  estimuloReforcadorPositivo: 'ganhar o item',
};

const RASCUNHO = {
  versao: 1,
  arquivo: 'relatorio.pdf',
  paginas: 3,
  paciente: 'Helena Duarte Prado',
  nascimento: '2020-08-09',
  pacienteConferido: false,
  data: '2026-03-05',
  usarData: true,
  programas: [
    {
      ...PROGRAMA,
      id: 'p0',
      nomePdf: 'Mando',
      destino: { tipo: 'existente', id: 18, nome: 'Mando' },
      metas: [
        { id: 'p0-m0', texto: 'pedir ajuda', status: 'atingida', observacao: '', itens: [] },
        {
          id: 'p0-m1',
          texto: 'Emitir 10 mandos novos',
          status: 'aquisicao',
          observacao: '',
          itens: [{ texto: 'na mesa', status: null }],
        },
      ],
    },
    {
      ...PROGRAMA,
      id: 'p1',
      nomePdf: 'Tempo de espera',
      procedimentoEnsinoId: null,
      resposta: '',
      metas: [{ id: 'p1-m0', texto: 'jogar bola', status: 'aquisicao', observacao: '', itens: [] }],
    },
  ],
};

type Chamada = { metodo: string; caminho: string; corpo: any };

const preparar = async (page: Page, rascunho: any, permissoes = ['*'], itens?: any[]) => {
  const chamadas: Chamada[] = [];
  let guardado = rascunho;
  let meses: string[] = [];
  await page.route('**/*', (route) => {
    const req = route.request();
    const url = req.url();
    if (url.includes('localhost:')) return route.continue();
    const caminho = new URL(url).pathname;
    const corpo = req.method() === 'GET' ? null : req.postDataJSON();
    chamadas.push({ metodo: req.method(), caminho, corpo });
    const json = (body: any) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });

    if (caminho.endsWith('importacao-relatorio/1')) {
      return json({
        paciente: { id: 1, nome: 'Helena Duarte Prado', dataNascimento: '2020-08-09' },
        programas: [
          { id: 1, nome: 'Comportamental', protocolo: 'manual' },
          { id: 2, nome: 'Lúdico', protocolo: 'manual' },
          { id: 18, nome: 'Mando', protocolo: 'vbmapp' },
        ],
        itensOficiais: itens ?? [
          {
            protocolo: 'vbmapp',
            id: 9,
            programaId: 18,
            programa: 'Mando',
            nome: 'Emite 10 mandos novos sem treino específico',
            grupo: 'Nível 2',
          },
          {
            protocolo: 'portage',
            id: 9,
            programaId: 25,
            programa: 'Socialização',
            nome: 'Espera sua vez',
            grupo: '3 a 4 anos',
          },
        ],
        itensRespondidos: [],
        portageHistorico: meses,
        vbmappHistorico: [],
        programasDoPaciente: [],
        procedimentos: [
          { id: 1, nome: 'Tentativa Discreta' },
          { id: 2, nome: 'Naturalista' },
          { id: 3, nome: 'Os dois' },
        ],
        rascunho: guardado,
      });
    }
    if (caminho.endsWith('/confirmar')) {
      guardado = corpo.rascunho;
      meses = [...meses, ...corpo.portageHistorico.map((a: any) => a.mes)];
      return json({
        avaliacoesPortage: corpo.portageHistorico.length,
        vbmappFolhas: {
          guardadas: corpo.vbmappFolhas.length,
          preenchidos: corpo.vbmappFolhas.find((f: any) => f.preencher)?.respostas.length ?? 0,
        },
        importados: corpo.programas.map((p: any) => p.programaNovo ?? `Programa ${p.programaId}`),
        ignorados: [],
        respostas: { portage: 0, vbmapp: 1 },
      });
    }
    if (caminho.endsWith('/rascunho')) {
      guardado = req.method() === 'DELETE' ? null : corpo.rascunho;
      return json({});
    }
    if (caminho.endsWith('ciclo-avaliacao/1')) {
      return json([
        {
          id: 12,
          numero: 1,
          inicio: '2026-06-12',
          fim: null,
          aberto: true,
          editavel: true,
          reavaliacaoEm: '2026-12-12',
          diasParaReavaliacao: 9,
        },
      ]);
    }
    if (url.includes('paciente/app/dropdown')) {
      return json({ data: [{ id: 1, nome: 'Helena Duarte Prado' }] });
    }
    if (url.includes('protocolo/dropdown')) {
      return json({ data: [{ id: 3, nome: 'Manual', codigo: 'pei' }] });
    }
    if (url.includes('pei/filtro')) return json({ itens: [], tabelaComparativa: null });
    return json({ data: [] });
  });
  await page.addInitScript((lista) => {
    sessionStorage.setItem('token', 'token-teste');
    sessionStorage.setItem('expiresAt', new Date(Date.now() + 864e5).toISOString());
    sessionStorage.setItem(
      'pacienteAtual',
      JSON.stringify({ id: 1, nome: 'Helena Duarte Prado' })
    );
    sessionStorage.setItem(
      'auth',
      JSON.stringify({
        id: 1,
        login: 'teste',
        nome: 'Teste',
        permissoes: lista,
        perfil: { codigo: 'terapeuta' },
      })
    );
  }, permissoes);
  return chamadas;
};

const pdfInventado = () => {
  const pdf = new jsPDF();
  pdf.setFontSize(11);
  [
    ['Relatório de Intervenção ABA - 05/03/2026'],
    ['Nome: Helena Duarte Prado Data de Nascimento: 09/08/2020'],
    ['Mando: (pedir o que quer)'],
    ['PROCEDIMENTO DE ENSINO: Treino de Tentativa Discreta (DTT)'],
    ['SD (estímulo discriminativo):', 'Resposta', 'SR+ (estímulo reforçador positivo)'],
    ['item à vista', 'pedir', 'ganhar o item'],
    ['Meta 1: pedir ajuda META ATINGIDA'],
    ['Meta 2: Emite 10 mandos novos sem treino específico:'],
    ['- na mesa META ATINGIDA'],
    ['- no chão EM AQUISIÇÃO'],
  ].forEach((colunas, i) =>
    colunas.forEach((texto, j) => pdf.text(texto, 15 + j * 62, 20 + i * 8))
  );
  return Buffer.from(pdf.output('arraybuffer'));
};

// Relatório antigo só com a tabela do Portage (uma avaliação).
const pdfSoPortage = (data: string, mes: string, percentual: string, nome = 'Helena Duarte Prado') => {
  const pdf = new jsPDF();
  pdf.setFontSize(11);
  pdf.text(`Relatório de Intervenção ABA - ${data}`, 15, 20);
  pdf.text(`Nome: ${nome} Data de Nascimento: 09/08/2020`, 15, 28);
  pdf.text('Socialização', 60, 44);
  pdf.text(`avaliação ${mes}`, 45, 52, { align: 'center' });
  pdf.text('0 a 1 ano', 15, 60);
  pdf.text(percentual, 45, 60, { align: 'center' });
  return Buffer.from(pdf.output('arraybuffer'));
};

// Nível 1 do VB-MAPP: 9 programas de 5 marcos, na ordem da folha.
const NIVEL_1 = [
  'Mando', 'Tato', 'Ouvinte', 'MTS', 'Brincar', 'Social', 'Imitação', 'Ecóico', 'Vocal',
].flatMap((programa, p) =>
  Array.from({ length: 5 }, (_, m) => ({
    protocolo: 'vbmapp',
    id: 100 + p * 5 + m,
    programaId: 18 + p,
    programa,
    nome: `${programa} marco ${m + 1}`,
    grupo: 'Nível 1',
  }))
);

// Duas folhas lado a lado. Linhas de cima para baixo; "#" pintado, "c" cinza.
const pdfComFolhas = (duvida = false) => {
  const pdf = new jsPDF();
  pdf.setFontSize(10);
  pdf.text('Relatório de Intervenção ABA - 05/03/2026', 15, 20);
  pdf.text('Nome: Helena Duarte Prado Data de Nascimento: 09/08/2020', 15, 28);
  pdf.text('Aplicação do VB-Mapp: 2025', 15, 40);
  pdf.text('Aplicação do VB-Mapp: 2026', 115, 40);
  const desenhar = (x: number, linhas: string[]) => {
    const [L, A] = [9, 4];
    linhas.forEach((linha, i) =>
      [...linha].forEach((c, j) => {
        if (c === '.') return;
        if (c === '#') pdf.setFillColor(227, 107, 5);
        else pdf.setFillColor(170, 168, 170);
        pdf.rect(x + j * L, 55 + i * A, L, A, 'F');
      })
    );
    pdf.setLineWidth(0.4);
    for (const y of [50, ...linhas.map((_, i) => 55 + i * A), 95]) pdf.line(x, y, x + 9 * L, y);
    for (let j = 0; j <= 9; j += 1) pdf.line(x + j * L, 50, x + j * L, 95);
  };
  const vazia = Array(8).fill('.........');
  desenhar(15, [...vazia, '.........', '#........']);
  desenhar(115, [...vazia, '##.......', duvida ? '##c......' : '###......']);
  return Buffer.from(pdf.output('arraybuffer'));
};

const confirmado = (chamadas: Chamada[]) =>
  chamadas.find((c) => c.caminho.endsWith('/confirmar'))?.corpo;

test.describe('Importar relatório em PDF', () => {
  test('completa o que falta e importa sozinho, abrindo o PEI', async ({ page }) => {
    const chamadas = await preparar(page, RASCUNHO);
    await page.goto('/importar-relatorio');

    // O relatório não é mostrado: só o que falta.
    await expect(page.getByRole('heading', { name: 'Falta completar 1 parte' })).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(0);
    await page.getByRole('button', { name: 'Completar o que falta' }).click();
    const sheet = page.getByRole('dialog');

    // Não é de nenhum protocolo: pergunta se entra como programa novo.
    await expect(sheet).toContainText('Quer importar como um programa novo do Manual?');
    await sheet.getByRole('radio', { name: /já existe/ }).click();
    await page.getByTestId('seletor-programa-existente').click();
    await page.getByRole('option', { name: 'Lúdico (Manual)' }).click();
    await sheet.getByRole('radio', { name: /programa novo/ }).click();
    await sheet.getByRole('button', { name: 'Salvar' }).click();

    await expect(page).toHaveURL(/\/pei$/);
    await expect(page.getByText('2 programas importados.')).toBeVisible();
    expect(confirmado(chamadas)).toMatchObject({
      cicloId: 12,
      dataAvaliacao: '2026-03-05',
      rascunho: null,
      programas: [
        {
          programaId: 18,
          metas: [
            { texto: 'pedir ajuda' },
            { texto: 'Emitir 10 mandos novos', status: 'aquisicao', itens: [{ texto: 'na mesa', status: null }] },
          ],
        },
        { programaNovo: 'Tempo de espera', procedimentoEnsinoId: null, resposta: '' },
      ],
    });
  });

  test('“Deixar para depois” importa o completo e guarda o resto', async ({ page }) => {
    const chamadas = await preparar(page, RASCUNHO);
    await page.goto('/importar-relatorio');
    await page.getByRole('button', { name: 'Completar o que falta' }).click();
    const sheet = page.getByRole('dialog');
    await expect(sheet).toContainText('“Tempo de espera”');
    await sheet.getByRole('button', { name: 'Deixar para depois' }).click();

    await expect(page).toHaveURL(/\/pei$/);
    await expect(page.getByText(/1 parte ficou para completar/)).toBeVisible();
    expect(confirmado(chamadas).rascunho.programas).toHaveLength(1);

    await page.goto('/importar-relatorio');
    await expect(page.getByRole('heading', { name: 'Falta completar 1 parte' })).toBeVisible();
  });

  test('lê um PDF e, sem nada para perguntar, importa direto', async ({ page }) => {
    const chamadas = await preparar(page, null);
    await page.goto('/importar-relatorio');
    await page.getByLabel('Relatório em PDF').setInputFiles({
      name: 'relatorio.pdf',
      mimeType: 'application/pdf',
      buffer: pdfInventado(),
    });

    await expect(page).toHaveURL(/\/pei$/, { timeout: 15_000 });
    expect(confirmado(chamadas)).toMatchObject({
      dataAvaliacao: '2026-03-05',
      programas: [
        {
          programaId: 18,
          procedimentoEnsinoId: 1,
          estimuloDiscriminativo: 'item à vista',
          resposta: 'pedir',
          estimuloReforcadorPositivo: 'ganhar o item',
          metas: [{ texto: 'pedir ajuda', status: 'atingida' }, { status: 'aquisicao' }],
        },
      ],
    });
  });

  test('vários relatórios do mesmo paciente: o mais recente é o PEI, o Portage soma', async ({ page }) => {
    const chamadas = await preparar(page, null);
    await page.goto('/importar-relatorio');
    await page.getByLabel('Relatório em PDF').setInputFiles([
      { name: 'atual.pdf', mimeType: 'application/pdf', buffer: pdfInventado() },
      { name: 'antigo.pdf', mimeType: 'application/pdf', buffer: pdfSoPortage('10/03/2025', '03/2025', '60%') },
    ]);

    await expect(page).toHaveURL(/\/pei$/, { timeout: 15_000 });
    expect(confirmado(chamadas)).toMatchObject({
      dataAvaliacao: '2026-03-05',
      programas: [{ programaId: 18 }],
      portageHistorico: [{ mes: '2025-03', valores: [{ categoria: 'Socialização', percentual: 60 }] }],
    });
  });

  test('vários relatórios: um de outro paciente não importa nenhum', async ({ page }) => {
    const chamadas = await preparar(page, null);
    await page.goto('/importar-relatorio');
    await page.getByLabel('Relatório em PDF').setInputFiles([
      { name: 'atual.pdf', mimeType: 'application/pdf', buffer: pdfInventado() },
      {
        name: 'caio.pdf',
        mimeType: 'application/pdf',
        buffer: pdfSoPortage('10/03/2025', '03/2025', '60%', 'Caio Bastos'),
      },
    ]);
    await expect(page.getByText('caio.pdf é de outro paciente.', { exact: false })).toBeVisible({
      timeout: 15_000,
    });
    expect(chamadas.filter((c) => c.metodo === 'PUT' || c.caminho.endsWith('/confirmar'))).toHaveLength(0);
    await expect(page.getByRole('button', { name: 'Escolher os PDFs' })).toBeEnabled();
  });

  test('histórico do Portage: pergunta o ilegível e importa', async ({ page }) => {
    const chamadas = await preparar(page, null);
    await page.goto('/importar-relatorio');
    const pdf = new jsPDF();
    pdf.setFontSize(11);
    const CENTROS = [70, 110, 160];
    [
      ['Relatório de Intervenção ABA - 05/03/2026'],
      ['Nome: Helena Duarte Prado Data de Nascimento: 09/08/2020'],
    ].forEach(([texto], i) => pdf.text(texto, 15, 20 + i * 8));
    const titulos = ['avaliação 03/2024', 'reavaliação 09/2024', 'reavaliação 02/2026'];
    const area = (nome: string, y: number, linhas: string[][]) => {
      pdf.text(nome, 60, y);
      titulos.forEach((t, i) => pdf.text(t, i ? CENTROS[i] : 45, y + 8, { align: 'center' }));
      linhas.forEach(([faixa, ...valores], i) => {
        pdf.text(faixa, 15, y + 16 + i * 8);
        valores.forEach((v, j) => v && pdf.text(v, CENTROS[j], y + 16 + i * 8, { align: 'center' }));
      });
    };
    area('Socialização', 44, [
      ['0 a 1 ano', '60%', '100%', '100%'],
      ['1 a 2 anos', 'Não apli.', '79^', '83%'],
      ['2 a 3 anos', '', '', '27%'],
    ]);
    area('Cognição', 92, [['0 a 1 ano', '92%', '100%', '100%']]);
    await page.getByLabel('Relatório em PDF').setInputFiles({
      name: 'relatorio.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from(pdf.output('arraybuffer')),
    });

    const sheet = page.getByRole('dialog');
    await expect(sheet).toContainText('Avaliação de 09/2024', { timeout: 15_000 });
    await expect(sheet).toContainText('No PDF está escrito “79^”.');
    // Só o que falta, e nada acima de 100.
    await expect(sheet.getByRole('textbox')).toHaveCount(1);
    const salvar = sheet.getByRole('button', { name: 'Salvar' });
    await expect(salvar).toBeDisabled();
    await sheet.getByLabel('1 a 2 anos', { exact: true }).fill('790');
    await expect(salvar).toBeDisabled();
    await sheet.getByLabel('1 a 2 anos', { exact: true }).fill('79');
    await salvar.click();

    await expect(page).toHaveURL(/\/pei$/);
    await expect(page.getByText('3 avaliações do Portage.')).toBeVisible();
    const { programas, portageHistorico, rascunho } = confirmado(chamadas);
    expect(programas).toEqual([]);
    expect(rascunho).toBeNull();
    expect(portageHistorico[0].valores).toEqual([
      { categoria: 'Socialização', faixa: '0 a 1', percentual: 60 },
      { categoria: 'Socialização', faixa: '1 a 2', percentual: null },
      { categoria: 'Cognição', faixa: '0 a 1', percentual: 92 },
    ]);
    expect(portageHistorico[1].valores[1]).toEqual({
      categoria: 'Socialização',
      faixa: '1 a 2',
      percentual: 79,
    });
  });

  test('histórico do Portage: mês que não deu para ler abre o seletor', async ({ page }) => {
    const valores = [{ categoria: 'Socialização', faixa: '0 a 1', percentual: 60 }];
    const chamadas = await preparar(page, {
      ...RASCUNHO,
      pacienteConferido: true,
      programas: [],
      portage: [
        { id: 'a0', mes: '', valores },
        { id: 'a1', mes: '2025-09', valores },
      ],
    });
    await page.goto('/importar-relatorio');
    await page.getByRole('button', { name: 'Completar o que falta' }).click();
    const sheet = page.getByRole('dialog', { name: 'Histórico do Portage' });
    await expect(sheet.getByRole('button', { name: 'Salvar' })).toBeDisabled();
    await sheet.getByRole('button', { name: 'Escolher o mês' }).click();
    const meses = page.getByRole('dialog', { name: 'Mês da avaliação' });
    await meses.getByRole('button', { name: 'Ano anterior' }).click();
    await meses.getByRole('button', { name: 'Setembro de 2025' }).click();
    await expect(sheet.getByRole('alert')).toContainText('já está em 09/2025');
    await sheet.getByRole('button', { name: 'Setembro de 2025' }).click();
    await meses.getByRole('button', { name: 'Março de 2025' }).click();
    await sheet.getByRole('button', { name: 'Salvar' }).click();

    await expect(page).toHaveURL(/\/pei$/);
    expect(confirmado(chamadas).portageHistorico.map((a: any) => a.mes)).toEqual([
      '2025-03',
      '2025-09',
    ]);
  });

  test('VB-MAPP: lê os quadrados, pergunta data e cor sem certeza, e importa', async ({ page }) => {
    const chamadas = await preparar(page, null, ['*'], NIVEL_1);
    await page.goto('/importar-relatorio');
    await page.getByLabel('Relatório em PDF').setInputFiles({
      name: 'relatorio.pdf',
      mimeType: 'application/pdf',
      buffer: pdfComFolhas(true),
    });
    const sheet = page.getByRole('dialog');
    const salvar = sheet.getByRole('button', { name: 'Salvar' });

    // 2025: a folha só diz o ano. 2026: sugere a data do relatório.
    await expect(sheet).toContainText('só o ano de 2025', { timeout: 15_000 });
    await expect(salvar).toBeDisabled();
    await sheet.getByRole('button', { name: '10 de dezembro' }).click();
    await salvar.click();
    await expect(sheet).toContainText('O dia marcado é o do relatório.');
    await salvar.click();

    await expect(sheet).toContainText('Não deu para ler os marcos em laranja.');
    await expect(sheet.getByRole('img', { name: 'Nível 1 na folha do PDF' })).toBeVisible();
    await expect(salvar).toBeDisabled();
    const ouvinte = sheet.getByRole('button', { name: /^Ouvinte, marco 1/ });
    await ouvinte.click();
    await expect(ouvinte).toHaveAccessibleName('Ouvinte, marco 1: Sim');
    await ouvinte.click();
    await salvar.click();

    await expect(page).toHaveURL(/\/pei$/);
    await expect(page.getByText('2 folhas do VB-MAPP.')).toBeVisible();
    const { vbmappFolhas, rascunho } = confirmado(chamadas);
    expect(rascunho).toBeNull();
    expect(vbmappFolhas.map((f: any) => [f.data, f.preencher])).toEqual([
      ['2025-12-10', false],
      ['2026-03-05', true],
    ]);
    const naFolha = (i: number, id: number) =>
      vbmappFolhas[i].respostas.find((r: any) => r.vbmappId === id).resposta;
    expect([naFolha(0, 100), naFolha(1, 100), naFolha(1, 110), naFolha(1, 111)]).toEqual([
      '0.5', '1', '0.5', '0',
    ]);
  });

  test('arquivo que não é relatório avisa e não importa', async ({ page }) => {
    await preparar(page, null);
    await page.goto('/importar-relatorio');
    const campo = page.getByLabel('Relatório em PDF');
    await campo.setInputFiles({
      name: 'vazio.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from(new jsPDF().output('arraybuffer')),
    });
    await expect(page.getByText('Este PDF não tem texto.')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'Escolher os PDFs' })).toBeEnabled();
  });

  test('PDF com outro nome pede confirmação antes de tudo', async ({ page }) => {
    await preparar(page, { ...RASCUNHO, paciente: 'Outra Pessoa' });
    await page.goto('/importar-relatorio');
    await expect(page.getByRole('alert')).toContainText('No PDF, o nome é “Outra Pessoa”.');
    await expect(page.getByRole('button', { name: 'Completar o que falta' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Sim, é deste paciente' }).click();
    // Depois de confirmar o paciente, abre o que falta: o programa novo.
    await expect(page.getByRole('dialog')).toContainText('No relatório está “Tempo de espera”.');
  });

  test('descartar apaga o que ficou para completar', async ({ page }) => {
    const chamadas = await preparar(page, RASCUNHO);
    await page.goto('/importar-relatorio');
    await page.getByRole('button', { name: 'Descartar e escolher outro PDF' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Descartar', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Escolher os PDFs' })).toBeVisible();
    expect(chamadas.some((c) => c.metodo === 'DELETE' && c.caminho.endsWith('/rascunho'))).toBe(true);
  });

  test('botão no Protocolo de Avaliação, não no PEI', async ({ page }) => {
    await preparar(page, null);
    await page.goto('/pei');
    await expect(page.getByRole('button', { name: /Novo programa/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Importar relatório/ })).toHaveCount(0);

    await page.goto('/protocolo-av');
    await page.getByRole('button', { name: /Importar relatório em PDF/ }).click();
    await expect(page).toHaveURL(/\/importar-relatorio$/);
    await expect(page.getByRole('button', { name: 'Escolher os PDFs' })).toBeVisible();
  });

  test('sem a permissão, nem botão nem tela', async ({ page }) => {
    await preparar(page, RASCUNHO, [
      'APP_PEI',
      'APP_PEI_SECAO_PROGRAMAS',
      'APP_PROTOCOLO',
      'PEI_FILTRO_SELECT_PROTOCOLO',
      'PEI_FILTRO_BOTAO_CADASTRAR',
    ]);
    await page.goto('/importar-relatorio');
    await expect(page).not.toHaveURL(/importar-relatorio/);
    await page.goto('/protocolo-av');
    await expect(page.getByText('Helena Duarte Prado')).toBeVisible();
    await expect(page.getByRole('button', { name: /Importar relatório/ })).toHaveCount(0);
  });
});
