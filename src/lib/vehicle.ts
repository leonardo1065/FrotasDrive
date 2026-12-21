export const vehicleTypes = [
  ['carro', 'Carro'], ['moto', 'Moto'], ['van', 'Van'],
  ['caminhao', 'Caminhão'], ['outro', 'Outro'],
] as const;

export type VehicleType = typeof vehicleTypes[number][0];
export function vehicleLabel(value: string | null | undefined) {
  return vehicleTypes.find(([key]) => key === value)?.[1] ?? '—';
}
