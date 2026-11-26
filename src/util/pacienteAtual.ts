// Paciente escolhido por último, compartilhado entre as abas (Protocolo,
// PEI e Resumos): escolheu numa, as outras já abrem nele. Cada tela
// continua com o seu seletor; isto só lembra a escolha.
//
// sessionStorage: some ao fechar o app e no logout (clearCache limpa tudo).

export interface PacienteAtual {
  id: number | string;
  nome: string;
}

const CHAVE = 'pacienteAtual';

export const lerPacienteAtual = (): PacienteAtual | null => {
  try {
    const salvo = JSON.parse(sessionStorage.getItem(CHAVE) || 'null');
    return salvo?.id !== undefined && salvo?.id !== null ? salvo : null;
  } catch {
    return null;
  }
};

export const guardarPacienteAtual = (paciente: any) => {
  if (paciente?.id === undefined || paciente?.id === null || paciente?.id === '') return;
  try {
    sessionStorage.setItem(
      CHAVE,
      JSON.stringify({ id: paciente.id, nome: paciente.nome ?? '' })
    );
  } catch {
    // Sem storage (aba privada etc.): só não lembra.
  }
};
