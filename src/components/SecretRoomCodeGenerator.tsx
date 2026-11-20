import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useLanguage } from '../contexts/LanguageContext';
import { getSystemLabels, SystemId, GradeId } from '../constants/systems';
import { useAcademicSystems } from '../hooks/useAcademicSystems';
import { Lock, Unlock, Copy, Check, Users, Search, RefreshCw, Gift, AlertCircle, X, ChevronDown, ChevronUp } from 'lucide-react';

interface Student {
  id: string;
  email: string;
  full_name: string;
  display_name: string;
  created_at: string;
  has_secret_access: boolean;
  system?: SystemId;
  grade?: GradeId;
}

interface GeneratedCode {
  code_id: string;
  code: string;
  student_email: string;
  student_name: string;
  system: SystemId;
  grade: GradeId;
}

export function SecretRoomCodeGenerator() {
  const { language, t, dir } = useLanguage();
  const { systems } = useAcademicSystems();
  const [students, setStudents] = useState<Student[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<Student[]>([]);
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedCodes, setGeneratedCodes] = useState<GeneratedCode[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  
  // Settings
  const [maxUses, setMaxUses] = useState(10);
  const [expiryDays, setExpiryDays] = useState(30);
  const [roomTitle, setRoomTitle] = useState(language === "ar" ? 'الغرفة السرية' : 'Secret Room');
  const [roomDescription, setRoomDescription] = useState(language === "ar" ? 'محتوى حصري للطلاب المتميزين' : 'Exclusive content for distinguished students');
  const [notes, setNotes] = useState('');
  const [selectAll, setSelectAll] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // System and Grade selection
  const [selectedSystem, setSelectedSystem] = useState<SystemId>('general');
  const [selectedGrade, setSelectedGrade] = useState<GradeId>('1');
  const systemOptions = systems.map((s) => s.id);
  const gradeOptions = systems.find((s) => s.id === selectedSystem)?.grades ?? ['1', '2', '3'];

  // Fetch students
  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { data, error: rpcError } = await supabase.rpc('get_all_students_for_selection');
      if (rpcError) throw rpcError;
      
      const sortedData = (data || []).sort((a: Student, b: Student) => {
        // Sort by whether they have access first, then by name
        if (a.has_secret_access === b.has_secret_access) {
          return a.display_name.localeCompare(b.display_name);
        }
        return a.has_secret_access ? 1 : -1;
      });
      
      setStudents(sortedData);
      setFilteredStudents(sortedData);
    } catch (err) {
      console.error('Error fetching students:', err);
      setError(language === "ar" ? 'فشل تحميل قائمة الطلاب' : 'Failed to load student list');
    } finally {
      setIsLoading(false);
    }
  };

  // Filter students based on search
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredStudents(students);
      return;
    }
    
    const query = searchQuery.toLowerCase();
    const filtered = students.filter(
      s => 
        s.email.toLowerCase().includes(query) ||
        s.display_name.toLowerCase().includes(query) ||
        s.full_name.toLowerCase().includes(query)
    );
    setFilteredStudents(filtered);
  }, [searchQuery, students]);

  const toggleStudent = (email: string) => {
    setSelectedStudents(prev => 
      prev.includes(email) 
        ? prev.filter(e => e !== email)
        : [...prev, email]
    );
  };

  const handleSelectAll = () => {
    if (selectAll) {
      setSelectedStudents([]);
    } else {
      setSelectedStudents(filteredStudents.map(s => s.email));
    }
    setSelectAll(!selectAll);
  };

const generateCodes = async () => {
    if (selectedStudents.length === 0) {
      setError(language === "ar" ? 'يرجى اختيار طالب واحد على الأقل' : 'Please select at least one student');
      return;
    }

    setIsGenerating(true);
    setError(null);
    setSuccess(null);

    try {
      const { data, error: rpcError } = await supabase.rpc('generate_secret_room_codes_batch', {
        p_student_emails: selectedStudents,
        p_max_uses: maxUses,
        p_expiry_days: expiryDays,
        p_room_title: roomTitle,
        p_room_description: roomDescription,
        p_notes: notes,
        p_system: selectedSystem,
        p_grade: selectedGrade
      });

      if (rpcError) throw rpcError;

      setGeneratedCodes(data || []);
      setShowResults(true);
      setSuccess(language === "ar" ? `تم إنشاء ${data?.length || 0} رمزاً بنجاح!` : `Successfully created ${data?.length || 0} codes!`);
      
      // Refresh student list to show updated access status
      await fetchStudents();
      
      // Clear selection
      setSelectedStudents([]);
      setSelectAll(false);
    } catch (err) {
      console.error('Error generating codes:', err);
      setError(language === "ar" ? 'فشل إنشاء الرموز' : 'Failed to create codes');
    } finally {
      setIsGenerating(false);
    }
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setSuccess(language === "ar" ? 'تم النسخ!' : 'Copied!');
      setTimeout(() => setSuccess(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const copyAllCodes = () => {
    const text = generatedCodes.map(gc => 
      `${gc.student_name} (${gc.student_email}): ${gc.code}`
    ).join('\n');
    copyToClipboard(text);
  };

  const closeResults = () => {
    setShowResults(false);
    setGeneratedCodes([]);
  };

  // Count students with and without access
  const withAccess = students.filter(s => s.has_secret_access).length;
  const withoutAccess = students.filter(s => !s.has_secret_access).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-brand-gold/20 to-brand-gold/5 border border-brand-gold/30 rounded-xl p-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-xl bg-brand-gold/20 border border-brand-gold/30 flex items-center justify-center">
            <Gift className="w-7 h-7 text-brand-gold" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">{language === "ar" ? "الغرفة السرية" : "Secret Room"}</h2>
            <p className="text-brand-gray mt-1">
              {language === "ar" ? `أنشئ رموز وصول حصرية للطلاب المتميزين • ${students.length} طالباً • ${withAccess} لديهم وصول` : `Create exclusive access codes for distinguished students &bull; ${students.length} students &bull; ${withAccess} have access`}
            </p>
          </div>
        </div>
      </div>

      {/* Error/Success Messages */}
      {error && (
        <div className="flex items-center gap-2 p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400">
          <AlertCircle className="w-5 h-5" />
          <span>{error}</span>
        </div>
      )}
      
      {success && (
        <div className="flex items-center gap-2 p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400">
          <Check className="w-5 h-5" />
          <span>{success}</span>
        </div>
      )}

      {/* Settings Panel */}
      <div className="bg-[#111111] border border-gray-800 rounded-xl overflow-hidden">
        <button
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="w-full flex items-center justify-between p-4 hover:bg-white/5 dark:hover:bg-white/[0.06] transition-colors"
        >
          <div className="flex items-center gap-2">
            <SettingsIcon className="w-5 h-5 text-brand-gray" />
            <span className="font-medium text-white">{language === "ar" ? "إعدادات الغرفة السرية" : "Secret Room Settings"}</span>
          </div>
          {showAdvanced ? <ChevronUp className="w-5 h-5 text-brand-gray" /> : <ChevronDown className="w-5 h-5 text-brand-gray" />}
        </button>
        
        {showAdvanced && (
          <div className="p-4 border-t border-amber-200/50 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-amber-900 dark:text-amber-100 mb-2">{language === "ar" ? "عنوان الغرفة" : "Room Title"}</label>
                <input
                  type="text"
                  value={roomTitle}
                  onChange={(e) => setRoomTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 dark:bg-white/[0.04] border border-amber-200 dark:border-amber-500/30 rounded-lg text-amber-900 dark:text-amber-100 focus:ring-2 focus:ring-amber-300 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm text-amber-900 dark:text-amber-100 mb-2">{language === "ar" ? "الحد الأقصى للاستخدامات" : "Max Uses"}</label>
                <input
                  type="number"
                  value={maxUses}
                  onChange={(e) => setMaxUses(parseInt(e.target.value) || 1)}
                  min="1"
                  max="100"
                  className="w-full px-3 py-2 bg-gray-50 dark:bg-white/[0.04] border border-amber-200 dark:border-amber-500/30 rounded-lg text-amber-900 dark:text-amber-100 focus:ring-2 focus:ring-amber-300 focus:outline-none"
                />
              </div>
            </div>
            
            <div>
              <label className="block text-sm text-amber-900 dark:text-amber-100 mb-2">{language === "ar" ? "وصف الغرفة" : "Room Description"}</label>
              <input
                type="text"
                value={roomDescription}
                onChange={(e) => setRoomDescription(e.target.value)}
                className="w-full px-3 py-2 bg-gray-50 dark:bg-white/[0.04] border border-amber-200 dark:border-amber-500/30 rounded-lg text-amber-900 dark:text-amber-100 focus:ring-2 focus:ring-amber-300 focus:outline-none"
              />
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-amber-900 dark:text-amber-100 mb-2">{language === "ar" ? "صلاحية الرمز (بالأيام)" : "Code Validity (Days)"}</label>
                <input
                  type="number"
                  value={expiryDays}
                  onChange={(e) => setExpiryDays(parseInt(e.target.value) || 0)}
                  min="0"
                  max="365"
                  className="w-full px-3 py-2 bg-gray-50 dark:bg-white/[0.04] border border-amber-200 dark:border-amber-500/30 rounded-lg text-amber-900 dark:text-amber-100 focus:ring-2 focus:ring-amber-300 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm text-amber-900 dark:text-amber-100 mb-2">{language === "ar" ? "النظام الدراسي" : "Educational System"}</label>
                <select
                  value={selectedSystem}
                  onChange={(e) => {
                    const nextSystem = e.target.value as SystemId;
                    setSelectedSystem(nextSystem);
                    const nextGrades = systems.find((s) => s.id === nextSystem)?.grades ?? ['1'];
                    setSelectedGrade(nextGrades[0] as GradeId);
                  }}
                  className="w-full px-3 py-2 bg-gray-50 dark:bg-white/[0.04] border border-amber-200 dark:border-amber-500/30 rounded-lg text-amber-900 dark:text-amber-100 focus:ring-2 focus:ring-amber-300 focus:outline-none"
                >
                  {systemOptions.map((system) => (
                    <option key={system} value={system}>
                      {language === "ar"
                        ? (getSystemLabels(system, "ar").title || system)
                        : (getSystemLabels(system, "en").title || system)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            
            <div>
              <label className="block text-sm text-amber-900 dark:text-amber-100 mb-2">{language === "ar" ? "الصف الدراسي" : "Grade Level"}</label>
              <select
                value={selectedGrade}
                onChange={(e) => setSelectedGrade(e.target.value as GradeId)}
                className="w-full px-3 py-2 bg-gray-50 dark:bg-white/[0.04] border border-amber-200 dark:border-amber-500/30 rounded-lg text-amber-900 dark:text-amber-100 focus:ring-2 focus:ring-amber-300 focus:outline-none"
              >
                {gradeOptions.map((grade) => {
                  const isDynamic = !['general', 'azhari', 'baccalaureate', 'preparatory'].includes(selectedSystem);
                  const dynamicTitle = isDynamic ? getSystemLabels(selectedSystem, language).title : '';
                  return (
                    <option key={grade} value={grade}>
                      {isDynamic
                        ? dynamicTitle
                        : language === "ar"
                        ? selectedSystem === "general"
                          ? grade === "1" ? 'أولى ثانوي' : grade === "2" ? 'ثانية ثانوي' : 'ثالثة ثانوي'
                          : selectedSystem === "azhari"
                          ? grade === "1" ? 'أولى أزهر' : grade === "2" ? 'ثانية أزهر' : 'ثالثة أزهر'
                          : selectedSystem === "baccalaureate"
                          ? 'بكالوريا - 2 ثانوي'
                          : grade === "1" ? 'أولى إعدادي' : grade === "2" ? 'ثانية إعدادي' : 'ثالثة إعدادي'
                        : grade}
                    </option>
                  );
                })}
              </select>
            </div>
            
            <div>
              <label className="block text-sm text-amber-900 dark:text-amber-100 mb-2">{language === "ar" ? "ملاحظات (اختياري)" : "Notes (Optional)"}</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 bg-gray-50 dark:bg-white/[0.04] border border-amber-200 dark:border-amber-500/30 rounded-lg text-amber-900 dark:text-amber-100 focus:ring-2 focus:ring-amber-300 focus:outline-none resize-none"
              />
            </div>
          </div>
        )}
      </div>

      {/* Search and Actions */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-brand-gray" />
          <input
            type="text"
            placeholder={language === "ar" ? "ابحث بالاسم أو البريد الإلكتروني..." : "Search by name or email..."}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-3 bg-[#111111] border border-gray-800 rounded-xl text-white placeholder-brand-gray focus:border-brand-gold focus:outline-none"
          />
        </div>
        <button
          onClick={handleSelectAll}
          className="px-6 py-3 bg-[#111111] border border-gray-800 rounded-xl text-white hover:border-brand-gold/50 transition-colors whitespace-nowrap"
        >
          {language === "ar" ? (selectAll ? 'إلغاء تحديد الكل' : 'تحديد الكل') : (selectAll ? 'Deselect All' : 'Select All')} ({filteredStudents.length})
        </button>
        <button
          onClick={fetchStudents}
          disabled={isLoading}
          className="p-3 bg-[#111111] border border-gray-800 rounded-xl text-brand-gray hover:text-white transition-colors"
        >
          <RefreshCw className={`w-5 h-5 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Stats */}
      <div className="flex flex-wrap gap-4 text-sm">
        <div className="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 border border-emerald-500/30 rounded-lg">
          <Unlock className="w-4 h-4 text-emerald-400" />
          <span className="text-emerald-400">{withAccess} {language === "ar" ? "لديهم وصول" : "have access"}</span>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-gray-500/10 border border-gray-500/30 rounded-lg">
          <Lock className="w-4 h-4 text-gray-400 dark:text-gray-500" />
          <span className="text-gray-400 dark:text-gray-500">{withoutAccess} {language === "ar" ? "بدون وصول" : "without access"}</span>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-brand-gold/10 border border-brand-gold/30 rounded-lg">
          <Users className="w-4 h-4 text-brand-gold" />
          <span className="text-brand-gold">{selectedStudents.length} {language === "ar" ? "محدد" : "selected"}</span>
        </div>
      </div>

      {/* Students List */}
      <div className="bg-[#111111] border border-gray-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-gray-800 bg-[#0a0a0a]">
          <h3 className="font-semibold text-white">{language === "ar" ? "قائمة الطلاب" : "Student List"}</h3>
        </div>
        
        {isLoading ? (
          <div className="p-8 text-center text-brand-gray">
            <RefreshCw className="w-8 h-8 mx-auto animate-spin mb-4" />
            {language === "ar" ? "جارٍ التحميل..." : "Loading..."}
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="p-8 text-center text-brand-gray">
            {language === "ar" ? "لا يوجد طلاب يطابقون بحثك" : "No students match your search"}
          </div>
        ) : (
          <div className="max-h-96 overflow-y-auto">
            {filteredStudents.map((student) => (
              <label
                key={student.id}
                className={`flex items-center gap-4 p-4 border-b border-gray-800 cursor-pointer hover:bg-white/5 transition-colors ${
                  selectedStudents.includes(student.email) ? 'bg-brand-gold/5' : ''
                }`}
              >
                <input
                  type="checkbox"
                  checked={selectedStudents.includes(student.email)}
                  onChange={() => toggleStudent(student.email)}
                  className="w-5 h-5 rounded border-gray-600 text-brand-gold focus:ring-brand-gold focus:ring-offset-0 bg-[#0a0a0a]"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-white truncate">
                      {student.display_name}
                    </span>
                    {student.has_secret_access && (
                      <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 text-xs rounded-full">
                        {language === "ar" ? "لديه وصول" : "Has Access"}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-brand-gray truncate">{student.email}</p>
                </div>
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Generate Button */}
      <button
        onClick={generateCodes}
        disabled={isGenerating || selectedStudents.length === 0}
        className="w-full py-4 bg-brand-gold text-black font-bold rounded-xl hover:bg-brand-gold-bright transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg dark:shadow-none shadow-brand-gold/20"
      >
        {isGenerating ? (
          <span className="flex items-center justify-center gap-2">
            <RefreshCw className="w-5 h-5 animate-spin" />
            {language === "ar" ? "جارٍ إنشاء الرموز..." : "Generating codes..."}
          </span>
        ) : (
          <span className="flex items-center justify-center gap-2">
            <Gift className="w-5 h-5" />
            {language === "ar" ? `إنشاء رموز الغرفة السرية (${selectedStudents.length} طالباً)` : `Generate Secret Room Codes (${selectedStudents.length} students)`}
          </span>
        )}
      </button>

      {/* Results Modal */}
      {showResults && generatedCodes.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
          <div className="bg-[#111111] border border-gray-800 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
            <div className="p-6 border-b border-gray-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-brand-gold/20 flex items-center justify-center">
                  <Gift className="w-5 h-5 text-brand-gold" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">{language === "ar" ? "تم إنشاء الرموز!" : "Codes Created!"}</h3>
                  <p className="text-sm text-brand-gray">{generatedCodes.length} {language === "ar" ? "رمز تم إنشاؤه بنجاح" : "codes created successfully"}</p>
                </div>
              </div>
              <button
                onClick={closeResults}
                className="p-2 hover:bg-white/5 dark:hover:bg-white/[0.06] rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-brand-gray" />
              </button>
            </div>

            <div className="p-6 max-h-96 overflow-y-auto">
              <div className="space-y-3">
                {generatedCodes.map((gc, index) => (
                  <div
                    key={gc.code_id}
                    className="flex items-center gap-4 p-4 bg-[#0a0a0a] border border-gray-800 rounded-xl"
                  >
                    <span className="text-brand-gray text-sm w-8">{index + 1}</span>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-white truncate">{gc.student_name}</p>
                      <p className="text-sm text-brand-gray truncate">{gc.student_email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <code className="px-3 py-1.5 bg-brand-gold/10 border border-brand-gold/30 rounded-lg text-brand-gold font-mono text-sm">
                        {gc.code}
                      </code>
                      <button
                        onClick={() => copyToClipboard(gc.code)}
                        className="p-2 hover:bg-white/5 dark:hover:bg-white/[0.06] rounded-lg transition-colors"
                        title={language === "ar" ? "نسخ الرمز" : "Copy code"}
                      >
                        <Copy className="w-4 h-4 text-brand-gray" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-6 border-t border-gray-800 flex gap-3">
              <button
                onClick={copyAllCodes}
                className="flex-1 py-3 bg-[#0a0a0a] border border-gray-700 rounded-xl text-white hover:border-brand-gold/50 transition-colors flex items-center justify-center gap-2"
              >
                <Copy className="w-4 h-4" />
                {language === "ar" ? "نسخ جميع الرموز" : "Copy All Codes"}
              </button>
              <button
                onClick={closeResults}
                className="flex-1 py-3 bg-brand-gold text-black font-bold rounded-xl hover:bg-brand-gold-bright transition-colors"
              >
                {language === "ar" ? "تم" : "Done"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Settings icon component
function SettingsIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  );
}
