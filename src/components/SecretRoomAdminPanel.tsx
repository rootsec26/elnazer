import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { updateSecretRoomPassword, generateSecretRoomCodes, getSecretRoomCodes, SecretRoomCode } from '../lib/secretRoom';
import { Key, Plus, Copy, Check, Shield } from 'lucide-react';

const GRADES = [
  { id: 'Grade10', label: 'الصف الأول الثانوي' },
  { id: 'Grade11', label: 'الصف الثاني الثانوي' },
  { id: 'Grade12', label: 'الصف الثالث الثانوي' },
];

export function SecretRoomAdminPanel() {
  const { adminRole, user } = useAuth();
  const [activeTab, setActiveTab] = useState('Grade10');
  const [password, setPassword] = useState('');
  const [codesCount, setCodesCount] = useState(10);
  const [codes, setCodes] = useState<SecretRoomCode[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  useEffect(() => {
    if (adminRole === 'admin' || adminRole === 'super_admin') {
      fetchCodes(activeTab);
    }
  }, [activeTab, adminRole]);

  const fetchCodes = async (year: string) => {
    setLoading(true);
    const fetched = await getSecretRoomCodes(year);
    setCodes(fetched);
    setLoading(false);
  };

  const handleUpdatePassword = async () => {
    if (!password) return;
    setLoading(true);
    const res = await updateSecretRoomPassword(activeTab, password);
    if (res.success) {
      setMessage({ type: 'success', text: 'تم تحديث كلمة المرور بنجاح!' });
      setPassword('');
    } else {
      setMessage({ type: 'error', text: res.error || 'فشل تحديث كلمة المرور' });
    }
    setLoading(false);
  };

  const handleGenerateCodes = async () => {
    if (!user) return;
    setLoading(true);
    const res = await generateSecretRoomCodes(activeTab, codesCount, user.id);
    if (res.success) {
      setMessage({ type: 'success', text: `تم إنشاء ${codesCount} كود بنجاح!` });
      await fetchCodes(activeTab);
    } else {
      setMessage({ type: 'error', text: res.error || 'فشل إنشاء الأكواد' });
    }
    setLoading(false);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setMessage({ type: 'success', text: 'تم نسخ الكود!' });
  };

  // Restrict to admins only
  if (adminRole !== 'admin' && adminRole !== 'super_admin') {
    return null;
  }

  return (
    <div className="bg-[#111111] border border-gray-800 rounded-xl p-6 mb-6">
      <div className="flex items-center gap-3 mb-6">
        <Shield className="text-brand-gold w-6 h-6" />
        <h3 className="text-xl font-bold text-white">إدارة الغرفة السرية</h3>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
        {GRADES.map(grade => (
          <button
            key={grade.id}
            onClick={() => setActiveTab(grade.id)}
            className={`px-4 py-2 rounded-lg whitespace-nowrap transition-colors ${
              activeTab === grade.id 
                ? 'bg-brand-gold text-black font-bold' 
                : 'bg-[#0a0a0a] text-brand-gray hover:bg-white/5 border border-gray-800'
            }`}
          >
            {grade.label}
          </button>
        ))}
      </div>

      {/* Messaging */}
      {message && (
        <div className={`p-3 rounded-lg mb-4 text-sm ${
          message.type === 'success' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' : 'bg-red-500/10 text-red-400 border border-red-500/30'
        }`}>
          {message.text}
        </div>
      )}

      {/* Controls Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {/* Password Setter */}
        <div className="bg-[#0a0a0a] p-5 rounded-lg border border-gray-800">
          <h4 className="text-white font-semibold flex items-center gap-2 mb-4">
            <Key className="w-4 h-4 text-brand-gray" />
            تعيين كلمة مرور الدخول
          </h4>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="كلمة المرور الجديدة"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="flex-1 px-3 py-2 bg-[#111111] border border-gray-700 rounded-lg text-white focus:border-brand-gold focus:outline-none"
            />
            <button
              onClick={handleUpdatePassword}
              disabled={loading || !password}
              className="px-4 py-2 bg-brand-gold text-black font-semibold rounded-lg hover:bg-brand-gold-bright transition disabled:opacity-50"
            >
              حفظ
            </button>
          </div>
        </div>

        {/* Code Generator */}
        <div className="bg-[#0a0a0a] p-5 rounded-lg border border-gray-800">
          <h4 className="text-white font-semibold flex items-center gap-2 mb-4">
            <Plus className="w-4 h-4 text-brand-gray" />
            توليد أكواد وصول ديناميكية
          </h4>
          <div className="flex gap-2">
            <input
              type="number"
              min="1"
              max="100"
              value={codesCount}
              onChange={e => setCodesCount(parseInt(e.target.value) || 1)}
              className="w-24 px-3 py-2 bg-[#111111] border border-gray-700 rounded-lg text-white focus:border-brand-gold focus:outline-none"
            />
            <button
              onClick={handleGenerateCodes}
              disabled={loading}
              className="flex-1 px-4 py-2 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-500 transition disabled:opacity-50"
            >
              إنشاء {codesCount} كود
            </button>
          </div>
        </div>
      </div>

      {/* Codes Log Table */}
      <div>
        <h4 className="text-white font-semibold mb-4 border-b border-gray-800 pb-2">سجل الأكواد - {GRADES.find(g => g.id === activeTab)?.label}</h4>
        
        {loading && codes.length === 0 ? (
          <p className="text-brand-gray text-center py-4">جاري التحميل...</p>
        ) : codes.length === 0 ? (
          <p className="text-brand-gray text-center py-4 bg-[#0a0a0a] rounded-lg border border-gray-800">لا توجد أكواد مولدة لهذه السنة الدراسية</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-gray-800">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#0a0a0a] text-brand-gray">
                <tr>
                  <th className="p-3 font-medium text-right">الكود</th>
                  <th className="p-3 font-medium text-right">الحالة</th>
                  <th className="p-3 font-medium text-right">معرف الطالب (المستخدم)</th>
                  <th className="p-3 font-medium text-right">تاريخ الاستخدام</th>
                  <th className="p-3 font-medium text-center">نسخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800 bg-[#111111]">
                {codes.map(code => (
                  <tr key={code.id} className="hover:bg-white/5 transition-colors">
                    <td className="p-3 text-white font-mono">{code.code}</td>
                    <td className="p-3">
                      {code.is_used ? (
                        <span className="px-2 py-1 bg-red-500/20 text-red-400 rounded text-xs">مُستخدَم</span>
                      ) : (
                        <span className="px-2 py-1 bg-emerald-500/20 text-emerald-400 rounded text-xs">فعّال</span>
                      )}
                    </td>
                    <td className="p-3 text-brand-gray font-mono text-xs max-w-[150px] truncate" title={code.used_by_student_id || ''}>
                      {code.used_by_student_id || '-'}
                    </td>
                    <td className="p-3 text-brand-gray">
                      {code.used_at ? new Date(code.used_at).toLocaleString('ar-EG') : '-'}
                    </td>
                    <td className="p-3 text-center">
                      <button onClick={() => copyToClipboard(code.code)} className="text-brand-gray hover:text-white transition">
                        <Copy className="w-4 h-4 mx-auto" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
