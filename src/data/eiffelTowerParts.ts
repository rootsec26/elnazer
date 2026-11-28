/**
 * Data model for the interactive 3D Eiffel Tower section.
 * Populated in a later step — describes each part of the tower.
 */
export interface EiffelTowerPart {
  id: string;
  nameAr: string;
  nameEn: string;
  /** Position in tower-local space (meters, origin at ground center). */
  position: [number, number, number];
  /** Optional description shown in the info panel. */
  descriptionAr?: string;
  descriptionEn?: string;
  /** Optional link to a 3D model in /models. */
  model?: string;
}

export const eiffelTowerParts: EiffelTowerPart[] = [];
