export enum NivelSoporte {
  N1 = 'N1',
  N2 = 'N2',
}

export const NivelSoporteEtiquetas: Record<NivelSoporte, string> = {
  [NivelSoporte.N1]: 'Practicante',
  [NivelSoporte.N2]: 'Administrador',
};