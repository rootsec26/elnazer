import { supabase } from "./supabase";
import {
  setDynamicSystems,
  stageRowsToDynamicDefs,
  type StageCardLike,
} from "../constants/systems";

/**
 * Hydrates the dynamic-stage registry (src/constants/systems.ts) from the
 * `stage_cards` table and keeps it in sync via Supabase Realtime.
 *
 * Call `ensureStageSystemsLoaded()` once at app start (App.tsx) and/or from
 * `useStageCards` — it is idempotent and dedupes concurrent calls.
 */

const SELECT_COLUMNS =
  "id, name_ar, name_en, description_ar, description_en, badge_text_ar, badge_text_en, is_active";

let loadPromise: Promise<void> | null = null;
let realtimeChannel: ReturnType<typeof supabase.channel> | null = null;

async function fetchAndRegister(): Promise<void> {
  try {
    const { data, error } = await supabase
      .from("stage_cards")
      .select(SELECT_COLUMNS);
    if (error) {
      console.warn("[stageSystems] Failed to load stage cards:", error.message);
      return;
    }
    setDynamicSystems(stageRowsToDynamicDefs((data as StageCardLike[]) ?? []));
  } catch (err) {
    console.warn("[stageSystems] Failed to load stage cards:", err);
  }
}

export function ensureStageSystemsLoaded(): Promise<void> {
  if (!loadPromise) {
    loadPromise = (async () => {
      await fetchAndRegister();

      // Keep the registry fresh for the rest of the session (new stages,
      // renames, visibility toggles, deletes, reorders).
      if (!realtimeChannel) {
        try {
          realtimeChannel = supabase
            .channel("stage_systems_registry")
            .on(
              "postgres_changes",
              { event: "*", schema: "public", table: "stage_cards" },
              () => {
                fetchAndRegister();
              }
            )
            .subscribe();
        } catch (err) {
          console.warn("[stageSystems] Realtime subscription failed:", err);
        }
      }
    })();
  }
  return loadPromise;
}
