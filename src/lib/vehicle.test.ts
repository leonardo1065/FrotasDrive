import { describe, expect, it } from 'vitest';
import { vehicleLabel, vehicleTypes } from './vehicle';

describe('tipos de veículo', () => {
  it('apresenta os valores aceitos pelo cadastro', () => {
    expect(vehicleTypes.map(([value]) => value)).toEqual(['carro', 'moto', 'van', 'caminhao', 'outro']);
    expect(vehicleLabel('caminhao')).toBe('Caminhão');
  });
  it('permite exibir fichas antigas sem veículo', () => {
    expect(vehicleLabel(null)).toBe('—');
    expect(vehicleLabel('desconhecido')).toBe('—');
  });
});
