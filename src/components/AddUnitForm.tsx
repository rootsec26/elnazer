import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { ACADEMIC_SYSTEMS, getGradeLabels, SystemId, GradeId } from '../constants/systems';
import { useLanguage } from '../contexts/LanguageContext';

interface AddUnitFormProps {
  levelId: number;
}

interface LevelOption {
  value: string;
  labelEn: string;
  labelAr: string;
}

/**
 * AddUnitForm – Admin component to create a new unit for a specific level.
 * After successful creation, it redirects back to the admin dashboard.
 */
export const AddUnitForm: React.FC<AddUnitFormProps> = ({ levelId }) => {
  const { language } = useLanguage();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [orderIndex, setOrderIndex] = useState(0);
  const [systemId, setSystemId] = useState<SystemId>('general');
  const [selectedGrade, setSelectedGrade] = useState<GradeId>('1');
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const isRtl = language === 'ar';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const gradeLabels = getGradeLabels(selectedGrade, systemId, language === 'ar' ? 'ar' : 'en');
    const academicLevel = gradeLabels.labelEn;

    const { data, error: dbError } = await supabase.from('units').insert([
      {
        level_id: levelId,
        title,
        description,
        order_index: orderIndex,
        system: systemId,
      },
    ]);

    if (dbError) {
      setError(dbError.message);
    } else {
      navigate('/admin');
    }
  };

  // Compute available grades based on selected system
  const system = ACADEMIC_SYSTEMS.find((s) => s.id === systemId);
  const availableGrades = system ? system.grades : ['1', '2', '3'];

  const gradeOptions: LevelOption[] = availableGrades.map((grade) => {
    const labels = getGradeLabels(grade, systemId, language === 'ar' ? 'ar' : 'en');
    return {
      value: grade,
      labelEn: labels.title,
      labelAr: labels.description,
    };
  });

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-md rtl:direction-rtl rtl:text-align-right">
      <h2 className="text-xl font-semibold {isRtl ? 'text-right' : ''}">Add New Unit</h2>

      {error && <p className="text-red-600 dark:text-red-400">{error}</p>}

      <div>
        <label className="block font-medium text-zinc-300 dark:text-slate-200 rtl:text-right">Title</label>
        <input
          type="text"
          value={title}
          onChange={e => setTitle(e.target.value)}
          required
          className="w-full bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
        />
      </div>

      <div>
        <label className="block font-medium text-zinc-300 dark:text-slate-200 rtl:text-right">Description</label>
        <textarea
          value={description}
          onChange={e => setDescription(e.target.value)}
          className="w-full bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
        />
      </div>

      <div>
        <label className="block font-medium text-zinc-300 dark:text-slate-200 rtl:text-right">Academic System</label>
        <select
          value={systemId}
          onChange={e => setSystemId(e.target.value as SystemId)}
          className="w-full bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 dark:text-slate-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
        >
          {ACADEMIC_SYSTEMS.map((sys) => (
            <option key={sys.id} value={sys.id}>
              {sys.id === "general" ? "General Secondary" :
               sys.id === "azhari" ? "Azhari Secondary" :
               sys.id === "baccalaureate" ? "Baccalaureate" :
               "Preparatory"}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block font-medium text-zinc-300 dark:text-slate-200 rtl:text-right">Grade Level</label>
        <select
          value={selectedGrade}
          onChange={e => setSelectedGrade(e.target.value as GradeId)}
          className="w-full bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 dark:text-slate-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
        >
          {gradeOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {isRtl ? opt.labelAr : opt.labelEn}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block font-medium text-zinc-300 dark:text-slate-200 rtl:text-right">Order Index</label>
        <input
          type="number"
          value={orderIndex}
          onChange={e => setOrderIndex(parseInt(e.target.value, 10))}
          className="w-full bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
        />
      </div>

      <button
        type="submit"
        className="px-4 py-2 bg-amber-500 text-white rounded hover:bg-amber-600 rtl:float-right"
      >
        Add Unit
      </button>
    </form>
  );
};