import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import {
  getGradeLabels,
  getContentLevel,
  getContentLevelDisplay,
  getSystemDef,
  getSystemLabels,
  resolveContentLevel,
  SystemId,
  GradeId,
} from "../constants/systems";
import { useAcademicSystems } from "../hooks/useAcademicSystems";
import { useLanguage } from "../contexts/LanguageContext";
import {
  Plus,
  Trash2,
  Edit,
  BookOpen,
  GraduationCap,
  Search,
  Save,
  X,
  Layers,
  ChevronDown,
} from "lucide-react";
import { Button } from "./ui/Button";
import { ImagePicker } from "./ImagePicker";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/Card";

interface Unit {
  id: string;
  secondary_level: string;
  unit_name: string;
  unit_number: number | null;
  description: string | null;
  image_url?: string | null;
  system: string | null;
}

interface UnitFormData {
  unit_name: string;
  unit_number: string;
  description: string;
  image_url: string;
}

const EMPTY_FORM: UnitFormData = {
  unit_name: "",
  unit_number: "",
  description: "",
  image_url: "",
};

export function UnitsManagementTab() {
  const { isAdmin, adminRole } = useAuth();
  const { language } = useLanguage();
  const isRtl = language === "ar";
  const { systems } = useAcademicSystems();
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<string>("");
  const [selectedSystem, setSelectedSystem] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState("");
  
  const [formSystem, setFormSystem] = useState<SystemId>("general");
  const [formGrade, setFormGrade] = useState<GradeId>("1");
  const [formData, setFormData] = useState<UnitFormData>(EMPTY_FORM);

  const canManage = isAdmin && (adminRole === "admin" || adminRole === "super_admin" || adminRole === "doctor");

  useEffect(() => {
    loadUnits();
  }, []);

  // Keep the selected grade valid whenever the academic system changes.
  useEffect(() => {
    const currentSystem = getSystemDef(formSystem);
    if (!currentSystem) return;
    const allowedGrades = currentSystem.grades;
    if (!allowedGrades.includes(formGrade)) {
      setFormGrade(currentSystem.defaultGrade);
    }
  }, [formSystem, formGrade]);

  const resetForm = (system: SystemId = "general", grade: GradeId = "1") => {
    setFormData(EMPTY_FORM);
    setFormSystem(system);
    setFormGrade(grade);
  };

  const getUnitSystem = (unit: Unit): string =>
    resolveContentLevel(unit.secondary_level)?.systemId || unit.system || "general";

  const loadUnits = async () => {
    setLoading(true);
    let query = supabase
      .from("units")
      .select("*");

    if (selectedLevel) {
      query = query.eq("secondary_level", selectedLevel);
    }

    const { data, error } = await query
      .order("secondary_level")
      .order("unit_number", { ascending: true, nullsFirst: false });
    
    if (!error && data) {
      const filtered = selectedSystem
        ? data.filter((unit: any) => getUnitSystem(unit as Unit) === selectedSystem)
        : data;
      setUnits(filtered);
    }
    setLoading(false);
  };

  // Compute available grades based on selected system
  const system = getSystemDef(formSystem);
  const availableFormGrades = system ? system.grades : ["1", "2", "3"];

  const formGradeOptions = availableFormGrades.map((grade) => {
    const labels = getGradeLabels(grade, formSystem, language === "ar" ? "ar" : "en");
    return { value: grade, label: labels.title };
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) {
      alert("Only admins can manage units");
      return;
    }

    // Resolve the canonical content level from the current system + grade pair.
    // This is what every other screen (levels, units, quizzes) queries against.
    const secondaryLevel = getContentLevel(formSystem, formGrade);
    if (!secondaryLevel) {
      alert("Please select a valid academic system and grade");
      return;
    }

    const parsedUnitNumber = formData.unit_number
      ? parseInt(formData.unit_number, 10)
      : null;
    const unitNumber =
      parsedUnitNumber !== null && !Number.isNaN(parsedUnitNumber)
        ? parsedUnitNumber
        : null;

    const unitData = {
      secondary_level: secondaryLevel,
      unit_name: formData.unit_name.trim(),
      unit_number: unitNumber,
      description: formData.description.trim() || null,
      image_url: formData.image_url.trim() || null,
      system: formSystem,
    };

    try {
      if (editingUnit) {
        const { error } = await supabase
          .from("units")
          .update(unitData)
          .eq("id", editingUnit.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("units").insert([unitData]);
        if (error) throw error;
      }

      setShowAddModal(false);
      setEditingUnit(null);
      resetForm();
      loadUnits();
    } catch (err: any) {
      console.error("Supabase error message:", err?.message);
      console.error("Supabase error details:", err?.details);
      alert(err?.message || "Failed to save unit");
    }
  };

  const handleDelete = async (unitId: string) => {
    if (!canManage) {
      alert("Only admins can delete units");
      return;
    }
    if (!confirm("Are you sure you want to delete this unit?")) return;

    try {
      const { error } = await supabase.from("units").delete().eq("id", unitId);
      if (error) throw error;
      // Optimistic UI: remove from state immediately
      setUnits(prev => prev.filter(unit => unit.id !== unitId));
    } catch (err) {
      console.error("Error deleting unit:", err);
      alert("Failed to delete unit");
    }
  };

  const handleEdit = (unit: Unit) => {
    const resolved = resolveContentLevel(unit.secondary_level);
    const unitSystem =
      unit.system && systems.some((s) => s.id === unit.system)
        ? (unit.system as SystemId)
        : resolved?.systemId || "general";
    const fallbackGrade = getSystemDef(unitSystem)?.defaultGrade || "1";

    setEditingUnit(unit);
    setFormSystem(unitSystem);
    setFormGrade(resolved?.gradeId || fallbackGrade);
    setFormData({
      unit_name: unit.unit_name,
      unit_number: unit.unit_number?.toString() || "",
      description: unit.description || "",
      image_url: unit.image_url || "",
    });
    setShowAddModal(true);
  };

  const filteredUnits = units.filter((unit) => {
    const term = searchTerm?.toLowerCase() || "";
    const matchesSearch =
      (unit.unit_name?.toLowerCase() || "").includes(term) ||
      (unit.description?.toLowerCase() || "").includes(term);
    const matchesLevel = !selectedLevel || unit.secondary_level === selectedLevel;
    const matchesSystem = !selectedSystem || getUnitSystem(unit) === selectedSystem;
    return matchesSearch && matchesLevel && matchesSystem;
  });

  const groupedUnits = filteredUnits.reduce((acc, unit) => {
    if (!acc[unit.secondary_level]) {
      acc[unit.secondary_level] = [];
    }
    acc[unit.secondary_level].push(unit);
    return acc;
  }, {} as Record<string, Unit[]>);

  if (!canManage) {
    return (
      <div className="p-8 text-center">
        <div className="text-red-500 text-lg">⚠️ Only admins can access this section</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rtl:direction-rtl">
        <div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Layers className="w-6 h-6 text-indigo-600" />
            {isRtl ? "إدارة الوحدات" : "Units Management"}
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 rtl:text-right">
            {isRtl ? "إدارة الوحدات عبر جميع المستويات الأكاديمية" : "Manage units across all academic levels"}
          </p>
        </div>
        <Button onClick={() => {
          setEditingUnit(null);
          resetForm();
          setShowAddModal(true);
        }} className="flex items-center gap-2">
          <Plus className="w-4 h-4" />
          {isRtl ? "وحدة جديدة" : "Add Unit"}
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4 rtl:direction-rtl">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
          <input
            type="text"
            placeholder={isRtl ? "البحث عن وحدات..." : "Search units..."}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800"
          />
        </div>
        <select
          value={selectedLevel}
          onChange={(e) => setSelectedLevel(e.target.value)}
          className="px-4 py-2 border border-zinc-800 bg-zinc-900 text-zinc-100 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rtl:text-right"
        >
          <option value="" className="bg-zinc-900 text-zinc-100">{isRtl ? "كل المستويات" : "All Levels"}</option>
          {Object.keys(groupedUnits).map((level) => (
            <option key={level} value={level} className="bg-zinc-900 text-zinc-100">
              {getContentLevelDisplay(level, language === "ar" ? "ar" : "en")}
            </option>
          ))}
        </select>
        <select
          value={selectedSystem}
          onChange={(e) => setSelectedSystem(e.target.value)}
          className="px-4 py-2 border border-zinc-800 bg-zinc-900 text-zinc-100 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rtl:text-right"
        >
          <option value="" className="bg-zinc-900 text-zinc-100">{isRtl ? "كل الأنظمة" : "All Systems"}</option>
          {systems.map((sys) => (
            <option key={sys.id} value={sys.id} className="bg-zinc-900 text-zinc-100">
              {getSystemLabels(sys.id, language === "ar" ? "ar" : "en").title}
            </option>
          ))}
        </select>
      </div>

      {/* Units List by Level */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        </div>
      ) : Object.keys(groupedUnits).length > 0 ? (
        <div className="space-y-6">
          {Object.entries(groupedUnits).map(([level, levelUnits]) => (
            <Card key={level}>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-indigo-500" />
                  {getContentLevelDisplay(level, language === "ar" ? "ar" : "en")}
                  <span className="text-sm font-normal text-zinc-500">
                    ({levelUnits.length} units)
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {levelUnits
                    .sort((a, b) => (a.unit_number || 999) - (b.unit_number || 999))
                    .map((unit) => (
                      <div
                        key={unit.id}
                        className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <BookOpen className="w-4 h-4 text-indigo-500" />
                          <div>
                            <div className="font-medium">
                              {unit.unit_number && `Unit ${unit.unit_number}: `}
                              {unit.unit_name}
                            </div>
                            {unit.description && (
                              <div className="text-sm text-zinc-500">{unit.description}</div>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleEdit(unit)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleDelete(unit.id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 text-zinc-500 rtl:text-center">
          <Layers className="w-12 h-12 mx-auto mb-4 text-gray-300" />
          <p>لا توجد وحدات. أنشئ أولى وحداتك للبدء.</p>
        </div>
      )}

      {/* Add/Edit Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 rtl:direction-rtl">
          <div className="bg-white dark:bg-gray-800 rounded-lg max-w-md w-full p-6 rtl:direction-rtl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">
                {editingUnit
                  ? (isRtl ? "تعديل وحدة" : "Edit Unit")
                  : (isRtl ? "إضافة وحدة جديدة" : "Add Unit")}
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1 text-zinc-300 rtl:text-right">
                  {isRtl ? "اسم النظام" : "Academic System"} *</label>
                <select
                  value={formSystem}
                  onChange={(e) =>
                    setFormSystem(e.target.value as SystemId)
                  }
                  required
                  className="w-full px-3 py-2 border border-zinc-800 bg-zinc-900 text-zinc-100 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rtl:text-right"
                >
                  {systems.map((sys) => (
                    <option key={sys.id} value={sys.id} className="bg-zinc-900 text-zinc-100">
                      {getSystemLabels(sys.id, language === "ar" ? "ar" : "en").title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1 text-zinc-300 rtl:text-right">
                  {isRtl ? "الصف الدراسي" : "Academic Level"} *</label>
                <select
                  value={formGrade}
                  onChange={(e) =>
                    setFormGrade(e.target.value as GradeId)
                  }
                  required
                  className="w-full px-3 py-2 border border-zinc-800 bg-zinc-900 text-zinc-100 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rtl:text-right"
                >
                  {formGradeOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1 text-zinc-300 rtl:text-right">
                  {isRtl ? "رقم الوحدة" : "Unit Number"}</label>
                <input
                  type="number"
                  value={formData.unit_number}
                  onChange={(e) =>
                    setFormData({ ...formData, unit_number: e.target.value })
                  }
                  placeholder={isRtl ? "مثال: 1" : "e.g., 1"}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 rtl:text-right"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1 text-zinc-300 rtl:text-right">
                  {isRtl ? "اسم الوحدة" : "Unit Name"} *</label>
                <input
                  type="text"
                  value={formData.unit_name}
                  onChange={(e) =>
                    setFormData({ ...formData, unit_name: e.target.value })
                  }
                  placeholder={isRtl ? "مثال: خلية حيوية" : "e.g., Cell Biology"}
                  required
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 rtl:text-right"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1 text-zinc-300 rtl:text-right">
                  {isRtl ? "وصف الوحدة (اختياري)" : "Description"}</label>
                <textarea
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  placeholder={isRtl ? "وصف اختياري" : "Brief description of the unit..."}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 rtl:text-right"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1 text-zinc-300 rtl:text-right">
                  {isRtl ? "صورة الغلاف (اختياري)" : "Cover Image (Optional)"}</label>
                <ImagePicker
                  value={formData.image_url}
                  onChange={(url) => setFormData({ ...formData, image_url: url })}
                  folder="masarx-unit-covers"
                  aspectClassName="aspect-[16/9]"
                />
              </div>

              <div className="flex gap-3 pt-2 rtl:flex-row-reverse">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 rtl:float-right"
                >
                  {isRtl ? "إلغاء" : "Cancel"}
                </Button>
                <Button type="submit" className="flex-1 rtl:float-right">
                  <Save className="w-4 h-4 mr-1" />
                  {isRtl ? "حفظ الوحدة" : (editingUnit ? "Update" : "Create")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}