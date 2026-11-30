export function consumption(current: number, previous: number) {
  if (
    !Number.isInteger(current) ||
    !Number.isInteger(previous) ||
    previous < 0 ||
    current < previous
  )
    throw new Error('Lecturas inválidas');
  return current - previous;
}
export function amountMinor(volume: number, rate: number) {
  if (!Number.isInteger(volume) || !Number.isInteger(rate) || volume < 0 || rate < 0)
    throw new Error('Importe inválido');
  return volume * rate;
}
