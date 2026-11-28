import { create } from "zustand";
import * as THREE from "three";

/**
 * Shared hover/selection state for the interactive tower.
 * Zustand (not React context) because the R3F Canvas runs in its own
 * reconciler — context providers outside <Canvas> do not reach it.
 */
interface TowerState {
  hoveredPartId: string | null;
  selectedPartId: string | null;
  /** false when the section is scrolled out of view — pauses sky animation */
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

/**
 * Registry of the invisible hit-proxy meshes per partId.
 * Used to compute world-space Box3 bounds for camera framing.
 */
export const partProxyObjects = new Map<string, THREE.Object3D[]>();

export function registerProxy(partId: string, obj: THREE.Object3D) {
  const arr = partProxyObjects.get(partId) ?? [];
  if (!arr.includes(obj)) {
    arr.push(obj);
    partProxyObjects.set(partId, arr);
  }
}

export function unregisterProxy(partId: string, obj: THREE.Object3D) {
  const arr = partProxyObjects.get(partId);
  if (!arr) return;
  const i = arr.indexOf(obj);
  if (i >= 0) arr.splice(i, 1);
  if (arr.length === 0) partProxyObjects.delete(partId);
}

/** World-space bounding box covering all proxies of a part (null if none). */
export function getPartBounds(partId: string): THREE.Box3 | null {
  const arr = partProxyObjects.get(partId);
  if (!arr || arr.length === 0) return null;
  const box = new THREE.Box3();
  let has = false;
  for (const obj of arr) {
    obj.updateWorldMatrix(true, false);
    const b = new THREE.Box3().setFromObject(obj);
    if (!b.isEmpty()) {
      if (has) box.union(b);
      else box.copy(b);
      has = true;
    }
  }
  return has ? box : null;
}

/**
 * Registry of the real structure groups (legs/arches/platforms/shaft/antenna).
 * Used ONLY for the overview fit — hit proxies stay generous for picking.
 */
export const partStructureObjects = new Map<string, THREE.Object3D[]>();

export function registerStructurePart(partId: string, obj: THREE.Object3D) {
  const arr = partStructureObjects.get(partId) ?? [];
  if (!arr.includes(obj)) {
    arr.push(obj);
    partStructureObjects.set(partId, arr);
  }
}

export function unregisterStructurePart(partId: string, obj: THREE.Object3D) {
  const arr = partStructureObjects.get(partId);
  if (!arr) return;
  const i = arr.indexOf(obj);
  if (i >= 0) arr.splice(i, 1);
  if (arr.length === 0) partStructureObjects.delete(partId);
}

const structureGeomBox = new THREE.Box3();

/**
 * World-space bounds of a part's visible structure. Excludes hit proxies,
 * decorative glow/beacon meshes, and instanced beams (their extent is already
 * bounded by the corner columns, rings and platforms).
 */
export function getStructurePartBounds(partId: string): THREE.Box3 | null {
  const arr = partStructureObjects.get(partId);
  if (!arr || arr.length === 0) return null;
  const box = new THREE.Box3();
  let has = false;

  for (const obj of arr) {
    obj.updateWorldMatrix(true, true);
    obj.traverse((child) => {
      const data = child.userData as
        | { hitProxy?: boolean; excludeFromOverview?: boolean }
        | undefined;
      if (data?.hitProxy || data?.excludeFromOverview) return;
      if ((child as THREE.InstancedMesh).isInstancedMesh) return;

      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      const geom = mesh.geometry;
      if (geom.boundingBox === null) geom.computeBoundingBox();
      const gb = geom.boundingBox;
      if (!gb) return;

      structureGeomBox.copy(gb).applyMatrix4(mesh.matrixWorld);
      if (has) box.union(structureGeomBox);
      else box.copy(structureGeomBox);
      has = true;
    });
  }

  return has ? box : null;
}
