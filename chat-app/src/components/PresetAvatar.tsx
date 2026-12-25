import { GraduationCap } from "lucide-react";

// Preset avatar — gradient + graduation icon, no personal photos.
export const PRESET_GRADIENTS: Record<string, string> = {
  sunset: "linear-gradient(135deg,#fb923c,#e11d48)",
  ocean: "linear-gradient(135deg,#38bdf8,#2563eb)",
  forest: "linear-gradient(135deg,#4ade80,#059669)",
  grape: "linear-gradient(135deg,#c084fc,#7c3aed)",
  midnight: "linear-gradient(135deg,#64748b,#0f172a)",
  peach: "linear-gradient(135deg,#fda4af,#f97316)",
  mint: "linear-gradient(135deg,#5eead4,#0d9488)",
  rose: "linear-gradient(135deg,#f9a8d4,#db2777)",
};

export function PresetAvatar({ preset, size = 46 }: { preset?: string | null; size?: number }) {
  const bg = (preset && PRESET_GRADIENTS[preset]) || PRESET_GRADIENTS.ocean;
  return (
    <div
      className="avatar"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.4,
        borderRadius: size * 0.32,
        background: bg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "#fff",
      }}
    >
      <GraduationCap size={size * 0.5} />
    </div>
  );
}
