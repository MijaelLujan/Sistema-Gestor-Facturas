export const months = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];
export const period = (v: { month: number; year: number }) => `${months[v.month - 1]} ${v.year}`;
export const monthKey = (v: { month: number; year: number }) =>
  `${v.year}-${String(v.month).padStart(2, '0')}`;
export const money = (minor: number) =>
  `Bs ${(minor / 100).toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\.(\d{2})$/, ',$1')}`;
export const civilDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d} ${months[m - 1].slice(0, 3).toLowerCase()} ${y}`;
};
export const comparison = (volume: number, previous: number | null) =>
  previous === null
    ? 'Sin un mes anterior para comparar.'
    : volume === previous
      ? 'El mismo consumo que el mes anterior.'
      : `${Math.abs(volume - previous)} m³ ${volume < previous ? 'menos' : 'más'} que el mes anterior.`;
