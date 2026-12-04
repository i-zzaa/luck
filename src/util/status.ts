// Classificação/cor do status de um evento (Falta, Atestado, Atendido...).
// Usado no badge (ScheduleInfo.tsx), na Agenda e na tela de Sessão — um
// lugar só pra não divergir.
//
// Lê `statusEventos.codigo`, código estável que o backend manda em todo
// evento (coluna NOT NULL em StatusEventos, migration
// 20260821180000_especialidade_status_evento_codigo). Antes o front
// adivinhava a categoria por substring do `nome` livre.
export type CategoriaStatus = 'falta' | 'atestado' | 'atendido' | 'outro';

export const classificarStatus = (statusEventos?: {
  codigo?: string;
  nome?: string;
}): CategoriaStatus => {
  const codigo = statusEventos?.codigo?.toLowerCase();
  if (codigo === 'falta' || codigo === 'atestado' || codigo === 'atendido') {
    return codigo;
  }
  return 'outro';
};

const CLASSE_POR_CATEGORIA: Record<CategoriaStatus, string> = {
  falta: 'bg-red-400 text-white',
  atestado: 'bg-yellow-400 text-gray-800',
  atendido: 'bg-gray-300 text-gray-800',
  outro: 'bg-gray-300 text-gray-800',
};

export const getStatusClass = (statusEventos?: {
  codigo?: string;
  nome?: string;
}): string => CLASSE_POR_CATEGORIA[classificarStatus(statusEventos)];

export type SeloStatus = { label: string; className: string };

const SELO_ATENDIDA: SeloStatus = { label: 'Atendida', className: 'bg-[#dcfce7] text-[#15803d]' };

// Selo do cabeçalho da tela de Sessão. Sessão gravada (modo "leitura") não
// quer dizer atendida: ao cancelar/marcar falta o servidor grava um resumo
// automático ("Sessão não realizada...") e a tela abre em leitura. Por isso
// o status do evento vem antes — cancelado/falta/atestado nunca viram
// "Atendida". Sessão gravada com status neutro (ex.: falhou marcar o
// status ao salvar) continua "Atendida".
export const seloDaSessao = (
  statusEventos: { codigo?: string; nome?: string } | undefined,
  gravada: boolean
): SeloStatus | null => {
  const codigo = statusEventos?.codigo?.toLowerCase() || '';
  const categoria = classificarStatus(statusEventos);
  if (categoria === 'atendido') return SELO_ATENDIDA;
  if (categoria === 'falta') {
    return { label: statusEventos?.nome || 'Falta', className: 'bg-[#fee2e2] text-[#b91c1c]' };
  }
  if (categoria === 'atestado') {
    return { label: statusEventos?.nome || 'Atestado', className: 'bg-[#fef3c7] text-[#92400e]' };
  }
  // Mesmo critério do servidor (agenda.service: isCanceled).
  if (codigo.startsWith('cancelado')) {
    return { label: statusEventos?.nome?.trim() || 'Cancelada', className: 'bg-[#fee2e2] text-[#b91c1c]' };
  }
  if (gravada) return SELO_ATENDIDA;
  if (statusEventos?.nome) {
    return { label: statusEventos.nome, className: 'bg-[#f4f4f5] text-[#3f3f46]' };
  }
  return null;
};
