import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import moment from 'moment';
import {
  BLACK,
  MARGIN_BOTTOM,
  MARGIN_LEFT,
  MARGIN_RIGHT,
  TIMBRE_DIVIDER_Y,
  abrirPdf,
  buscarDadosClinica,
  carregarLogoBase64,
  desenharNotaConfidencial,
  desenharRodapePadrao,
  desenharTimbrePadrao,
  desenharTituloPadrao,
  formatarDataPdf,
  nomeDoPdf,
} from './pdfRelatorioEvolucao';

// `data`: corpo de POST /protocolo/filtro {type:'pdf'} do Portage —
// {headers, Socializacao, Cognicao, paciente, numeroEvolucao}.
// Layout no padrão do Relatório de Evolução (PDF do PEI): timbre com a
// linha roxa em toda página, título roxo com a data, nota de
// confidencialidade, rodapé com endereço e número da página.
const gerarPdf = async (data: any) => {
  // Contato/CNPJ/endereço de GET /clinica/dados; o logo precisa estar
  // carregado antes do timbre.
  const [, clinica] = await Promise.all([carregarLogoBase64(), buscarDadosClinica()]);

  const doc: any = new jsPDF();
  const rightX = doc.internal.pageSize.getWidth() - MARGIN_RIGHT;
  // Já vem DD/MM/AAAA de alguns cadastros; ISO é formatado.
  const nascimento = (valor?: string) =>
    !valor || valor.includes('/') ? valor || '' : formatarDataPdf(valor);

  desenharTimbrePadrao(doc, clinica);

  // Número da evolução real (contagem de avaliações do paciente no backend).
  const tituloY = desenharTituloPadrao(
    doc,
    `RELATÓRIO DE INTERVENÇÃO ABA INDIVIDUALIZADO – EVOLUÇÃO ${data.numeroEvolucao}`,
    moment().format('DD/MM/YYYY')
  );
  let y = desenharNotaConfidencial(doc, tituloY + 5) + 9;

  doc.setFontSize(10);
  doc.setFont('Helvetica', 'bold');
  doc.setTextColor(...BLACK);
  doc.text('Interessados:', MARGIN_LEFT, y);
  doc.setFont('Helvetica', 'normal');
  doc.text('Aos pais, aplicadores e médica neuropediatra', MARGIN_LEFT + 25, y);
  y += 8;

  doc.setFont('Helvetica', 'bold');
  doc.text('DADOS DE IDENTIFICAÇÃO', MARGIN_LEFT, y);
  y += 6;
  doc.setFont('Helvetica', 'normal');
  doc.text(`Nome: ${data.paciente?.nome || ''}`, MARGIN_LEFT, y);
  if (data.paciente?.dataNascimento) {
    doc.text(
      `Data de Nascimento: ${nascimento(data.paciente.dataNascimento)}`,
      rightX,
      y,
      { align: 'right' }
    );
  }
  y += 10;

  doc.setFont('Helvetica', 'bold');
  doc.text('RESULTADOS DAS ÁREAS REAVALIADAS', MARGIN_LEFT, y);
  y += 6;
  doc.setFont('Helvetica', 'italic');
  doc.text(
    'Desenvolvimento Infantil: reaplicada a Escala de Desenvolvimento Infantil Portage.',
    MARGIN_LEFT,
    y,
    { maxWidth: rightX - MARGIN_LEFT }
  );
  y += 6;

  // Página nova que o autoTable abre também ganha o timbre; o conteúdo
  // começa abaixo da linha roxa e para antes do rodapé.
  const tabela = {
    margin: { top: TIMBRE_DIVIDER_Y + 8, bottom: MARGIN_BOTTOM, left: MARGIN_LEFT, right: MARGIN_RIGHT },
    didDrawPage: (dados: any) => {
      if (dados.pageNumber > 1) desenharTimbrePadrao(doc, clinica);
    },
  };
  const estiloCabecalho = {
    fillColor: [240, 240, 240] as [number, number, number],
    textColor: [0, 0, 0] as [number, number, number],
    fontStyle: 'bold' as const,
  };

  const area = (titulo: string, linhas: any[], inicio: number) => {
    autoTable(doc, {
      ...tabela,
      head: [[titulo]],
      theme: 'plain',
      styles: { fontSize: 11, fontStyle: 'bold', halign: 'center' },
      startY: inicio,
    });
    autoTable(doc, {
      ...tabela,
      head: [data.headers],
      body: linhas,
      startY: doc.lastAutoTable.finalY + 2,
      styles: { fontSize: 10, halign: 'center' },
      headStyles: estiloCabecalho,
    });
  };

  area('Socialização', data['Socializacao'], y);
  area('Cognição', data['Cognicao'], doc.lastAutoTable.finalY + 8);

  desenharRodapePadrao(doc, clinica);

  abrirPdf(
    doc,
    nomeDoPdf(data.paciente?.nome, 'RELATÓRIO PORTAGE', moment().format('DD-MM-YYYY'))
  );
};

export default gerarPdf;
