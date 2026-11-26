import jsPDF from 'jspdf';
import moment from 'moment';
import { api } from '../server';
import {
  BLACK as PRETO,
  MARGIN_BOTTOM,
  MARGIN_LEFT,
  MARGIN_RIGHT,
  NIVEL_COR,
  TIMBRE_DIVIDER_Y,
  abrirPdf,
  buscarDadosClinica,
  carregarLogoBase64,
  desenharNotaConfidencial,
  desenharRodapePadrao,
  desenharSlotVbmapp,
  desenharTimbrePadrao,
  desenharTituloPadrao,
  formatarDataPdf,
  nomeDoPdf,
} from './pdfRelatorioEvolucao';

type VbmappOrdenado = {
  niveis: {
    nivel: number;
    sessoes: {
      data: string;
      programas: {
        nome: string;
        slots: ({
          atividade: string;
          preenchimento: 'cheio' | 'metade' | 'vazio';
        } | null)[];
      }[];
    }[];
  }[];
};

const GRAY = '#d9d9d9';
const BLACK = '#000000';

// Chamado por foms/VBMapp.tsx com o corpo de POST /protocolo/filtro
// {type:'pdf'} — desse payload só `paciente` é usado agora. A grade vem
// de GET /protocolo/vbmapp/:pacienteId/ordenado (item 19 do
// pedido-frontend-fase2.md): níveis decrescentes, sessões cronológicas,
// programas e slots de tamanho fixo com `preenchimento` pronto — o
// dicionário {nivel: {data: {programa: {atividade: {percentual}}}}} do
// filtro dependia de Object.keys pra ordem, de corte em 10 e de
// converter percentual em preenchimento aqui.
const gerarGraficoPDF = async ({ paciente }: any): Promise<void> => {
  // Contato/CNPJ/endereço de GET /clinica/dados; o logo precisa estar
  // carregado antes do timbre.
  const [{ data: dados }, clinica] = await Promise.all([
    api.get<VbmappOrdenado>(`protocolo/vbmapp/${paciente.id}/ordenado`),
    buscarDadosClinica(),
    carregarLogoBase64(),
  ]);

  // Layout no padrão do Relatório de Evolução (PDF do PEI): timbre com a
  // linha roxa em toda página, título roxo com a data, nota de
  // confidencialidade, rodapé com endereço e número da página.
  const doc: any = new jsPDF();
  const rightX = doc.internal.pageSize.getWidth() - MARGIN_RIGHT;
  const pageHeight = doc.internal.pageSize.getHeight();

  desenharTimbrePadrao(doc, clinica);
  const tituloY = desenharTituloPadrao(
    doc,
    'RELATÓRIO DE INTERVENÇÃO ABA INDIVIDUALIZADO – VB-MAPP',
    moment().format('DD/MM/YYYY')
  );
  let identY = desenharNotaConfidencial(doc, tituloY + 5) + 9;

  doc.setFontSize(10);
  doc.setFont('Helvetica', 'bold');
  doc.setTextColor(...PRETO);
  doc.text('DADOS DE IDENTIFICAÇÃO', MARGIN_LEFT, identY);
  identY += 6;
  doc.setFont('Helvetica', 'normal');
  doc.text(`Nome: ${paciente.nome || ''}`, MARGIN_LEFT, identY);
  if (paciente.dataNascimento) {
    // Já vem DD/MM/AAAA de alguns cadastros; ISO é formatado.
    const nascimento = String(paciente.dataNascimento).includes('/')
      ? paciente.dataNascimento
      : formatarDataPdf(paciente.dataNascimento);
    doc.text(`Data de Nascimento: ${nascimento}`, rightX, identY, { align: 'right' });
  }

  const pageWidth = doc.internal.pageSize.getWidth();
  const cellWidth = 6;
  const headerCellHeight = 2; // Altura do cabeçalho
  const activityCellHeight = 2; // Altura menor das atividades
  const spacing = 1; // Espaço menor entre os gráficos
  let startY = identY;

  // Níveis já vêm ordenados (decrescente) e só com dado — itera direto.
  dados.niveis.forEach(({ nivel, sessoes }) => {
    // Nível que não cabe vai inteiro para uma página nova, com timbre.
    const slots = sessoes[0]?.programas[0]?.slots.length ?? 10;
    const alturaNivel = 15 + 5 + 2 + headerCellHeight + slots * activityCellHeight + 2;
    if (startY + alturaNivel > pageHeight - MARGIN_BOTTOM) {
      doc.addPage();
      desenharTimbrePadrao(doc, clinica);
      startY = TIMBRE_DIVIDER_Y + 8 - 15;
    }

    startY += 15; // Ajuste para o título do nível

    doc.setFontSize(10);
    doc.text(`Nível ${nivel}`, pageWidth / 2, startY, { align: 'center' });
    startY += 5;

    // Calcula a largura total necessária para centralizar os gráficos de cada nível
    const totalWidth = sessoes.reduce(
      (width, sessao) => width + sessao.programas.length * cellWidth + 5,
      -5
    );

    let graficoOffsetX = (pageWidth - totalWidth) / 2; // Centraliza o conjunto de gráficos
    // Mesma cor por nível da tela e do Relatório de Evolução (NIVEL_COR).
    const color = NIVEL_COR[nivel] || '#ffffff';
    let quantidadeSlots = 0;

    sessoes.forEach((sessao) => {
      const { programas } = sessao;

      // Adiciona a data acima de cada gráfico
      doc.setFontSize(8);
      doc.text(
        formatarDataPdf(sessao.data),
        graficoOffsetX + (programas.length * cellWidth) / 2,
        startY,
        { align: 'center' }
      );
      const headerY = startY + 2;

      programas.forEach((programa, colIndex) => {
        const x = graficoOffsetX + colIndex * cellWidth;

        // Cabeçalho do programa
        doc.setFillColor(GRAY);
        doc.rect(x, headerY, cellWidth, headerCellHeight, 'F');
        doc.setTextColor(BLACK);
        doc.setFontSize(3);
        doc.setDrawColor(BLACK);
        doc.setLineWidth(0.2);
        doc.rect(x, headerY, cellWidth, headerCellHeight);

        doc.text(
          programa.nome.toUpperCase(),
          x + cellWidth / 2,
          headerY + headerCellHeight / 2 + 0.5,
          { align: 'center' }
        );

        // Slots já com tamanho fixo e `preenchimento` pronto.
        programa.slots.forEach((slot, i) => {
          desenharSlotVbmapp(
            doc,
            slot,
            color,
            x,
            headerY + headerCellHeight + i * activityCellHeight,
            cellWidth,
            activityCellHeight
          );
        });
        quantidadeSlots = programa.slots.length;
      });

      // Move o próximo gráfico para a direita
      graficoOffsetX += programas.length * cellWidth + 5; // Ajuste do espaçamento entre gráficos
    });

    // Ajusta a posição inicial para o próximo nível — mesmo espaçamento
    // de sempre, só que com a quantidade de slots que o backend manda
    // (tamanho fixo) em vez do 10 repetido aqui.
    startY += headerCellHeight + quantidadeSlots * spacing + 1;
  });

  desenharRodapePadrao(doc, clinica);

  abrirPdf(doc, nomeDoPdf(paciente.nome, 'RELATÓRIO VB-MAPP', moment().format('DD-MM-YYYY')));
};

export default gerarGraficoPDF;
