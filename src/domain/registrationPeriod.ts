/**
 * Período de inscrições do CATI 2027.
 * Início: 05/01/2027 (00:00)
 * Fim: 10/01/2027 (23:59:59)
 */
export const REGISTRATION_PERIOD_START = '2027-01-05T00:00:00';
export const REGISTRATION_PERIOD_END = '2027-01-10T23:59:59';

/**
 * Verifica se o período de inscrições está aberto.
 * Usa a data/hora atual do sistema.
 */
export function isRegistrationOpen(): boolean {
  const now = new Date();
  const start = new Date(REGISTRATION_PERIOD_START);
  const end = new Date(REGISTRATION_PERIOD_END);
  return now >= start && now <= end;
}

/**
 * Retorna mensagem informativa sobre o status do período.
 */
export function getRegistrationPeriodMessage(): string {
  const now = new Date();
  const start = new Date(REGISTRATION_PERIOD_START);
  const end = new Date(REGISTRATION_PERIOD_END);

  if (now < start) {
    return `As inscrições abrem em ${formatDatePtBR(start)}.`;
  }
  if (now > end) {
    return `As inscrições encerraram em ${formatDatePtBR(end)}.`;
  }
  return `Inscrições abertas até ${formatDatePtBR(end)}.`;
}

/**
 * Formata data no padrão brasileiro DD/MM/AAAA.
 */
function formatDatePtBR(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Função auxiliar para testes - permite injetar uma data específica.
 */
export function isRegistrationOpenAt(date: Date): boolean {
  const start = new Date(REGISTRATION_PERIOD_START);
  const end = new Date(REGISTRATION_PERIOD_END);
  return date >= start && date <= end;
}