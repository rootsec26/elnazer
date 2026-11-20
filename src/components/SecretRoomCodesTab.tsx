import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { getGradeLabels, getSystemLabels, isDynamicSystemId, SystemId, GradeId } from '../constants/systems';
import { useAcademicSystems } from '../hooks/useAcademicSystems';
import { Key, Plus, Copy, Check, Shield, Trash2 } from 'lucide-react';

import { updateSecretRoomPassword, generateSecretRoomCodes, getSecretRoomCodes, deleteSecretRoomCode, getStudentProfiles, SecretRoomCode } from '../lib/secretRoom';

const GRADE_PLACEHOLDER = 'Grade';

const GRADE_OPTIONS = [
  { value: "1", labelAr: "أولى ثانوي", labelEn: "1st Secondary", system: "general" },
  { value: "2", labelAr: "ثانية ثانوي", labelEn: "2nd Secondary", system: "general" },
  { value: "3", labelAr: "ثالثة ثانوي", labelEn: "3rd Secondary", system: "general" },
  { value: "1", labelAr: "أولى أزهر", labelEn: "Azhari 1st Secondary", system: "azhari" },
  { value: "2", labelAr: "ثانية أزهر", labelEn: "Azhari 2nd Secondary", system: "azhari" },
  { value: "3", labelAr: "ثالثة أزهر", labelEn: "Azhari 3rd Secondary", system: "azhari" },
  { value: "1", labelAr: "أولى إعدادي", labelEn: "1st Preparatory", system: "preparatory" },
  { value: "2", labelAr: "ثانية إعدادي", labelEn: "2nd Preparatory", system: "preparatory" },
  { value: "3", labelAr: "ثالثة إعدادي", labelEn: "3rd Preparatory", system: "preparatory" },
  { value: "2", labelAr: "البكالوريا", labelEn: "Baccalaureate", system: "baccalaureate" },
];

export function SecretRoomCodesTab() {
  const { language, t, dir } = useLanguage();
  const { adminRole, user } = useAuth();
  const { systems } = useAcademicSystems();

  const [selectedSystem, setSelectedSystem] = useState<SystemId>('general');
  const [selectedGrade, setSelectedGrade] = useState<GradeId>('1');
  const [password, setPassword] = useState('');
  const [codesCount, setCodesCount] = useState(10);
  const [codes, setCodes] = useState<SecretRoomCode[]>([]);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [studentNames, setStudentNames] = useState<Map<string, { display_name: string | null; email: string | null }>>(new Map());

  const systemLabels = getSystemLabels(selectedSystem, language);
  const selectedSystemDef = systems.find((s) => s.id === selectedSystem);
  const gradeOptions = isDynamicSystemId(selectedSystem)
    ? [{ value: "1", label: systemLabels.title || selectedSystem }]
    : (GRADE_OPTIONS.filter(g => g.system === selectedSystem).map(g => ({ value: g.value, label: language === "ar" ? g.labelAr : g.labelEn }))
        .concat(
          // keep every grade the system defines even if missing from the static list
          (selectedSystemDef?.grades ?? [])
            .filter((g) => !GRADE_OPTIONS.some((o) => o.system === selectedSystem && o.value === g))
            .map((g) => ({ value: g, label: getGradeLabels(g, selectedSystem, language).title || g }))
        ));
  const currentGradeLabels = getGradeLabels(selectedGrade, selectedSystem, language);

  useEffect(() => {
    if (adminRole === 'admin' || adminRole === 'super_admin') {
      fetchCodes(selectedGrade);
    }
  }, [selectedGrade, adminRole]);

  const fetchCodes = async (grade: string) => {
    setLoading(true);
    const fetched = await getSecretRoomCodes(selectedSystem + '-' + grade, selectedSystem, grade);
    setCodes(fetched);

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
    const res = await updateSecretRoomPassword(selectedSystem + '-' + selectedGrade, password, selectedSystem, selectedGrade);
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
    const res = await generateSecretRoomCodes(selectedSystem + '-' + selectedGrade, codesCount, user.id, selectedSystem, selectedGrade);
    if (res.success) {
      setMessage({ type: 'success', text: language === "ar" ? `تم إنشاء ${codesCount} رمزاً بنجاح!` : `Successfully generated ${codesCount} codes!` });
      await fetchCodes(selectedGrade);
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
    <div>
      <div className="flex items-center gap-3 mb-4">
        <Shield className="text-amber-500 dark:text-amber-300 w-6 h-6" />
        <h3 className="text-xl font-bold text-amber-900 dark:text-amber-100">{language === "ar" ? "الأكواد وكلمات السر" : "Codes & Passwords"}</h3>
      </div>

      {/* System + Grade Selector */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        {/* System Selector */}
        <div className="relative">
          <select
            value={selectedSystem}
            onChange={(e) => {
              const nextSystem = e.target.value as SystemId;
              setSelectedSystem(nextSystem);
              const nextGrades = systems.find((s) => s.id === nextSystem)?.grades ?? ['1'];
              setSelectedGrade(nextGrades[0] as GradeId);
            }}
            className="w-full px-4 py-2 border border-amber-200 dark:border-amber-500/30 rounded-lg focus:ring-2 focus:ring-amber-300 focus:outline-none bg-white dark:bg-[#0B1530] text-amber-900 dark:text-gray-800"
          >
            {systems.map((system) => (
              <option key={system.id} value={system.id}>
                {getSystemLabels(system.id, language).title || system.id}
              </option>
            ))}
          </select>
          <label className="absolute left-2 top-1/2 -translate-y-1/2 text-amber-500 dark:text-amber-300 text-xs">
            {language === "ar" ? "النظام" : "System"}
          </label>
        </div>

        {/* Grade Selector - dynamic based on system */}
        <div className="relative w-48">
          <select
            value={selectedGrade}
            onChange={(e) => setSelectedGrade(e.target.value as GradeId)}
            className="w-full px-4 py-2 border border-amber-200 dark:border-amber-500/30 rounded-lg focus:ring-2 focus:ring-amber-300 focus:outline-none bg-white dark:bg-[#0B1530] text-amber-900 dark:text-gray-800"
          >
            {gradeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <label className="absolute left-2 top-1/2 -translate-y-1/2 text-amber-500 dark:text-amber-300 text-xs">
            {language === "ar" ? "الصف" : "Grade"}
          </label>
        </div>
      </div>

      {/* Messaging */}
      {message && (
        <div className="p-3 rounded-lg mb-4 text-sm">
          {message.type === 'success'
            ? <span className="text-emerald-600">✓</span>
            : <span className="text-red-600">✗</span>} {message.text}
        </div>
      )}

      {/* Controls Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">

        {/* Password Setter */}
        <div className="bg-white dark:bg-[#0B1530] border border-amber-100/60 rounded-lg p-5 shadow-sm dark:shadow-none">
          <h4 className="text-amber-900 dark:text-amber-100 font-semibold flex items-center gap-2 mb-4">
            <Key className="w-4 h-4 text-amber-400" />
            {language === "ar" ? "تعيين كلمة مرور الوصول" : "Set Access Password"}
          </h4>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder={language === "ar" ? "كلمة مرور جديدة" : "New password"}
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="flex-1 px-3 py-2 bg-gray-50 dark:bg-white/[0.04] border border-amber-200 dark:border-amber-500/30 rounded-lg text-amber-900 dark:text-amber-100 focus:ring-2 focus:ring-amber-300 focus:outline-none"
            />
            <button
              onClick={handleUpdatePassword}
              disabled={loading || !password}
              className="px-4 py-2 bg-amber-600 text-amber-950 font-semibold rounded-lg hover:bg-amber-500 transition disabled:opacity-50"
            >
              {language === "ar" ? "حفظ" : "Save"}
            </button>
          </div>
        </div>

        {/* Code Generator */}
        <div className="bg-white dark:bg-[#0B1530] border border-amber-100/60 rounded-lg p-5 shadow-sm dark:shadow-none">
          <h4 className="text-amber-900 dark:text-amber-100 font-semibold flex items-center gap-2 mb-4">
            <Plus className="w-4 h-4 text-amber-400" />
            {language === "ar" ? "إنشاء رموز وصول ديناميكية" : "Generate Dynamic Access Codes"}
          </h4>
          <div className="flex gap-2">
            <input
              type="number"
              min="1"
              max="100"
              value={codesCount}
              onChange={e => setCodesCount(parseInt(e.target.value) || 1)}
              className="w-24 px-3 py-2 bg-gray-50 dark:bg-white/[0.04] border border-amber-200 dark:border-amber-500/30 rounded-lg text-amber-900 dark:text-amber-100 focus:ring-2 focus:ring-amber-300 focus:outline-none"
            />
            <button
              onClick={handleGenerateCodes}
              disabled={loading}
              className="flex-1 px-4 py-2 bg-amber-600 text-amber-950 font-semibold rounded-lg hover:bg-amber-500 transition disabled:opacity-50"
            >
              {language === "ar" ? `إنشاء ${codesCount} رموز` : `Generate ${codesCount} Codes`}
            </button>
          </div>
        </div>
      </div>

      {/* Codes Log Table */}
      <div className="grid col-start-1 col-end-2">
        <h4 className="text-amber-900 dark:text-amber-100 font-semibold mb-4 border-b border-amber-200/50 pb-2">{language === "ar" ? "سجل الرموز - " : "Codes Log - "}{currentGradeLabels.title}</h4>
        
        {loading && codes.length === 0 ? (
          <p className="text-amber-500 dark:text-amber-300 text-center py-4">{language === "ar" ? "جارٍ التحميل..." : "Loading..."}</p>
        ) : codes.length === 0 ? (
          <p className="text-amber-500 dark:text-amber-300 text-center py-4 rounded-lg border border-amber-200/50">{language === "ar" ? "لا توجد رموز مولدة لهذه السنة الدراسية" : "No codes generated for this academic year"}</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-amber-200/60">
            <table className="w-full text-left text-amber-900 dark:text-amber-100">
              <thead className="border-b border-amber-200/50">
                <tr>
                  <th className="p-3 font-medium text-left">{language === "ar" ? "الرمز" : "Code"}</th>
                  <th className="p-3 font-medium text-left">{language === "ar" ? "الحالة" : "Status"}</th>
                  <th className="p-3 font-medium text-left">{language === "ar" ? "الطالب" : "Student"}</th>
                  <th className="p-3 font-medium text-left">{language === "ar" ? "وقت الاستخدام" : "Used At"}</th>
                  <th className="p-3 font-medium text-center">{language === "ar" ? "نسخ" : "Copy"}</th>
                  <th className="p-3 font-medium text-center">{language === "ar" ? "إجراءات" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-200/50 bg-white dark:bg-[#0B1530]">
                {codes.map(code => {
                  const student = code.used_by_student_id ? studentNames.get(code.used_by_student_id) : null;
                  const studentLabel = student?.display_name || student?.email || code.used_by_student_id || '-';
                  return (
                    <tr key={code.id} className="hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-colors">
                      <td className="p-3 text-amber-800 dark:text-amber-200 font-mono">{code.code}</td>
                      <td className="p-3">
                        {code.is_used ? (
                          <span className="px-2 py-1 bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200 rounded text-xs">{language === "ar" ? "مستخدم" : "Used"}</span>
                        ) : (
                          <span className="px-2 py-1 bg-emerald-100 text-emerald-800 rounded text-xs">{language === "ar" ? "نشط" : "Active"}</span>
                        )}
                      </td>
                      <td className="p-3 text-amber-600 dark:text-amber-300 text-xs max-w-[150px] truncate" title={studentLabel}>
                        {studentLabel}
                      </td>
                      <td className="p-3 text-amber-500 dark:text-amber-300">
                        {code.used_at ? new Date(code.used_at).toLocaleString() : '-'}
                      </td>
                      <td className="p-3 text-center">
                        <button onClick={() => copyToClipboard(code.code)} className="text-amber-400 hover:text-amber-600 dark:hover:text-amber-300 transition">
                          <Copy className="w-4 h-4 mx-auto" />
                        </button>
                      </td>
                      <td className="p-3 text-center">
                        <button
                          onClick={() => handleDeleteCode(code.id)}
                          disabled={deleting === code.id}
                          className="text-amber-400 hover:text-amber-300 transition disabled:opacity-40"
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

export default SecretRoomCodesTab;