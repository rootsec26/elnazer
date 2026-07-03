import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Lock, Unlock, Check, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function SecretRoomPasswordSetter() {
  const { adminRole } = useAuth();
  const [password, setPassword] = useState('');
  const [current, setCurrent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Helper to hash password using SHA-256
  const hashPassword = async (plain: string): Promise<string> => {
    const encoder = new TextEncoder();
    const data = encoder.encode(plain);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  };

  // Fetch current hashed password when component mounts
  useEffect(() => {
    const fetch = async () => {
      try {
        const { data, error } = await supabase.rpc('get_secret_room_password');
        if (error) throw error;
        setCurrent(data?.password ?? null);
      } catch (err) {
        console.error('Error fetching password', err);
      }
    };
    fetch();
  }, []);

  const handleSave = async () => {
    if (!password) return;
    setLoading(true);
    setMessage(null);
    try {
      const hashed = await hashPassword(password);
      const { error } = await supabase.rpc('set_secret_room_password', { p_password: hashed });
      if (error) throw error;
      setCurrent(hashed);
      setMessage('✅ تم حفظ كلمة المرور المشفرة');
      setPassword('');
    } catch (err) {
      console.error(err);
      setMessage('⚠️ فشل حفظ كلمة المرور');
    } finally {
      setLoading(false);
    }
  };

  // Only visible to super admin
  if (adminRole !== 'super_admin') {
    return null;
  }

  return (
    <div className="bg-[#111111] border border-gray-800 rounded-xl p-6 mb-6">
      <h3 className="text-xl font-bold text-white mb-2">إعداد كلمة مرور الغرفة السرية</h3>
      <p className="text-brand-gray mb-4">
        {current ? `كلمة المرور المشفرة الحالية: ${current}` : 'لا توجد كلمة مرور حالياً'}
      </p>
      <div className="flex gap-2 mb-4">
        <input
          type="text"
          placeholder="أدخل كلمة مرور جديدة"
          value={password}
          onChange={e => setPassword(e.target.value)}
          className="flex-1 px-4 py-2 bg-[#0a0a0a] border border-gray-700 rounded-lg text-white focus:border-brand-gold focus:outline-none"
        />
        <button
          onClick={handleSave}
          disabled={loading || !password}
          className="px-4 py-2 bg-brand-gold text-black font-bold rounded-lg hover:bg-brand-gold-bright transition"
        >
          حفظ
        </button>
      </div>
      {message && (
        <div className={`p-2 rounded ${message.startsWith('✅') ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400' : 'bg-red-500/10 border border-red-500/30 text-red-400'}`}>
          {message}
        </div>
      )}
    </div>
  );
}
