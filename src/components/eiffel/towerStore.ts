import { create } from "zustand";

/**
 * Shared hover/selection state for the interactive tower section.
 * `sceneInView` pauses decorative animation when scrolled away.
 */
interface TowerState {
  hoveredPartId: string | null;
  selectedPartId: string | null;
  /** false when the section is scrolled out of view */
  sceneInView: boolean;
  setHovered: (id: string | null) => void;
  select: (id: string | null) => void;
  setSceneInView: (v: boolean) => void;
}

export const useTowerStore = create<TowerState>((set) => ({
  hoveredPartId: null,
  selectedPartId: null,
  sceneInView: true,
  setHovered: (id) => set({ hoveredPartId: id }),
  select: (id) => set({ selectedPartId: id }),
  setSceneInView: (v) => set({ sceneInView: v }),
}));
