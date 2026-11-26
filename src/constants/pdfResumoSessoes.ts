import jsPDF from 'jspdf';
import moment from 'moment';
import {
  BLACK,
  BRAND_PURPLE,
  GRAY_TEXT,
  MARGIN_BOTTOM,
  MARGIN_LEFT,
  MARGIN_RIGHT,
  TIMBRE_DIVIDER_Y,
  buscarDadosClinica,
  carregarLogoBase64,
  abrirPdf,
  desenharRodapePadrao,
  desenharTimbrePadrao,
  desenharTituloPadrao,
  nomeDoPdf,
} from './pdfRelatorioEvolucao';
import { nomeDoCarimbo, type AssinaturaSessao } from '../components/assinatura';

// "Relatório evolutivo de sessão": para cada paciente, Cliente, Terapeuta e
// Mês; para cada sessão, data, hora inicial e final, o texto do resumo e a
// assinatura com o carimbo. Layout no padrão do Relatório de Evolução (PDF
// do PEI): mesmo timbre com a linha roxa, título roxo à esquerda com o mês
// à direita, rodapé com endereço e número da página, abre em nova aba.
// Os dados vêm prontos de GET /sessao/resumos; aqui só desenha.

export interface ResumoSessao {
  id: number;
  data: string;
  horaInicio: string | null;
  horaFim: string | null;
  resumo: string;
  terapeuta: string | null;
  assinatura: AssinaturaSessao | null;
}

/** A folha de um paciente no mês. */
export interface FolhaPaciente {
  paciente: { id: number; nome: string };
  sessoes: ResumoSessao[];
}

export interface ResumosDoMes {
  mes: string;
  pacientes: FolhaPaciente[];
}

const CINZA_LINHA: [number, number, number] = [220, 220, 220];
const ALTURA_LINHA = 5;
const TITULO = 'RELATÓRIO EVOLUTIVO DE SESSÃO';

/** Resumo vem em HTML do editor; no PDF sai texto corrido, parágrafo por parágrafo. */
export const htmlParaTexto = (html: string) => {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(
    html.replace(/<\/(p|li|h\d)>/gi, '</$1>\n').replace(/<br\s*\/?>/gi, '\n'),
    'text/html'
  );
  return (doc.body.textContent || '')
    .replace(/ /g, ' ')
    .split('\n')
    .map((linha) => linha.trim())
    .filter(Boolean)
    .join('\n');
};

export const mesPorExtenso = (mes: string) => {
  const texto = moment(`${mes}-01`, 'YYYY-MM-DD')
    .locale('pt-br')
    .format('MMMM [de] YYYY');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

/** Terapeutas do mês, na ordem em que aparecem (normalmente uma só). */
export const terapeutasDoMes = (sessoes: ResumoSessao[]) =>
  Array.from(
    new Set(
      sessoes
        .map((s) => s.assinatura?.carimbo?.nome || s.terapeuta)
        .filter(Boolean)
        .map((nome) => nomeDoCarimbo(nome as string))
    )
  );

/** Uma folha por paciente; cada uma começa em página nova. */
export async function gerarPdfResumoSessoes(dados: ResumosDoMes) {
  // carregarLogoBase64 guarda o logo no cache que o timbre padrão usa.
  const [, clinica] = await Promise.all([
    carregarLogoBase64(),
    buscarDadosClinica().catch(() => null),
  ]);

  const doc: any = new jsPDF();
  const altura = doc.internal.pageSize.getHeight();
  const direita = doc.internal.pageSize.getWidth() - MARGIN_RIGHT;
  const larguraTexto = direita - MARGIN_LEFT;
  let folha: FolhaPaciente = dados.pacientes[0];
  let y = 0;

  // Cabeçalho de cada página: timbre padrão, título roxo com o mês à
  // direita e os dados do paciente (como "DADOS DE IDENTIFICAÇÃO" no PEI).
  const cabecalho = (continuacao = false) => {
    desenharTimbrePadrao(doc, clinica);

    y = desenharTituloPadrao(doc, TITULO, mesPorExtenso(dados.mes));

    y += 9;
    doc.setFontSize(10);
    doc.setTextColor(...BLACK);
    doc.setFont('Helvetica', 'normal');
    doc.text(`Cliente: ${nomeDoCarimbo(folha.paciente.nome)}`, MARGIN_LEFT, y);
    y += 5.5;
    const terapeutas = doc.splitTextToSize(
      `Terapeuta: ${terapeutasDoMes(folha.sessoes).join(', ') || '—'}`,
      larguraTexto
    );
    doc.text(terapeutas, MARGIN_LEFT, y);
    y += terapeutas.length * 5 + (continuacao ? 2 : 4);
  };

  const garantirEspaco = (necessario: number) => {
    if (y + necessario <= altura - MARGIN_BOTTOM) return;
    doc.addPage();
    cabecalho(true);
  };

  dados.pacientes.forEach((atual, indicePaciente) => {
    folha = atual;
    if (indicePaciente > 0) doc.addPage();
    cabecalho();

    folha.sessoes.forEach((sessao, indiceSessao) => {
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(10);
      const linhas: string[] = doc.splitTextToSize(htmlParaTexto(sessao.resumo), larguraTexto);
      const ALTURA_ASSINATURA = 30;

      // Título da sessão + ao menos 3 linhas do resumo na mesma página.
      garantirEspaco(14 + ALTURA_LINHA * Math.min(3, linhas.length));

      // Divisória fina entre uma sessão e a outra.
      if (indiceSessao > 0) {
        doc.setDrawColor(...CINZA_LINHA);
        doc.setLineWidth(0.3);
        doc.line(MARGIN_LEFT, y - 4, direita, y - 4);
      }

      // Seção no padrão do PEI: 10pt, negrito, preto.
      const horario =
        sessao.horaInicio || sessao.horaFim
          ? ` · ${sessao.horaInicio || '—'} às ${sessao.horaFim || '—'}`
          : '';
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...BLACK);
      doc.text(`${moment(sessao.data, 'YYYY-MM-DD').format('DD/MM/YYYY')}${horario}`, MARGIN_LEFT, y);
      y += 6;

      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(10);
      for (const linha of linhas) {
        garantirEspaco(ALTURA_LINHA);
        doc.text(linha, MARGIN_LEFT, y);
        y += ALTURA_LINHA;
      }

      // Assinatura (traço) à esquerda e carimbo à direita dela.
      garantirEspaco(ALTURA_ASSINATURA);
      y += 3;
      const topo = y;
      const caixa = { x: MARGIN_LEFT, y: topo, w: 55, h: 18 };

      if (sessao.assinatura?.traco?.length) {
        doc.setDrawColor(31, 41, 55);
        doc.setLineWidth(0.35);
        for (const traco of sessao.assinatura.traco) {
          for (let i = 1; i < traco.length; i++) {
            doc.line(
              caixa.x + traco[i - 1].x * caixa.w,
              caixa.y + traco[i - 1].y * caixa.h,
              caixa.x + traco[i].x * caixa.w,
              caixa.y + traco[i].y * caixa.h
            );
          }
        }
      }

      doc.setDrawColor(...BLACK);
      doc.setLineWidth(0.2);
      doc.line(MARGIN_LEFT, topo + caixa.h + 1, MARGIN_LEFT + caixa.w, topo + caixa.h + 1);
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...GRAY_TEXT);
      doc.text('Assinatura e carimbo', MARGIN_LEFT, topo + caixa.h + 4.5);

      // Carimbo: nome, especialidade e registro, centralizados e emoldurados.
      const carimbo = sessao.assinatura?.carimbo;
      if (carimbo) {
        const linhasCarimbo = [
          nomeDoCarimbo(carimbo.nome),
          carimbo.especialidade || '',
          carimbo.registro || '',
        ].filter(Boolean);
        const cx = MARGIN_LEFT + caixa.w + 30;
        doc.setFontSize(9);
        const larguraCarimbo = Math.max(...linhasCarimbo.map((l) => doc.getTextWidth(l))) + 8;
        const alturaCarimbo = linhasCarimbo.length * 4.2 + 3;
        const cy = topo + 2;
        doc.setDrawColor(...BRAND_PURPLE);
        doc.setLineWidth(0.5);
        doc.roundedRect(cx - larguraCarimbo / 2, cy, larguraCarimbo, alturaCarimbo, 1.2, 1.2);
        doc.setTextColor(...BRAND_PURPLE);
        linhasCarimbo.forEach((texto, i) => {
          doc.setFont('Helvetica', i === 0 ? 'bold' : 'normal');
          doc.text(texto, cx, cy + 4.6 + i * 4.2, { align: 'center' });
        });
      }

      doc.setTextColor(...BLACK);
      y = topo + ALTURA_ASSINATURA + 6;
    });
  });

  desenharRodapePadrao(doc, clinica);

  const quem =
    dados.pacientes.length === 1
      ? dados.pacientes[0].paciente.nome
      : 'Todos os pacientes';
  abrirPdf(doc, nomeDoPdf(quem, TITULO, moment(dados.mes, 'YYYY-MM').format('MM-YYYY')));
}
