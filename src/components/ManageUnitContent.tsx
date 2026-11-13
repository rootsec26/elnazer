import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

/**
 * Admin interface to list, add, edit, and delete content items for a specific unit.
 * Supports three types: video, file, quiz.
 */
export const ManageUnitContent: React.FC = () => {
  const { unitId } = useParams<{ unitId: string }>();
  const navigate = useNavigate();

  const [unitTitle, setUnitTitle] = useState('');
  const [items, setItems] = useState<any[]>([]);
  const [newItem, setNewItem] = useState({
    title: '',
    type: 'video' as 'video' | 'file' | 'quiz',
    url: '',
    embed_code: '',
    order_index: 0,
  });
  const [error, setError] = useState<string | null>(null);

  // Load unit title and existing content items
  useEffect(() => {
    if (!unitId) return;

    const fetchData = async () => {
      const { data: unit, error: unitErr } = await supabase
        .from('units')
        .select('title')
        .eq('id', unitId)
        .single();

      if (unitErr) {
        setError(unitErr.message);
        return;
      }
      setUnitTitle(unit.title);

      const { data: itemsData, error: itemsErr } = await supabase
        .from('content_items')
        .select('*')
        .eq('unit_id', unitId)
        .order('order_index');

      if (itemsErr) {
        setError(itemsErr.message);
        return;
      }
      setItems(itemsData);
    };

    fetchData();
  }, [unitId]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!unitId) return;

    const { data, error: dbError } = await supabase.from('content_items').insert([
      {
        unit_id: parseInt(unitId, 10),
        title: newItem.title,
        type: newItem.type,
        url: newItem.url,
        embed_code: newItem.embed_code,
        order_index: newItem.order_index,
      },
    ]);

    if (dbError) {
      setError(dbError.message);
    } else {
      const inserted = data as any[];
      if (inserted && inserted.length > 0) {
        setItems([...items, inserted[0]]);
      }
      setNewItem({
        title: '',
        type: 'video',
        url: '',
        embed_code: '',
        order_index: 0,
      });
    }
  };

  const handleDelete = async (itemId: number) => {
    const { error: dbError } = await supabase.from('content_items').delete().eq('id', itemId);
    if (dbError) {
      setError(dbError.message);
    } else {
      setItems(items.filter(i => i.id !== itemId));
    }
  };

  return (
    <div className="p-4">
      <h2 className="text-2xl font-bold mb-4">Manage Content for Unit: {unitTitle}</h2>

      {error && <p className="text-red-600 dark:text-red-400">{error}</p>}

      <ul className="space-y-2 mb-6">
        {items.map(item => (
          <li key={item.id} className="flex justify-between items-center border p-2 rounded">
            <div>
              <strong>{item.title}</strong> ({item.type})
            </div>
            <button
              onClick={() => handleDelete(item.id)}
              className="px-2 py-1 bg-red-500 text-white rounded hover:bg-red-600"
            >
              Delete
            </button>
          </li>
        ))}
      </ul>

      <form onSubmit={handleAdd} className="space-y-4 max-w-lg">
        <h3 className="text-xl font-semibold">Add New Content Item</h3>

        <div>
          <label className="block font-medium text-zinc-300 dark:text-slate-200">Title</label>
          <input
            type="text"
            value={newItem.title}
            onChange={e => setNewItem({ ...newItem, title: e.target.value })}
            required
            className="mt-1 block w-full border border-zinc-800 rounded-lg p-2 bg-zinc-950/50 backdrop-blur-sm text-zinc-100 dark:text-slate-200 placeholder-zinc-500 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
          />
        </div>

        <div>
          <label className="block font-medium text-zinc-300 dark:text-slate-200">Type</label>
          <select
            value={newItem.type}
            onChange={e => setNewItem({ ...newItem, type: e.target.value as any })}
            className="mt-1 block w-full border border-zinc-800 rounded-lg p-2 bg-zinc-900 text-zinc-100 dark:text-slate-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
          >
            <option value="video" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">Video</option>
            <option value="file" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">File</option>
            <option value="quiz" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">Quiz</option>
          </select>
        </div>

        <div>
          <label className="block font-medium text-zinc-300 dark:text-slate-200">URL / Embed Code</label>
          <textarea
            value={newItem.url}
            onChange={e => setNewItem({ ...newItem, url: e.target.value })}
            className="mt-1 block w-full border border-zinc-800 rounded-lg p-2 bg-zinc-950/50 backdrop-blur-sm text-zinc-100 dark:text-slate-200 placeholder-zinc-500 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
            rows={3}
          />
        </div>

        <div>
          <label className="block font-medium text-zinc-300 dark:text-slate-200">Order Index</label>
          <input
            type="number"
            value={newItem.order_index}
            onChange={e => setNewItem({ ...newItem, order_index: parseInt(e.target.value, 10) })}
            className="mt-1 block w-full border border-zinc-800 rounded-lg p-2 bg-zinc-950/50 backdrop-blur-sm text-zinc-100 dark:text-slate-200 placeholder-zinc-500 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
          />
        </div>

        <button
          type="submit"
          className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
        >
          Add Content Item
        </button>
      </form>

      <button
        onClick={() => navigate('/admin')}
        className="mt-6 px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700"
      >
        Back to Admin Dashboard
      </button>
    </div>
  );
};