import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { updateSecretRoomPassword, generateSecretRoomCodes, getSecretRoomCodes, deleteSecretRoomCode, getStudentProfiles, SecretRoomCode } from '../lib/secretRoom';
import { Key, Plus, Copy, Check, Shield, Trash2 } from 'lucide-react';

const GRADES = [
  { id: 'Grade10', label: '1st Secondary' },
  { id: 'Grade11', label: '2nd Secondary' },
  { id: 'Grade12', label: '3rd Secondary' },
  { id: 'Azhari10', label: 'Azhari 1st Secondary' },
  { id: 'Azhari11', label: 'Azhari 2nd Secondary' },
  { id: 'Azhari12', label: 'Azhari 3rd Secondary' },
  { id: 'Bac2', label: 'Baccalaureate 2nd Secondary' },
  { id: 'Prep1', label: '1st Preparatory' },
  { id: 'Prep2', label: '2nd Preparatory' },
  { id: 'Prep3', label: '3rd Preparatory' },
];

export function SecretRoomAdminPanel() {
  const { language, t, dir } = useLanguage();
  const { adminRole, user } = useAuth();
  const tGradeLabel = (id: string): string =>
    language === "ar"
      ? (id === 'Grade10' ? 'أولى ثانوي' : id === 'Grade11' ? 'ثانية ثانوي' : 'ثالثة ثانوي')
      : (GRADES.find(g => g.id === id)?.label ?? id);
  const [activeTab, setActiveTab] = useState('Grade10');
  const [password, setPassword] = useState('');
  const [codesCount, setCodesCount] = useState(10);
  const [codes, setCodes] = useState<SecretRoomCode[]>([]);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [studentNames, setStudentNames] = useState<Map<string, { display_name: string | null; email: string | null }>>(new Map());

  useEffect(() => {
    if (adminRole === 'admin' || adminRole === 'super_admin') {
      fetchCodes(activeTab);
    }
  }, [activeTab, adminRole]);

  const fetchCodes = async (year: string) => {
    setLoading(true);
    const fetched = await getSecretRoomCodes(year);
    setCodes(fetched);

    // Resolve student names from public.profiles
    const usedIds = fetched
      .map(c => c.used_by_student_id)
      .filter((id): id is string => id !== null);
    if (usedIds.length > 0) {
      const names = await getStudentProfiles([...new Set(usedIds)]);
      setStudentNames(names);
    }

    setLoading(false);
  };

  const handleDeleteCode = useCallback(async (codeId: string) => {
    if (!window.confirm(language === "ar" ? 'هل أنت متأكد من حذف هذا الرمز؟' : 'Are you sure you want to delete this code?')) return;
    setDeleting(codeId);
    const res = await deleteSecretRoomCode(codeId);
    if (res.success) {
      setCodes(prev => prev.filter(c => c.id !== codeId));
      setMessage({ type: 'success', text: language === "ar" ? 'تم حذف الرمز بنجاح' : 'Code deleted successfully' });
    } else {
      setMessage({ type: 'error', text: res.error || (language === "ar" ? 'فشل حذف الرمز' : 'Failed to delete code') });
    }
    setDeleting(null);
  }, []);

  const handleUpdatePassword = async () => {
    if (!password) return;
    setLoading(true);
    const res = await updateSecretRoomPassword(activeTab, password);
    if (res.success) {
      setMessage({ type: 'success', text: language === "ar" ? 'تم تحديث كلمة المرور بنجاح!' : 'Password updated successfully!' });
      setPassword('');
    } else {
      setMessage({ type: 'error', text: res.error || (language === "ar" ? 'فشل تحديث كلمة المرور' : 'Failed to update password') });
    }
    setLoading(false);
  };

  const handleGenerateCodes = async () => {
    if (!user) return;
    setLoading(true);
    const res = await generateSecretRoomCodes(activeTab, codesCount, user.id);
    if (res.success) {
      setMessage({ type: 'success', text: language === "ar" ? `تم إنشاء ${codesCount} رمزاً بنجاح!` : `Successfully generated ${codesCount} codes!` });
      await fetchCodes(activeTab);
    } else {
      setMessage({ type: 'error', text: res.error || (language === "ar" ? 'فشل إنشاء الرموز' : 'Failed to generate codes') });
    }
    setLoading(false);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setMessage({ type: 'success', text: language === "ar" ? 'تم نسخ الرمز!' : 'Code copied!' });
  };

  // Restrict to admins only
  if (adminRole !== 'admin' && adminRole !== 'super_admin') {
    return null;
  }

  return (
    <div className="bg-[#111111] border border-gray-800 rounded-xl p-6 mb-6">
      <div className="flex items-center gap-3 mb-6">
        <Shield className="text-brand-gold w-6 h-6" />
        <h3 className="text-xl font-bold text-white">{language === "ar" ? "إدارة الغرفة السرية" : "Secret Room Management"}</h3>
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
            {tGradeLabel(grade.id)}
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
            {language === "ar" ? "تعيين كلمة مرور الوصول" : "Set Access Password"}
          </h4>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder={language === "ar" ? "كلمة مرور جديدة" : "New password"}
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="flex-1 px-3 py-2 bg-[#111111] border border-gray-700 rounded-lg text-white focus:border-brand-gold focus:outline-none"
            />
            <button
              onClick={handleUpdatePassword}
              disabled={loading || !password}
              className="px-4 py-2 bg-brand-gold text-black font-semibold rounded-lg hover:bg-brand-gold-bright transition disabled:opacity-50"
            >
              {language === "ar" ? "حفظ" : "Save"}
            </button>
          </div>
        </div>

        {/* Code Generator */}
        <div className="bg-[#0a0a0a] p-5 rounded-lg border border-gray-800">
          <h4 className="text-white font-semibold flex items-center gap-2 mb-4">
            <Plus className="w-4 h-4 text-brand-gray" />
            {language === "ar" ? "إنشاء رموز وصول ديناميكية" : "Generate Dynamic Access Codes"}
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
              {language === "ar" ? `إنشاء ${codesCount} رموز` : `Generate ${codesCount} Codes`}
            </button>
          </div>
        </div>
      </div>

      {/* Codes Log Table */}
      <div>
        <h4 className="text-white font-semibold mb-4 border-b border-gray-800 pb-2">{language === "ar" ? "سجل الرموز - " : "Codes Log - "}{tGradeLabel(activeTab)}</h4>
        
        {loading && codes.length === 0 ? (
          <p className="text-brand-gray text-center py-4">{language === "ar" ? "جارٍ التحميل..." : "Loading..."}</p>
        ) : codes.length === 0 ? (
          <p className="text-brand-gray text-center py-4 bg-[#0a0a0a] rounded-lg border border-gray-800">{language === "ar" ? "لا توجد رموز مولدة لهذه السنة الدراسية" : "No codes generated for this academic year"}</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-gray-800">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#0a0a0a] text-brand-gray">
                <tr>
                  <th className="p-3 font-medium text-left">{language === "ar" ? "الرمز" : "Code"}</th>
                  <th className="p-3 font-medium text-left">{language === "ar" ? "الحالة" : "Status"}</th>
                  <th className="p-3 font-medium text-left">{language === "ar" ? "الطالب" : "Student"}</th>
                  <th className="p-3 font-medium text-left">{language === "ar" ? "وقت الاستخدام" : "Used At"}</th>
                  <th className="p-3 font-medium text-center">{language === "ar" ? "نسخ" : "Copy"}</th>
                  <th className="p-3 font-medium text-center">{language === "ar" ? "إجراءات" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800 bg-[#111111]">
                  {codes.map(code => {
                    const student = code.used_by_student_id ? studentNames.get(code.used_by_student_id) : null;
                    const studentLabel = student?.display_name || student?.email || code.used_by_student_id || '-';
                    return (
                      <tr key={code.id} className="hover:bg-white/5 transition-colors">
                        <td className="p-3 text-white font-mono">{code.code}</td>
                        <td className="p-3">
                          {code.is_used ? (
                            <span className="px-2 py-1 bg-red-500/20 text-red-400 rounded text-xs">{language === "ar" ? "مستخدم" : "Used"}</span>
                          ) : (
                            <span className="px-2 py-1 bg-emerald-500/20 text-emerald-400 rounded text-xs">{language === "ar" ? "نشط" : "Active"}</span>
                          )}
                        </td>
                        <td className="p-3 text-brand-gray text-xs max-w-[150px] truncate" title={studentLabel}>
                          {studentLabel}
                        </td>
                        <td className="p-3 text-brand-gray">
                          {code.used_at ? new Date(code.used_at).toLocaleString() : '-'}
                        </td>
                        <td className="p-3 text-center">
                          <button onClick={() => copyToClipboard(code.code)} className="text-brand-gray hover:text-white transition">
                            <Copy className="w-4 h-4 mx-auto" />
                          </button>
                        </td>
                        <td className="p-3 text-center">
                          <button
                            onClick={() => handleDeleteCode(code.id)}
                            disabled={deleting === code.id}
                            className="text-red-400 hover:text-red-300 transition disabled:opacity-40"
                            title={language === "ar" ? "حذف الرمز" : "Delete code"}
                          >
                            <Trash2 className="w-4 h-4 mx-auto" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
