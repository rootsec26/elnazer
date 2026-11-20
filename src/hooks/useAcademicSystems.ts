import { useEffect, useMemo, useSyncExternalStore } from "react";
import { ensureStageSystemsLoaded } from "../lib/stageSystems";
import {
  getAllSystems,
  getAcademicLevelOptions,
  getDynamicSystems,
  subscribeDynamicSystems,
  type SystemDef,
  type AcademicLevelOption,
} from "../constants/systems";

/**
 * Subscribes a component to the dynamic-stage registry and kicks off the
 * initial load. Returns every academic system (4 core + dynamic stages)
 * and every selectable academic-level option (canonical levels + stage slugs).
 *
 * Dynamic entries appear as soon as the stage_cards rows load — components
 * re-render automatically on any stage change via Realtime.
 */
export function useAcademicSystems(): {
  systems: SystemDef[];
  levelOptions: AcademicLevelOption[];
  dynamicSystems: ReturnType<typeof getDynamicSystems>;
} {
  const dynamicSystems = useSyncExternalStore(
    subscribeDynamicSystems,
    getDynamicSystems
  );

  useEffect(() => {
    ensureStageSystemsLoaded();
  }, []);

  const systems = useMemo(() => getAllSystems(), [dynamicSystems]);
  const levelOptions = useMemo(() => getAcademicLevelOptions(), [dynamicSystems]);

  return { systems, levelOptions, dynamicSystems };
}
