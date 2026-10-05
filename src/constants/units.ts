// Units configuration for Secondary Education System

export const SECONDARY_LEVELS = [
  { value: "1st Secondary", label: "1st Secondary", color: "blue" },
  { value: "2nd Secondary", label: "2nd Secondary", color: "amber" },
  { value: "3rd Secondary", label: "3rd Secondary", color: "purple" },
  { value: "Azhari 1st Secondary", label: "Azhari 1st Secondary", color: "blue" },
  { value: "Azhari 2nd Secondary", label: "Azhari 2nd Secondary", color: "amber" },
  { value: "Azhari 3rd Secondary", label: "Azhari 3rd Secondary", color: "purple" },
  { value: "Baccalaureate 2nd Secondary", label: "Baccalaureate 2nd Secondary", color: "amber" },
  { value: "1st Preparatory", label: "1st Preparatory", color: "blue" },
  { value: "2nd Preparatory", label: "2nd Preparatory", color: "amber" },
  { value: "3rd Preparatory", label: "3rd Preparatory", color: "purple" },
] as const;

export const UNITS = [
  { value: "Unit 1", label: "Unit 1", number: 1 },
  { value: "Unit 2", label: "Unit 2", number: 2 },
  { value: "Unit 3", label: "Unit 3", number: 3 },
  { value: "Unit 4", label: "Unit 4", number: 4 },
  { value: "Unit 5", label: "Unit 5", number: 5 },
  { value: "Unit 6", label: "Unit 6", number: 6 },
  { value: "Unit 7", label: "Unit 7 (Review)", number: 7 },
] as const;

export type SecondaryLevel = (typeof SECONDARY_LEVELS)[number]["value"];
export type UnitName = (typeof UNITS)[number]["value"];

// Helper functions
export const getUnitsForLevel = (level: SecondaryLevel) => {
  // All levels have the same units structure
  return UNITS;
};

export const getLevelColor = (level: SecondaryLevel) => {
  const colors: Record<string, { gradient: string; border: string; accent: string; bg: string; hex: string }> = {
    "1st Secondary": {
      gradient: "from-blue-500/20 to-blue-600/5",
      border: "border-blue-500/30",
      accent: "text-blue-600",
      bg: "bg-blue-500/10",
      hex: "#3B82F6",
    },
    "2nd Secondary": {
      gradient: "from-amber-500/20 to-amber-600/5",
      border: "border-amber-500/30",
      accent: "text-amber-600",
      bg: "bg-amber-500/10",
      hex: "#F59E0B",
    },
    "3rd Secondary": {
      gradient: "from-purple-500/20 to-purple-600/5",
      border: "border-purple-500/30",
      accent: "text-purple-600",
      bg: "bg-purple-500/10",
      hex: "#8B5CF6",
    },
    "Azhari 1st Secondary": {
      gradient: "from-blue-500/20 to-blue-600/5",
      border: "border-blue-500/30",
      accent: "text-blue-600",
      bg: "bg-blue-500/10",
      hex: "#3B82F6",
    },
    "Azhari 2nd Secondary": {
      gradient: "from-amber-500/20 to-amber-600/5",
      border: "border-amber-500/30",
      accent: "text-amber-600",
      bg: "bg-amber-500/10",
      hex: "#F59E0B",
    },
    "Azhari 3rd Secondary": {
      gradient: "from-purple-500/20 to-purple-600/5",
      border: "border-purple-500/30",
      accent: "text-purple-600",
      bg: "bg-purple-500/10",
      hex: "#8B5CF6",
    },
    "Baccalaureate 2nd Secondary": {
      gradient: "from-amber-500/20 to-amber-600/5",
      border: "border-amber-500/30",
      accent: "text-amber-600",
      bg: "bg-amber-500/10",
      hex: "#F59E0B",
    },
    "1st Preparatory": {
      gradient: "from-blue-500/20 to-blue-600/5",
      border: "border-blue-500/30",
      accent: "text-blue-600",
      bg: "bg-blue-500/10",
      hex: "#3B82F6",
    },
    "2nd Preparatory": {
      gradient: "from-amber-500/20 to-amber-600/5",
      border: "border-amber-500/30",
      accent: "text-amber-600",
      bg: "bg-amber-500/10",
      hex: "#F59E0B",
    },
    "3rd Preparatory": {
      gradient: "from-purple-500/20 to-purple-600/5",
      border: "border-purple-500/30",
      accent: "text-purple-600",
      bg: "bg-purple-500/10",
      hex: "#8B5CF6",
    },
  };
  return colors[level] || colors["1st Secondary"];
};

export const getUnitNumber = (unitName: UnitName): number => {
  const unit = UNITS.find((u) => u.value === unitName);
  return unit?.number || 1;
};
