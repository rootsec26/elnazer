import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { validateSecretRoomAccess } from '../lib/secretRoom';
import toast from 'react-hot-toast';
import {
  Lock, Unlock, Key, Sparkles, Eye, EyeOff, Shield, Star,
  Zap, Trophy, ChevronRight, Flame, Play, FileText, Brain,
  Video, ChevronDown, CheckCircle, Plus, Trash2, ExternalLink,
  RefreshCw, AlertCircle, X, Award
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────
function getGradeId(level: string | undefined): string | null {
  if (level === '1st Secondary') return 'Grade10';
  if (level === '2nd Secondary') return 'Grade11';
  if (level === '3rd Secondary') return 'Grade12';
  return null;
}

function getGradeLabel(level: string | undefined): string {
  if (level === '1st Secondary') return '1st Secondary';
  if (level === '2nd Secondary') return '2nd Secondary';
  if (level === '3rd Secondary') return '3rd Secondary';
  return 'Not Specified';
}

const SESSION_KEY = 'secret_room_unlocked_grade';

interface SecretRoomContentItem {
  id: string;
  title: string;
  description: string | null;
  content_type: 'video' | 'pdf' | 'link' | 'message' | 'quiz';
  content_url: string | null;
  content_data: {
    academic_year?: string;
    quiz_question?: string;
    quiz_options?: string[];
    quiz_correct_answer?: string;
    points_rewarded?: number;
  } | null;
  created_at: string;
}

interface SecretTipItem {
  id: string;
  tip_text: string;
  academic_year: string;
  created_at: string;
  created_by: string | null;
}

// ─────────────────────────────────────────────
// Sub-Components
// ─────────────────────────────────────────────

// Gamification header bar
function GamificationHeader({ 
  points, 
  level, 
  streak = 0 
}: { 
  points: number; 
  level: number; 
  streak?: number 
}) {
  const nextLevelPoints = Math.pow(level * 10, 2);
  const prevLevelPoints = Math.pow((level - 1) * 10, 2);
  const levelProgressPoints = points - prevLevelPoints;
  const levelTargetPoints = nextLevelPoints - prevLevelPoints;
  const progressPercent = Math.min(100, Math.max(0, (levelProgressPoints / (levelTargetPoints || 1)) * 100));
  const isHighStreak = streak >= 5;

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-2xl p-4 sm:p-5 mb-6"
      style={{
        background: 'linear-gradient(135deg, #1a0f2e 0%, #111111 60%, #0d0d1a 100%)',
        border: '1px solid rgba(168,85,247,0.3)',
        boxShadow: '0 0 40px rgba(168,85,247,0.08)'
      }}
    >
      {/* BG shimmer */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <motion.div
          animate={{ x: ['-100%', '200%'] }}
          transition={{ duration: 5, repeat: Infinity, ease: 'linear', repeatDelay: 3 }}
          className="absolute top-0 left-0 w-1/3 h-full"
          style={{ background: 'linear-gradient(90deg, transparent, rgba(168,85,247,0.05), transparent)' }}
        />
      </div>

      <div className="relative z-10 flex flex-wrap items-center gap-4">
        {/* Points */}
        <div className="flex items-center gap-3 flex-1 min-w-[160px]">
          <div className="w-12 h-12 rounded-xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center shrink-0">
            <Trophy className="w-6 h-6 text-purple-300" />
          </div>
          <div>
            <p className="text-xs text-purple-400 font-mono uppercase tracking-wider">Challenge Points</p>
            <motion.p
              key={points}
              initial={{ scale: 1.2 }}
              animate={{ scale: 1 }}
              className="text-2xl font-bold text-white"
            >
              {points.toLocaleString()}
            </motion.p>
          </div>
        </div>

        {/* Divider */}
        <div className="hidden sm:block w-px h-10 bg-purple-500/20" />

        {/* Level & Progress */}
        <div className="flex-1 min-w-[160px]">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-brand-gold" />
              <span className="text-xs text-brand-gold font-semibold">Level {level}</span>
            </div>
            <span className="text-xs text-brand-gray font-mono">{points}/{nextLevelPoints}</span>
          </div>
          <div className="h-2.5 bg-gray-800 rounded-full overflow-hidden" style={{ border: '1px solid rgba(168,85,247,0.2)' }}>
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 1.2, ease: 'easeOut', delay: 0.3 }}
              className="h-full rounded-full"
              style={{ background: 'linear-gradient(90deg, #a855f7, #f59e0b)' }}
            />
          </div>
          <p className="text-xs text-brand-gray mt-1">{Math.max(0, nextLevelPoints - points)} points to Level {level + 1}</p>
        </div>

        {/* Divider */}
        <div className="hidden sm:block w-px h-10 bg-purple-500/20" />

        {/* Streak */}
        <div className="flex items-center gap-3">
          <motion.div
            animate={isHighStreak ? {
              boxShadow: ['0 0 15px rgba(249,115,22,0.4)', '0 0 30px rgba(249,115,22,0.7)', '0 0 15px rgba(249,115,22,0.4)'],
              scale: [1, 1.05, 1]
            } : {}}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
            style={{
              background: isHighStreak ? 'rgba(249,115,22,0.2)' : 'rgba(100,100,100,0.1)',
              border: `1px solid ${isHighStreak ? 'rgba(249,115,22,0.5)' : 'rgba(100,100,100,0.2)'}`
            }}
          >
            <Flame className={`w-6 h-6 ${isHighStreak ? 'text-orange-400' : 'text-gray-500'}`} />
          </motion.div>
          <div>
            <p className="text-xs font-mono uppercase tracking-wider" style={{ color: isHighStreak ? '#fb923c' : '#6b7280' }}>
              Streak
            </p>
            <div className="flex items-end gap-1">
              <span className={`text-2xl font-bold ${isHighStreak ? 'text-orange-300' : 'text-gray-400'}`}>
                {streak}
              </span>
              <span className="text-xs text-brand-gray mb-1">{streak === 1 ? 'Day' : 'Days'} 🔥</span>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// Interactive Quiz Card Component
function QuizCard({
  quiz,
  onAwardPoints,
  isCompleted
}: {
  quiz: SecretRoomContentItem;
  onAwardPoints: (points: number, title: string) => void;
  isCompleted: boolean;
}) {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);

  const qData = quiz.content_data;
  if (!qData) return null;

  const question = qData.quiz_question || '';
  const options = qData.quiz_options || [];
  const correctAnswer = qData.quiz_correct_answer || '';
  const points = qData.points_rewarded || 10;

  const handleSubmit = () => {
    if (!selectedOption || submitted) return;
    setSubmitted(true);
    
    // Check answer mapping (A->index 0, B->index 1, C->index 2, D->index 3)
    const optionLetters = ['A', 'B', 'C', 'D'];
    const selectedIndex = options.indexOf(selectedOption);
    const selectedLetter = selectedIndex !== -1 ? optionLetters[selectedIndex] : '';
    
    const correct = selectedLetter === correctAnswer || selectedOption === correctAnswer;
    setIsCorrect(correct);
    if (correct) {
      onAwardPoints(points, quiz.title);
      toast.success(`Correct! You earned +${points} points!`);
    } else {
      toast.error('Incorrect answer. Try again!');
    }
  };

  const handleRetry = () => {
    setSelectedOption(null);
    setSubmitted(false);
    setIsCorrect(null);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-5 rounded-2xl border bg-gray-950/40"
      style={{
        border: isCompleted 
          ? '1px solid rgba(16,185,129,0.3)' 
          : submitted && isCorrect === false
            ? '1px solid rgba(239,68,68,0.3)'
            : '1px solid rgba(99,102,241,0.25)'
      }}
    >
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
          <Brain className="w-5 h-5 text-indigo-400" />
        </div>
        <div className="flex-1">
          <h4 className="text-white font-bold text-sm">{quiz.title}</h4>
          <span className="text-brand-gold text-xs font-semibold font-mono">+{points} Challenge Points</span>
        </div>
        {isCompleted && (
          <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-medium flex items-center gap-1">
            <CheckCircle className="w-3.5 h-3.5" /> Completed
          </span>
        )}
      </div>

      <p className="text-white text-sm leading-relaxed mb-5 p-3 rounded-lg bg-white/5 border border-white/10">
        {question}
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
        {options.map((opt, i) => {
          const letter = ['A', 'B', 'C', 'D'][i];
          const isSelected = selectedOption === opt;
          
          let optStyle = {
            background: 'rgba(255,255,255,0.02)',
            border: '1px solid rgba(255,255,255,0.05)',
            color: '#d1d5db'
          };

          if (isSelected) {
            optStyle = {
              background: 'rgba(99,102,241,0.15)',
              border: '1px solid rgba(99,102,241,0.4)',
              color: '#ffffff'
            };
          }

          if (submitted) {
            const isCorrectOpt = letter === correctAnswer || opt === correctAnswer;
            if (isCorrectOpt) {
              optStyle = {
                background: 'rgba(16,185,129,0.15)',
                border: '1px solid rgba(16,185,129,0.4)',
                color: '#34d399'
              };
            } else if (isSelected && isCorrect === false) {
              optStyle = {
                background: 'rgba(239,68,68,0.15)',
                border: '1px solid rgba(239,68,68,0.4)',
                color: '#f87171'
              };
            }
          }

          return (
            <button
              key={i}
              onClick={() => !submitted && !isCompleted && setSelectedOption(opt)}
              disabled={submitted || isCompleted}
              className="p-3.5 rounded-xl text-left text-sm transition-all hover:bg-white/5 disabled:hover:bg-transparent flex items-start gap-2"
              style={optStyle}
            >
              <span className="font-mono font-bold text-indigo-400 shrink-0">{letter}.</span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>

      <div className="flex gap-2">
        {!submitted && !isCompleted && (
          <button
            onClick={handleSubmit}
            disabled={!selectedOption}
            className="w-full py-2.5 rounded-lg text-sm font-bold transition-all disabled:opacity-30 flex items-center justify-center gap-2"
            style={{ background: 'linear-gradient(135deg, #6366f1, #4f46e5)', color: 'white' }}
          >
            Submit Answer
          </button>
        )}

        {submitted && isCorrect === false && (
          <button
            onClick={handleRetry}
            className="w-full py-2.5 rounded-lg text-sm font-semibold transition-all hover:bg-white/10 flex items-center justify-center gap-2 text-indigo-300 border border-indigo-500/30 bg-indigo-500/5"
          >
            Try Again
          </button>
        )}

        {submitted && isCorrect && (
          <div className="w-full py-2.5 text-center text-emerald-400 text-sm font-bold bg-emerald-500/10 border border-emerald-500/20 rounded-lg flex items-center justify-center gap-2">
            <Award className="w-4 h-4 text-emerald-400" /> Success! Points added to your profile.
          </div>
        )}
      </div>
    </motion.div>
  );
}

// Teacher Admin Panel containing 3 real forms
function TeacherAdminPanel({
  onClose,
  allContent,
  secretTips,
  onRefresh,
  user
}: {
  onClose: () => void;
  allContent: SecretRoomContentItem[];
  secretTips: SecretTipItem[];
  onRefresh: () => void;
  user: any;
}) {
  const [activeTab, setActiveTab] = useState<'tips' | 'videos' | 'quizzes'>('tips');
  const [publishing, setPublishing] = useState(false);

  // Form states
  const [tipText, setTipText] = useState('');
  const [tipGrade, setTipGrade] = useState('Grade10');

  const [videoTitle, setVideoTitle] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoGrade, setVideoGrade] = useState('Grade10');

  const [quizQuestion, setQuizQuestion] = useState('');
  const [quizOptA, setQuizOptA] = useState('');
  const [quizOptB, setQuizOptB] = useState('');
  const [quizOptC, setQuizOptC] = useState('');
  const [quizOptD, setQuizOptD] = useState('');
  const [quizCorrect, setQuizCorrect] = useState('A');
  const [quizPoints, setQuizPoints] = useState(10);
  const [quizGrade, setQuizGrade] = useState('Grade10');

  // Submit Tip
  const handleAddTip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tipText.trim()) {
      toast.error('Please enter secret tip text');
      return;
    }
    setPublishing(true);
    try {
      const { error } = await supabase
        .from('secret_tips')
        .insert({
          tip_text: tipText.trim(),
          academic_year: tipGrade,
          created_by: user?.id
        });
      if (error) throw error;
      toast.success('Tip published successfully!');
      setTipText('');
      onRefresh();
    } catch (err: any) {
      toast.error('Failed to publish tip: ' + err.message);
    } finally {
      setPublishing(false);
    }
  };

  // Submit Video
  const handleUploadVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoTitle.trim() || !videoUrl.trim()) {
      toast.error('Please fill out video title and URL');
      return;
    }
    setPublishing(true);
    try {
      const { error } = await supabase
        .from('secret_room_content')
        .insert({
          title: videoTitle.trim(),
          content_type: 'video',
          content_url: videoUrl.trim(),
          content_data: { academic_year: videoGrade },
          created_by: user?.id
        });
      if (error) throw error;
      toast.success('Video lecture published successfully!');
      setVideoTitle('');
      setVideoUrl('');
      onRefresh();
    } catch (err: any) {
      toast.error('Failed to publish video: ' + err.message);
    } finally {
      setPublishing(false);
    }
  };

  // Submit Quiz
  const handleUploadQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quizQuestion.trim() || !quizOptA.trim() || !quizOptB.trim()) {
      toast.error('Please fill out question, Option A, and Option B');
      return;
    }
    setPublishing(true);
    try {
      const options = [quizOptA.trim(), quizOptB.trim(), quizOptC.trim() || 'C', quizOptD.trim() || 'D'];
      const { error } = await supabase
        .from('secret_room_content')
        .insert({
          title: `Challenge Quiz (${quizGrade})`,
          content_type: 'quiz',
          description: quizQuestion.trim().substring(0, 100),
          content_data: {
            academic_year: quizGrade,
            quiz_question: quizQuestion.trim(),
            quiz_options: options,
            quiz_correct_answer: quizCorrect,
            points_rewarded: Number(quizPoints)
          },
          created_by: user?.id
        });
      if (error) throw error;
      toast.success('Interactive quiz published successfully!');
      setQuizQuestion('');
      setQuizOptA('');
      setQuizOptB('');
      setQuizOptC('');
      setQuizOptD('');
      setQuizPoints(10);
      onRefresh();
    } catch (err: any) {
      toast.error('Failed to publish quiz: ' + err.message);
    } finally {
      setPublishing(false);
    }
  };

  const handleDeleteContent = async (id: string) => {
    if (!confirm('Are you sure you want to delete this content?')) return;
    try {
      const { error } = await supabase
        .from('secret_room_content')
        .delete()
        .eq('id', id);
      if (error) throw error;
      toast.success('Item deleted successfully');
      onRefresh();
    } catch (err: any) {
      toast.error('Delete failed: ' + err.message);
    }
  };

  const handleDeleteTip = async (id: string) => {
    if (!confirm('Are you sure you want to delete this tip?')) return;
    try {
      const { error } = await supabase
        .from('secret_tips')
        .delete()
        .eq('id', id);
      if (error) throw error;
      toast.success('Tip deleted successfully');
      onRefresh();
    } catch (err: any) {
      toast.error('Delete failed: ' + err.message);
    }
  };

  return (
    <div className="p-6 rounded-2xl bg-gray-950 border border-purple-500/20 mb-6 space-y-6">
      <div className="flex items-center justify-between border-b border-gray-900 pb-4">
        <div>
          <h3 className="text-lg font-bold text-brand-gold flex items-center gap-2">
            <Shield className="w-5 h-5 text-brand-gold" /> Teacher Control Panel
          </h3>
          <p className="text-brand-gray text-xs">Publish exclusive tips, video lectures, and quizzes to student feeds</p>
        </div>
        <button
          onClick={onClose}
          className="px-3 py-1.5 text-xs bg-gray-900 hover:bg-gray-800 border border-gray-800 text-white rounded-lg transition-colors"
        >
          Exit Panel
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Forms Side */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex gap-1 p-1 bg-gray-900 rounded-lg">
            <button
              onClick={() => setActiveTab('tips')}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all ${activeTab === 'tips' ? 'bg-brand-gold text-black' : 'text-gray-400 hover:text-white'}`}
            >
              Secret Tip
            </button>
            <button
              onClick={() => setActiveTab('videos')}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all ${activeTab === 'videos' ? 'bg-brand-gold text-black' : 'text-gray-400 hover:text-white'}`}
            >
              Video Lecture
            </button>
            <button
              onClick={() => setActiveTab('quizzes')}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all ${activeTab === 'quizzes' ? 'bg-brand-gold text-black' : 'text-gray-400 hover:text-white'}`}
            >
              Interactive Quiz
            </button>
          </div>

          <AnimatePresence mode="wait">
            {activeTab === 'tips' && (
              <motion.form
                key="tips-form"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                onSubmit={handleAddTip}
                className="space-y-3"
              >
                <div>
                  <label className="block text-xs text-zinc-300 mb-1">Secret Tip Content</label>
                  <textarea
                    value={tipText}
                    onChange={e => setTipText(e.target.value)}
                    placeholder="Enter special note or exam secret..."
                    rows={3}
                    className="w-full px-3 py-2 text-sm bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-300 mb-1">Target Grade</label>
                  <select
                    value={tipGrade}
                    onChange={e => setTipGrade(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-zinc-800 bg-zinc-900 text-zinc-100 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg"
                  >
                    <option className="bg-zinc-900 text-zinc-100" value="Grade10">1st Secondary (Grade 10)</option>
                    <option className="bg-zinc-900 text-zinc-100" value="Grade11">2nd Secondary (Grade 11)</option>
                    <option className="bg-zinc-900 text-zinc-100" value="Grade12">3rd Secondary (Grade 12)</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={publishing}
                  className="w-full py-2 bg-brand-gold hover:bg-brand-gold/90 text-black text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" /> Publish Tip
                </button>
              </motion.form>
            )}

            {activeTab === 'videos' && (
              <motion.form
                key="videos-form"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                onSubmit={handleUploadVideo}
                className="space-y-3"
              >
                <div>
                  <label className="block text-xs text-zinc-300 mb-1">Video Title</label>
                  <input
                    type="text"
                    value={videoTitle}
                    onChange={e => setVideoTitle(e.target.value)}
                    placeholder="e.g. Master Conditional If Clauses"
                    className="w-full px-3 py-2 text-sm bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-300 mb-1">Video Embed URL</label>
                  <input
                    type="text"
                    value={videoUrl}
                    onChange={e => setVideoUrl(e.target.value)}
                    placeholder="https://youtube.com/embed/..."
                    className="w-full px-3 py-2 text-sm bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-300 mb-1">Target Grade</label>
                  <select
                    value={videoGrade}
                    onChange={e => setVideoGrade(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-zinc-800 bg-zinc-900 text-zinc-100 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg"
                  >
                    <option className="bg-zinc-900 text-zinc-100" value="Grade10">1st Secondary (Grade 10)</option>
                    <option className="bg-zinc-900 text-zinc-100" value="Grade11">2nd Secondary (Grade 11)</option>
                    <option className="bg-zinc-900 text-zinc-100" value="Grade12">3rd Secondary (Grade 12)</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={publishing}
                  className="w-full py-2 bg-brand-gold hover:bg-brand-gold/90 text-black text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" /> Publish Video
                </button>
              </motion.form>
            )}

            {activeTab === 'quizzes' && (
              <motion.form
                key="quizzes-form"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                onSubmit={handleUploadQuiz}
                className="space-y-3"
              >
                <div>
                  <label className="block text-xs text-zinc-300 mb-1">Question Text</label>
                  <textarea
                    value={quizQuestion}
                    onChange={e => setQuizQuestion(e.target.value)}
                    placeholder="Enter quiz question..."
                    rows={2}
                    className="w-full px-3 py-2 text-sm bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-zinc-500 mb-0.5">Option A</label>
                    <input
                      type="text"
                      value={quizOptA}
                      onChange={e => setQuizOptA(e.target.value)}
                      placeholder="Answer choice A"
                      className="w-full px-2 py-1 text-xs bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-zinc-500 mb-0.5">Option B</label>
                    <input
                      type="text"
                      value={quizOptB}
                      onChange={e => setQuizOptB(e.target.value)}
                      placeholder="Answer choice B"
                      className="w-full px-2 py-1 text-xs bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-zinc-500 mb-0.5">Option C</label>
                    <input
                      type="text"
                      value={quizOptC}
                      onChange={e => setQuizOptC(e.target.value)}
                      placeholder="Answer choice C"
                      className="w-full px-2 py-1 text-xs bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-zinc-500 mb-0.5">Option D</label>
                    <input
                      type="text"
                      value={quizOptD}
                      onChange={e => setQuizOptD(e.target.value)}
                      placeholder="Answer choice D"
                      className="w-full px-2 py-1 text-xs bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block text-xs text-zinc-300 mb-1">Correct Answer</label>
                    <select
                      value={quizCorrect}
                      onChange={e => setQuizCorrect(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs border border-zinc-800 bg-zinc-900 text-zinc-100 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg"
                    >
                      <option className="bg-zinc-900 text-zinc-100" value="A">A</option>
                      <option className="bg-zinc-900 text-zinc-100" value="B">B</option>
                      <option className="bg-zinc-900 text-zinc-100" value="C">C</option>
                      <option className="bg-zinc-900 text-zinc-100" value="D">D</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-300 mb-1">Points</label>
                    <input
                      type="number"
                      value={quizPoints}
                      onChange={e => setQuizPoints(Number(e.target.value))}
                      className="w-full px-2 py-1 text-xs bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-zinc-300 mb-1">Target Grade</label>
                  <select
                    value={quizGrade}
                    onChange={e => setQuizGrade(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-zinc-800 bg-zinc-900 text-zinc-100 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg"
                  >
                    <option className="bg-zinc-900 text-zinc-100" value="Grade10">1st Secondary (Grade 10)</option>
                    <option className="bg-zinc-900 text-zinc-100" value="Grade11">2nd Secondary (Grade 11)</option>
                    <option className="bg-zinc-900 text-zinc-100" value="Grade12">3rd Secondary (Grade 12)</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={publishing}
                  className="w-full py-2 bg-brand-gold hover:bg-brand-gold/90 text-black text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" /> Publish Quiz
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>

        {/* Existing Content Manager List */}
        <div className="lg:col-span-7 space-y-4">
          <div className="p-4 rounded-xl bg-gray-900 border border-gray-800">
            <h4 className="text-sm font-bold text-white mb-3">Secret Room Content Feed Manager</h4>
            
            {/* Display list of published contents */}
            <div className="space-y-4 max-h-[300px] overflow-y-auto pr-1">
              
              {/* Published Tips */}
              <div>
                <h5 className="text-xs font-bold text-brand-gold border-b border-gray-800 pb-1 mb-2">Secret Tips ({secretTips.length})</h5>
                {secretTips.length === 0 ? (
                  <p className="text-[10px] text-gray-500">No secret tips published yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {secretTips.map(tip => (
                      <div key={tip.id} className="flex items-center justify-between p-2 rounded bg-black/40 border border-gray-800/50 text-xs">
                        <span className="text-gray-300 truncate max-w-[280px]">{tip.tip_text}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[9px] px-1 bg-gray-800 text-gray-400 rounded font-mono">{tip.academic_year}</span>
                          <button onClick={() => handleDeleteTip(tip.id)} className="text-red-400 hover:text-red-300">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Published Content Lectures & Quizzes */}
              <div>
                <h5 className="text-xs font-bold text-brand-gold border-b border-gray-800 pb-1 mb-2">Videos & Quizzes ({allContent.length})</h5>
                {allContent.length === 0 ? (
                  <p className="text-[10px] text-gray-500">No video lectures or quizzes published yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {allContent.map(item => {
                      const grade = item.content_data?.academic_year || 'N/A';
                      return (
                        <div key={item.id} className="flex items-center justify-between p-2 rounded bg-black/40 border border-gray-800/50 text-xs">
                          <div className="flex items-center gap-2 max-w-[280px]">
                            <span className={`px-1 py-0.5 rounded text-[8px] font-bold ${item.content_type === 'video' ? 'bg-blue-500/20 text-blue-300' : 'bg-indigo-500/20 text-indigo-300'}`}>
                              {item.content_type.toUpperCase()}
                            </span>
                            <span className="text-gray-300 truncate">{item.title}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[9px] px-1 bg-gray-800 text-gray-400 rounded font-mono">{grade}</span>
                            <button onClick={() => handleDeleteContent(item.id)} className="text-red-400 hover:text-red-300">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Student Room View
function StudentRoomView({
  gradeId,
  isAdmin,
  onClose,
  allContent,
  secretTips,
  onRefresh,
  completedQuizzes,
  onAwardPoints,
  studentPoints,
  studentLevel,
  studentStreak,
  user
}: {
  gradeId: string;
  isAdmin: boolean;
  onClose: () => void;
  allContent: SecretRoomContentItem[];
  secretTips: SecretTipItem[];
  onRefresh: () => void;
  completedQuizzes: string[];
  onAwardPoints: (points: number, title: string) => void;
  studentPoints: number;
  studentLevel: number;
  studentStreak: number;
  user: any;
}) {
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [previewGrade, setPreviewGrade] = useState<string>(gradeId);
  const [activeTab, setActiveTab] = useState<'video' | 'quiz'>('video');
  const [activeVideoUrl, setActiveVideoUrl] = useState<string | null>(null);

  const targetGrade = isAdmin ? previewGrade : gradeId;

  // Filter content by target grade
  const filteredContent = allContent.filter(item => {
    const itemGrade = item.content_data?.academic_year;
    return itemGrade === targetGrade;
  });

  const videos = filteredContent.filter(item => item.content_type === 'video');
  const quizzes = filteredContent.filter(item => item.content_type === 'quiz');

  // Filter tips
  const filteredTips = secretTips.filter(tip => tip.academic_year === targetGrade);

  // Embed URL helper for YouTube
  const getEmbedUrl = (url: string) => {
    let videoId = url;
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    if (match && match[2].length === 11) {
      videoId = match[2];
    }
    return `https://www.youtube.com/embed/${videoId}?autoplay=1`;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      {/* Banner / Admin Controls Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gray-950 p-4 border border-gray-900 rounded-2xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-gold/15 border-2 border-brand-gold/40 flex items-center justify-center text-xl">
            🔒
          </div>
          <div>
            <h2 className="text-white font-bold text-base leading-tight">Secret Room Dashboard</h2>
            <p className="text-brand-gray text-xs mt-0.5">
              {isAdmin ? 'Teacher Gate View' : `Exclusive Content for ${getGradeLabel(user?.user_metadata?.academic_level)}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isAdmin && (
            <>
              <button
                onClick={() => setShowAdminPanel(!showAdminPanel)}
                className="px-3.5 py-1.5 text-xs font-bold rounded-lg border transition-all bg-purple-500/10 border-purple-500/30 text-purple-300 hover:bg-purple-500/20"
              >
                {showAdminPanel ? 'Show Student Room' : 'Manage Content'}
              </button>
              
              {!showAdminPanel && (
                <select
                  value={previewGrade}
                  onChange={e => setPreviewGrade(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-zinc-800 bg-zinc-900 text-zinc-100 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg"
                >
                  <option className="bg-zinc-900 text-zinc-100" value="Grade10">Grade 10 Preview</option>
                  <option className="bg-zinc-900 text-zinc-100" value="Grade11">Grade 11 Preview</option>
                  <option className="bg-zinc-900 text-zinc-100" value="Grade12">Grade 12 Preview</option>
                </select>
              )}
            </>
          )}

          <button
            onClick={onClose}
            className="px-3 py-1.5 text-xs bg-gray-900 hover:bg-gray-800 text-white rounded-lg border border-gray-800 transition-colors"
          >
            Leave Room
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {showAdminPanel && isAdmin ? (
          <motion.div
            key="admin-panel"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <TeacherAdminPanel 
              onClose={() => setShowAdminPanel(false)}
              allContent={allContent}
              secretTips={secretTips}
              onRefresh={onRefresh}
              user={user}
            />
          </motion.div>
        ) : (
          <motion.div
            key="student-view"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            {/* Gamification Header */}
            <GamificationHeader 
              points={studentPoints} 
              level={studentLevel} 
              streak={studentStreak} 
            />

            {/* Secret Tips Feed */}
            {filteredTips.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-[#130f03] to-[#0a0a0a] border border-amber-500/20"
              >
                <div className="flex items-center gap-2 mb-3">
                  <Star className="w-4 h-4 text-brand-gold fill-brand-gold" />
                  <h4 className="text-white font-bold text-sm">Teacher's Secret Tips</h4>
                </div>
                <ul className="space-y-2.5">
                  {filteredTips.map((tip, idx) => (
                    <li key={tip.id} className="text-sm text-brand-gray flex items-start gap-2">
                      <span className="font-mono text-brand-gold shrink-0 mt-0.5">#{idx + 1}</span>
                      <span>{tip.tip_text}</span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            )}

            {/* Content Tabs Headers */}
            <div className="flex gap-4 border-b border-gray-900 pb-px">
              <button
                onClick={() => setActiveTab('video')}
                className={`pb-3 text-sm font-semibold transition-colors flex items-center gap-2 relative ${activeTab === 'video' ? 'text-brand-gold font-bold' : 'text-gray-400 hover:text-white'}`}
              >
                <Video className="w-4 h-4" /> Video Lectures ({videos.length})
                {activeTab === 'video' && (
                  <motion.div layoutId="tab-underline" className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-gold" />
                )}
              </button>
              <button
                onClick={() => setActiveTab('quiz')}
                className={`pb-3 text-sm font-semibold transition-colors flex items-center gap-2 relative ${activeTab === 'quiz' ? 'text-brand-gold font-bold' : 'text-gray-400 hover:text-white'}`}
              >
                <Brain className="w-4 h-4" /> Interactive Quizzes ({quizzes.length})
                {activeTab === 'quiz' && (
                  <motion.div layoutId="tab-underline" className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-gold" />
                )}
              </button>
            </div>

            {/* Content Tabs Display */}
            <div className="min-h-[220px]">
              
              {/* Videos Grid */}
              {activeTab === 'video' && (
                videos.length === 0 ? (
                  <div className="text-center py-16 border border-dashed border-gray-800 rounded-2xl bg-white/[0.01]">
                    <Video className="w-10 h-10 text-gray-700 mx-auto mb-2" />
                    <p className="text-sm text-gray-400 font-semibold">No Video Lectures Published</p>
                    <p className="text-xs text-gray-500 mt-1">Check back later for exclusive updates from the teacher.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {videos.map(vid => (
                      <motion.div
                        whileHover={{ y: -3 }}
                        key={vid.id}
                        className="p-5 rounded-2xl bg-gray-950 border border-gray-900 hover:border-blue-500/30 flex flex-col justify-between"
                      >
                        <div>
                          <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mb-4">
                            <Play className="w-5 h-5 text-blue-400 fill-blue-400" />
                          </div>
                          <h4 className="text-white font-bold text-sm mb-2 leading-snug">{vid.title}</h4>
                          {vid.description && <p className="text-brand-gray text-xs">{vid.description}</p>}
                        </div>
                        <button
                          onClick={() => {
                            if (vid.content_url) {
                              setActiveVideoUrl(vid.content_url);
                            }
                          }}
                          className="mt-4 w-full py-2.5 bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 text-xs font-bold rounded-lg border border-blue-500/20 transition-all flex items-center justify-center gap-1.5"
                        >
                          <Play className="w-4 h-4" /> Watch Lecture
                        </button>
                      </motion.div>
                    ))}
                  </div>
                )
              )}

              {/* Quizzes List */}
              {activeTab === 'quiz' && (
                quizzes.length === 0 ? (
                  <div className="text-center py-16 border border-dashed border-gray-800 rounded-2xl bg-white/[0.01]">
                    <Brain className="w-10 h-10 text-gray-700 mx-auto mb-2" />
                    <p className="text-sm text-gray-400 font-semibold">No Quizzes Published</p>
                    <p className="text-xs text-gray-500 mt-1">Check back later for new interactive quiz challenges.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    {quizzes.map(quiz => {
                      const isCompleted = completedQuizzes.includes(quiz.id);
                      return (
                        <QuizCard
                          key={quiz.id}
                          quiz={quiz}
                          isCompleted={isCompleted}
                          onAwardPoints={onAwardPoints}
                        />
                      );
                    })}
                  </div>
                )
              )}

            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Video Player Modal */}
      <AnimatePresence>
        {activeVideoUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveVideoUrl(null)}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              onClick={e => e.stopPropagation()}
              className="relative w-full max-w-4xl aspect-video rounded-2xl overflow-hidden bg-black border border-gray-800"
            >
              <button
                onClick={() => setActiveVideoUrl(null)}
                className="absolute top-4 right-4 z-10 p-2 rounded-full bg-black/60 hover:bg-black text-white transition-colors border border-white/10"
              >
                <X className="w-5 h-5" />
              </button>

              {activeVideoUrl.includes('youtube.com') || activeVideoUrl.includes('youtu.be') ? (
                <iframe
                  src={getEmbedUrl(activeVideoUrl)}
                  className="w-full h-full"
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                  title="Lecture Video"
                />
              ) : (
                <video
                  src={activeVideoUrl}
                  controls
                  autoPlay
                  className="w-full h-full"
                />
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ─────────────────────────────────────────────
// MAIN EXPORT
// ─────────────────────────────────────────────
interface SecretRoomEntryProps {
  onNavigate?: (page: string) => void;
}

export function SecretRoomEntry({ onNavigate: _onNavigate }: SecretRoomEntryProps) {
  const { user, adminRole, loading: authLoading } = useAuth();

  const academicLevel = user?.user_metadata?.academic_level;
  const gradeId = getGradeId(academicLevel);
  const gradeLabel = getGradeLabel(academicLevel);
  const isAdmin = adminRole === 'super_admin' || adminRole === 'admin';

  const [showLockScreen, setShowLockScreen] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [showRoomContent, setShowRoomContent] = useState(false);

  const [password, setPassword] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isHovered, setIsHovered] = useState(false);

  // Gamification states
  const [studentPoints, setStudentPoints] = useState(0);
  const [studentLevel, setStudentLevel] = useState(1);
  const [studentStreak, setStudentStreak] = useState(0);

  // Content feeds
  const [allContent, setAllContent] = useState<SecretRoomContentItem[]>([]);
  const [secretTips, setSecretTips] = useState<SecretTipItem[]>([]);
  const [completedQuizzes, setCompletedQuizzes] = useState<string[]>([]);

  // Load student stats
  const fetchProfileStats = async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from('profiles')
      .select('points, level, streak_days')
      .eq('id', user.id)
      .maybeSingle();

    if (!error && data) {
      setStudentPoints(data.points || 0);
      setStudentLevel(data.level || 1);
      setStudentStreak(data.streak_days || 0);
    }
  };

  // Fetch content
  const fetchSecretRoomContent = async () => {
    try {
      const { data, error } = await supabase
        .from('secret_room_content')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setAllContent(data || []);
    } catch (err: any) {
      console.error('Error fetching content:', err);
    }
  };

  // Fetch secret tips
  const fetchSecretTips = async () => {
    try {
      const { data, error } = await supabase
        .from('secret_tips')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setSecretTips(data || []);
    } catch (err: any) {
      console.error('Error fetching secret tips:', err);
    }
  };

  const handleRefreshAll = () => {
    fetchSecretRoomContent();
    fetchSecretTips();
    fetchProfileStats();
  };

  // Load on mount
  useEffect(() => {
    fetchSecretRoomContent();
    fetchSecretTips();
  }, []);

  // Load stats when user is loaded
  useEffect(() => {
    if (user) {
      fetchProfileStats();
    }
  }, [user]);

  // Restore session unlock
  useEffect(() => {
    if (!authLoading && user) {
      const saved = sessionStorage.getItem(SESSION_KEY);
      if (saved && saved === gradeId) setIsUnlocked(true);
    }
  }, [user, authLoading, gradeId]);

  const handleCardClick = () => {
    if (!user) return;
    if (isAdmin) { setShowRoomContent(true); return; }
    if (isUnlocked) { setShowRoomContent(true); return; }
    setShowLockScreen(true);
  };

  const handleValidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradeId) { 
      setError('Please select your academic year from your profile settings first.'); 
      return; 
    }
    if (!password.trim() || !accessCode.trim()) { 
      setError('Please enter both the access code and room password.'); 
      return; 
    }
    setLoading(true);
    setError('');
    try {
      const result = await validateSecretRoomAccess(gradeId, accessCode.trim(), password.trim());
      if (result.success) {
        sessionStorage.setItem(SESSION_KEY, gradeId!);
        setIsUnlocked(true);
        setShowLockScreen(false);
        setShowRoomContent(true);
      } else {
        setError(result.message || 'Incorrect access code or password.');
      }
    } catch {
      setError('An error occurred during verification. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleAwardPoints = async (pointsToAward: number, quizTitle: string) => {
    if (!user) return;
    const currentQuiz = allContent.find(c => c.title === quizTitle || (c.content_type === 'quiz' && c.title === quizTitle));
    if (!currentQuiz) return;

    // Guard: already completed
    if (completedQuizzes.includes(currentQuiz.id)) return;

    // Update local state instantly
    const newPoints = studentPoints + pointsToAward;
    const newLevel = Math.max(1, Math.floor(Math.sqrt(newPoints) / 10) + 1);
    setStudentPoints(newPoints);
    setStudentLevel(newLevel);

    // Save state
    const newCompleted = [...completedQuizzes, currentQuiz.id];
    setCompletedQuizzes(newCompleted);

    try {
      // 1. Update profiles table
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          points: newPoints,
          level: newLevel
        })
        .eq('id', user.id);

      if (profileError) throw profileError;

      // 2. Log activity
      await supabase
        .from('gamification_activity')
        .insert({
          student_id: user.id,
          activity_type: 'points_earned',
          description: `Completed Secret Room Quiz: ${quizTitle}`,
          points_change: pointsToAward
        });
    } catch (err) {
      console.error('Error awarding quiz points:', err);
    }
  };

  if (authLoading) return null;

  // ── Show full room content ──
  if (showRoomContent) {
    return (
      <StudentRoomView
        gradeId={isAdmin ? 'Grade12' : (gradeId || 'Grade10')}
        isAdmin={isAdmin}
        onClose={() => setShowRoomContent(false)}
        allContent={allContent}
        secretTips={secretTips}
        onRefresh={handleRefreshAll}
        completedQuizzes={completedQuizzes}
        onAwardPoints={handleAwardPoints}
        studentPoints={studentPoints}
        studentLevel={studentLevel}
        studentStreak={studentStreak}
        user={user}
      />
    );
  }

  // ── Entry card ──
  return (
    <>
      <motion.div
        onHoverStart={() => setIsHovered(true)}
        onHoverEnd={() => setIsHovered(false)}
        onClick={handleCardClick}
        className={`relative overflow-hidden rounded-2xl cursor-pointer transition-all duration-500 ${
          isUnlocked || isAdmin
            ? 'border-2 border-brand-gold/50 shadow-lg shadow-brand-gold/10'
            : 'border border-gray-800 hover:border-gray-600'
        }`}
        style={{
          background: isUnlocked || isAdmin
            ? 'linear-gradient(135deg, rgba(245,158,11,0.15), rgba(17,17,17,1))'
            : 'linear-gradient(135deg, #111111, #0a0a0a)',
          boxShadow: isUnlocked || isAdmin ? '0 0 40px rgba(245,158,11,0.08)' : 'none'
        }}
      >
        <motion.div
          animate={{ opacity: isUnlocked || isAdmin ? [0.3, 0.6, 0.3] : 0, scale: isHovered ? 1.1 : 1 }}
          transition={{ duration: 3, repeat: Infinity }}
          className="absolute -top-20 -right-20 w-60 h-60 bg-brand-gold/20 rounded-full blur-3xl pointer-events-none"
        />
        {(isUnlocked || isAdmin) && [...Array(5)].map((_, i) => (
          <motion.div
            key={i}
            animate={{ y: [-20, -45], opacity: [0, 1, 0], scale: [0.5, 1, 0.5] }}
            transition={{ duration: 2, repeat: Infinity, delay: i * 0.4 }}
            className="absolute w-1.5 h-1.5 bg-brand-gold rounded-full pointer-events-none"
            style={{ left: `${18 + i * 14}%`, top: '62%' }}
          />
        ))}

        <div className="relative z-10 p-6 sm:p-8">
          <div className="flex items-start gap-4">
            <motion.div
              animate={{ rotate: (isUnlocked || isAdmin) && isHovered ? [0, -10, 10, 0] : 0, scale: isHovered ? 1.1 : 1 }}
              transition={{ duration: 0.5 }}
              className={`w-16 h-16 rounded-2xl flex items-center justify-center shrink-0 ${
                isUnlocked || isAdmin ? 'bg-brand-gold/20 border-2 border-brand-gold/50' : 'bg-gray-800/50 border border-gray-700'
              }`}
            >
              {isUnlocked || isAdmin
                ? <Unlock className="w-8 h-8 text-brand-gold" />
                : <Lock className="w-8 h-8 text-gray-500" />}
            </motion.div>

            <div className="flex-1 min-w-0">
              <h3 className={`text-xl font-bold mb-1 ${isUnlocked || isAdmin ? 'text-brand-gold' : 'text-white'}`}>
                Secret Room
              </h3>
              <p className="text-brand-gray text-sm mb-3">
                {isAdmin ? 'Admin Direct Access — Click to enter'
                  : isUnlocked ? 'Room Unlocked! Click to view exclusive content'
                  : 'Exclusive Content — Enter access code and password to enter'}
              </p>
              <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm ${
                isUnlocked || isAdmin
                  ? 'bg-brand-gold/20 border border-brand-gold/30'
                  : 'bg-gray-800/50 border border-gray-700'
              }`}>
                {isUnlocked || isAdmin
                  ? <><Sparkles className="w-4 h-4 text-brand-gold" /><span className="text-brand-gold font-medium font-mono">UNLOCKED</span></>
                  : <><Lock className="w-4 h-4 text-gray-500" /><span className="text-gray-400 font-mono">LOCKED</span></>}
              </span>
              {!user && <span className="text-xs text-brand-gray ml-2">Please log in first</span>}
            </div>

            <motion.div animate={{ x: isHovered ? 5 : 0 }} className={`shrink-0 self-center ${isUnlocked || isAdmin ? 'text-brand-gold' : 'text-gray-600'}`}>
              <ChevronRight className="w-6 h-6" />
            </motion.div>
          </div>
        </div>

        {!isUnlocked && !isAdmin && (
          <div className="absolute inset-0 opacity-5 pointer-events-none" style={{
            backgroundImage: 'repeating-linear-gradient(45deg,transparent,transparent 10px,rgba(255,255,255,0.03) 10px,rgba(255,255,255,0.03) 20px)'
          }} />
        )}
      </motion.div>

      {/* ── CYBERPUNK LOCK SCREEN MODAL ── */}
      <AnimatePresence>
        {showLockScreen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: 'rgba(0,0,0,0.95)' }}
            onClick={() => setShowLockScreen(false)}
          >
            {/* Scanline */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              <motion.div
                animate={{ y: ['-100%', '200%'] }}
                transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}
                className="w-full h-1 bg-gradient-to-r from-transparent via-brand-gold/20 to-transparent"
              />
            </div>

            <motion.div
              initial={{ scale: 0.85, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.85, opacity: 0, y: 20 }}
              transition={{ type: 'spring', stiffness: 300, damping: 25 }}
              onClick={e => e.stopPropagation()}
              className="relative w-full max-w-md overflow-hidden"
              style={{
                background: 'linear-gradient(135deg, #0a0a1a, #111111, #0a0a0a)',
                border: '1px solid rgba(245,158,11,0.4)',
                borderRadius: '16px',
                boxShadow: '0 0 60px rgba(245,158,11,0.15), inset 0 1px 0 rgba(245,158,11,0.1)'
              }}
            >
              {/* Corner accents */}
              {['top-0 left-0 border-t-2 border-l-2', 'top-0 right-0 border-t-2 border-r-2',
                'bottom-0 left-0 border-b-2 border-l-2', 'bottom-0 right-0 border-b-2 border-r-2'].map((cls, i) => (
                <div key={i} className={`absolute w-5 h-5 border-brand-gold/60 ${cls}`} />
              ))}

              {/* Top strip */}
              <div className="flex items-center gap-2 px-6 py-3 border-b border-brand-gold/20 bg-brand-gold/5">
                <Shield className="w-4 h-4 text-brand-gold" />
                <span className="text-brand-gold text-xs font-mono tracking-wider uppercase">SECURE ACCESS REQUIRED</span>
                <div className="ml-auto flex gap-1">
                  {[0, 1, 2].map(i => (
                    <motion.div key={i}
                      animate={{ opacity: [1, 0.2, 1] }}
                      transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.4 }}
                      className="w-1.5 h-1.5 rounded-full bg-brand-gold"
                    />
                  ))}
                </div>
              </div>

              <div className="p-6">
                <div className="text-center mb-6">
                  <motion.div
                    animate={{ boxShadow: ['0 0 20px rgba(245,158,11,0.3)', '0 0 40px rgba(245,158,11,0.6)', '0 0 20px rgba(245,158,11,0.3)'] }}
                    transition={{ duration: 2, repeat: Infinity }}
                    className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-brand-gold/20 to-brand-gold/5 border-2 border-brand-gold/50 flex items-center justify-center"
                  >
                    <Lock className="w-10 h-10 text-brand-gold" />
                  </motion.div>
                  <h2 className="text-xl font-bold text-white mb-1">Secret Room</h2>
                  <p className="text-brand-gray text-sm">
                    {gradeId ? `Gated for ${gradeLabel}` : 'Please select your academic year first'}
                  </p>
                </div>

                {gradeId ? (
                  <form onSubmit={handleValidate} className="space-y-4">
                    {/* Access Code */}
                    <div>
                      <label className="block text-xs font-mono text-zinc-300 mb-2 uppercase tracking-wider">
                        Personal Access Code
                      </label>
                      <div className="relative">
                        <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                        <input
                          type="text"
                          placeholder="SR-XX-XXXXXXXX"
                          value={accessCode}
                          onChange={e => { setAccessCode(e.target.value.toUpperCase()); setError(''); }}
                          className="w-full pl-10 pr-4 py-3 rounded-lg font-mono text-sm bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
                          autoComplete="off" spellCheck={false}
                        />
                      </div>
                    </div>

                    {/* Password */}
                    <div>
                      <label className="block text-xs font-mono text-zinc-300 mb-2 uppercase tracking-wider">
                        Room Password
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          placeholder="Enter password"
                          value={password}
                          onChange={e => { setPassword(e.target.value); setError(''); }}
                          className="w-full pl-10 pr-10 py-3 rounded-lg text-sm bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
                        />
                        <button type="button" onClick={() => setShowPassword(v => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-gray hover:text-white transition-colors">
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <AnimatePresence>
                      {error && (
                        <motion.div initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                          className="p-3 rounded-lg text-sm text-red-400 text-center"
                          style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)' }}>
                          {error}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <motion.button
                      type="submit" disabled={loading} whileTap={{ scale: 0.97 }}
                      className="w-full py-3 font-bold text-black rounded-lg transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                      style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)' }}>
                      {loading ? (
                        <>
                          <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                            className="w-5 h-5 border-2 border-black/30 border-t-black rounded-full" />
                          Verifying...
                        </>
                      ) : (
                        <><Unlock className="w-5 h-5" /> Unlock Secret Room</>
                      )}
                    </motion.button>

                    <p className="text-center text-xs text-brand-gray">
                      Don't have a code?{' '}
                      <span className="text-brand-gold cursor-pointer hover:underline">
                        Contact your teacher to get your access code
                      </span>
                    </p>
                  </form>
                ) : (
                  <div className="text-center space-y-4">
                    <div className="p-4 rounded-lg" style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)' }}>
                      <p className="text-red-400 text-sm">Please select your academic year in your profile settings first</p>
                    </div>
                    <button onClick={() => setShowLockScreen(false)}
                      className="w-full py-3 bg-gray-800 hover:bg-gray-700 text-white rounded-lg transition-colors">
                      Close
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
