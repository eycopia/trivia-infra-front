/**
 * Color + figura de cada respuesta. Lo usan el celular y la pantalla del host:
 * los jugadores reconocen su opción por color y figura, deben coincidir 1:1.
 * `text`: sobre ámbar el blanco no se lee (contraste ~2:1), se usa azul marino.
 */
export const ANSWER_STYLES = [
  { symbol: '▲', bg: 'bg-answer-red', text: 'text-smoke', key: 'shadow-[0_6px_0_theme(colors.answer.red-dark)]' },
  { symbol: '◆', bg: 'bg-answer-blue', text: 'text-smoke', key: 'shadow-[0_6px_0_theme(colors.answer.blue-dark)]' },
  { symbol: '●', bg: 'bg-answer-amber', text: 'text-navy', key: 'shadow-[0_6px_0_theme(colors.answer.amber-dark)]' },
  { symbol: '■', bg: 'bg-answer-green', text: 'text-smoke', key: 'shadow-[0_6px_0_theme(colors.answer.green-dark)]' },
] as const;
