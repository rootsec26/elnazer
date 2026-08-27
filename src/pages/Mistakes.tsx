import React, { useState } from 'react';
import { useLanguage } from '../contexts/LanguageContext';


interface MistakeItem {
  id: string;
  question: string;
  userAnswer: string;
  correctAnswer: string;
  explanation: string;
  category: 'Grammar' | 'Vocabulary';
  unit: string;
  date: string;
}


const MOCK_MISTAKES: MistakeItem[] = [
  {
    id: '1',
    question: 'If I _____ harder, I would have passed the final English exam with high honors.',
    userAnswer: 'studied',
    correctAnswer: 'had studied',
    explanation: 'Third conditional requires (If + Past Perfect [had + P.P]), followed by (would have + P.P).',
    category: 'Grammar',
    unit: 'Unit 1: Conditionals',
    date: 'Yesterday',
  },
  {
    id: '2',
    question: 'The professor made a remarkable _____ on all the secondary school students.',
    userAnswer: 'express',
    correctAnswer: 'impression',
    explanation: 'The correct phrase is "make an impression". "Impression" is the noun form.',
    category: 'Vocabulary',
    unit: 'Unit 2: Word Formation',
    date: '3 days ago',
  },
  {
    id: '3',
    question: 'Neither the teacher nor the students _____ aware of the new scheduling rules.',
    userAnswer: 'was',
    correctAnswer: 'were',
    explanation: 'With "neither... nor", the verb agrees with the subject closest to it ("students" -> plural "were").',
    category: 'Grammar',
    unit: 'Unit 3: Subject-Verb Agreement',
    date: '4 days ago',
  }
];


export default function Mistakes() {
  const { language, t, dir } = useLanguage();
  const [filter, setFilter] = useState<string>('All');
  const [mistakes, setMistakes] = useState<MistakeItem[]>(MOCK_MISTAKES);


  const filtered = filter === 'All'
    ? mistakes
    : mistakes.filter(m => m.category.toLowerCase() === filter.toLowerCase());

  const categoryLabel = (cat: string): string => {
    if (cat === 'All') return language === "ar" ? "الكل" : "All";
    if (cat === 'Grammar') return language === "ar" ? "القواعد" : "Grammar";
    if (cat === 'Vocabulary') return language === "ar" ? "المفردات" : "Vocabulary";
    return cat;
  };


  const handleResolve = (id: string) => {
    setMistakes(prev => prev.filter(m => m.id !== id));
  };


  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      {/* Banner */}
      <div className="bg-gradient-to-r from-purple-900 via-slate-900 to-indigo-950 text-white rounded-3xl p-8 shadow-xl border border-purple-500/20">
        <div className="space-y-3 max-w-2xl">
          <span className="bg-amber-400/20 text-amber-300 border border-amber-400/30 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
            {language === "ar" ? "✦ ممارسة ومراجعة" : "✦ Practice & Review"}
          </span>
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight">
            {language === "ar" ? "أخطائي وبنك المراجعة 🎯" : "My Mistakes & Review Bank 🎯"}
          </h1>
          <p className="text-slate-300 text-sm md:text-base leading-relaxed">
            {language === "ar" ? "راجع أخطاءك في الاختبارات السابقة، وافهم قواعد اللغة مع الشروحات، وأتقن نقاط الضعف." : "Review your previous quiz errors, understand grammar rules with explanations, and master weak points."}
          </p>
        </div>
      </div>


      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">{language === "ar" ? "الأخطاء المعلقة" : "Pending Mistakes"}</p>
            <h3 className="text-2xl font-black text-rose-600 mt-1">{mistakes.length} {language === "ar" ? "سؤال" : "Questions"}</h3>
          </div>
          <div className="w-12 h-12 bg-rose-50 rounded-2xl flex items-center justify-center text-rose-500 text-xl font-bold">⚠️</div>
        </div>


        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">{language === "ar" ? "العناصر المتقنة" : "Mastered Items"}</p>
            <h3 className="text-2xl font-black text-emerald-600 mt-1">14 {language === "ar" ? "تم إتقانها" : "Cleared"}</h3>
          </div>
          <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-500 text-xl font-bold">✅</div>
        </div>


        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">{language === "ar" ? "نسبة الدقة" : "Accuracy Rate"}</p>
            <h3 className="text-2xl font-black text-indigo-600 mt-1">84%</h3>
          </div>
          <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-500 text-xl font-bold">📈</div>
        </div>
      </div>


      {/* Filter Bar */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-4">
        {['All', 'Grammar', 'Vocabulary'].map((cat) => (
          <button
            key={cat}
            onClick={() => setFilter(cat)}
            className={`px-5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              filter === cat
                ? 'bg-[#0F172A] text-white shadow-md'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {categoryLabel(cat)} {cat === 'All' ? `(${mistakes.length})` : ''}
          </button>
        ))}
      </div>


      {/* Mistakes List */}
      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-100 space-y-3">
            <div className="w-16 h-16 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mx-auto text-2xl">🎉</div>
            <h3 className="text-xl font-extrabold text-slate-800">{language === "ar" ? "رائع! لا توجد أخطاء معلقة" : "Awesome! No Pending Mistakes"}</h3>
            <p className="text-slate-500 text-sm max-w-md mx-auto">{language === "ar" ? "لقد أجبت على جميع الأسئلة في هذه النافذة. واصل العمل الرائع!" : "You have cleared all questions in this view. Keep up the great work!"}</p>
          </div>
        ) : (
          filtered.map((item) => (
            <div key={item.id} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">

              <div className="flex items-center justify-between text-xs border-b border-slate-100 pb-3">
                <span className="font-extrabold text-purple-700 bg-purple-50 px-3 py-1 rounded-full border border-purple-200">
                  {item.unit}
                </span>
                <span className="text-slate-400 font-medium">{item.date}</span>
              </div>


              <h3 className="text-base md:text-lg font-bold text-slate-900 leading-snug">
                {item.question}
              </h3>


              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div className="bg-rose-50/80 border border-rose-200 rounded-2xl p-3.5 space-y-1">
                  <span className="text-xs font-bold text-rose-600 uppercase tracking-wider">{language === "ar" ? "إجابتك:" : "Your Answer:"}</span>
                  <p className="font-extrabold text-rose-900 flex items-center gap-2">
                    <span>❌</span> {item.userAnswer}
                  </p>
                </div>


                <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-3.5 space-y-1">
                  <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider">{language === "ar" ? "الإجابة الصحيحة:" : "Correct Answer:"}</span>
                  <p className="font-extrabold text-emerald-900 flex items-center gap-2">
                    <span>✅</span> {item.correctAnswer}
                  </p>
                </div>
              </div>


              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{language === "ar" ? "القاعدة والتفسير:" : "Rule & Explanation:"}</span>
                  <p className="text-xs md:text-sm font-medium text-slate-700">{item.explanation}</p>
                </div>


                <button
                  onClick={() => handleResolve(item.id)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow transition-all whitespace-nowrap cursor-pointer self-start md:self-auto"
                >
                  {language === "ar" ? "✓ تمييز كمحلول" : "✓ Mark as Resolved"}
                </button>
              </div>

            </div>
          ))
        )}
      </div>
    </div>
  );
}
