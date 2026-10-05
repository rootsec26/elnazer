import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { ACADEMIC_SYSTEMS } from '../constants/systems';
import { useLanguage } from '../contexts/LanguageContext';

interface AddUnitFormProps {
  levelId: number;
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
  const [systemId, setSystemId] = useState('general');
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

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
      // Redirect to admin dashboard or units list
      navigate('/admin');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-md">
      <h2 className="text-xl font-semibold">Add New Unit</h2>

      {error && <p className="text-red-600">{error}</p>}

      <div>
        <label className="block font-medium text-zinc-300">Title</label>
        <input
          type="text"
          value={title}
          onChange={e => setTitle(e.target.value)}
          required
          className="w-full bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 placeholder-zinc-500 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
        />
      </div>

      <div>
        <label className="block font-medium text-zinc-300">Description</label>
        <textarea
          value={description}
          onChange={e => setDescription(e.target.value)}
          className="w-full bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 placeholder-zinc-500 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
        />
      </div>

      <div>
        <label className="block font-medium text-zinc-300">Academic System</label>
        <select
          value={systemId}
          onChange={e => setSystemId(e.target.value)}
          className="w-full bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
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
        <label className="block font-medium text-zinc-300">Order Index</label>
        <input
          type="number"
          value={orderIndex}
          onChange={e => setOrderIndex(parseInt(e.target.value, 10))}
          className="w-full bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 placeholder-zinc-500 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
        />
      </div>

      <button
        type="submit"
className="px-4 py-2 bg-amber-500 text-white rounded hover:bg-amber-600"
      >
        Add Unit
      </button>
    </form>
  );
};