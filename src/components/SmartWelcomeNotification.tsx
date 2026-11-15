import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStudentAnalytics } from '../hooks/useStudentAnalytics';
import { useLanguage } from '../contexts/LanguageContext';
import { X, BookOpen, Zap, ChevronLeft } from 'lucide-react';
import { Button } from './ui';

interface WelcomeMessage {
  id: string;
  title: string;
  message: string;
  type: 'welcome' | 'reminder' | 'achievement' | 'motivation';
  action?: {
    label: string;
    onClick: () => void;
  };
}

interface SmartWelcomeNotificationProps {
  onClose?: () => void;
  showOnMount?: boolean;
}

export const SmartWelcomeNotification: React.FC<SmartWelcomeNotificationProps> = ({
  onClose,
  showOnMount = true
}) => {
  const { language, t, dir } = useLanguage();
  const { analytics, courseProgress, getRemainingLectures } = useStudentAnalytics();
  const [isVisible, setIsVisible] = useState(false);
  const [messages, setMessages] = useState<WelcomeMessage[]>([]);
  const [currentMessageIndex, setCurrentMessageIndex] = useState(0);

  useEffect(() => {
    if (!showOnMount) return;
    
    // Show notification after a short delay
    const timer = setTimeout(() => {
      generateMessages();
    }, 1000);

    return () => clearTimeout(timer);
  }, [showOnMount, analytics, courseProgress]);

  const generateMessages = async () => {
    const generatedMessages: WelcomeMessage[] = [];
    
    if (!analytics) return;

    // 1. Welcome message with personalized greeting
    const welcomeMsg: WelcomeMessage = {
      id: 'welcome',
      title: language === "ar" ? `مرحباً ${analytics.full_name || 'طالبنا العزيز'}! 👋` : `Welcome ${analytics.full_name || 'dear student'}! 👋`,
      message: '',
      type: 'welcome'
    };

    // Generate specific message based on progress
    if (courseProgress.length > 0) {
      const activeCourse = courseProgress[0]; // Most recent active course
      const remaining = activeCourse.total_content - activeCourse.completed_content;
      
      if (remaining > 0) {
        welcomeMsg.message = language === "ar" ? `لديك ${remaining} ${remaining === 1 ? 'درس' : 'دروس'} متبقية لإكمال الفصل "${activeCourse.course_title}"، واصل! 💪` : `You have ${remaining} ${remaining === 1 ? 'lecture' : 'lectures'} remaining to complete chapter "${activeCourse.course_title}", keep going! 💪`;
        welcomeMsg.action = {
          label: language === "ar" ? 'متابعة التعلم' : 'Continue Learning',
          onClick: () => {
            // Navigate to course content
            window.location.href = `/courses/${activeCourse.course_id}`;
          }
        };
      } else if (activeCourse.progress_percentage >= 100) {
        welcomeMsg.message = language === "ar" ? `🎉 مبروك! لقد أكملت الفصل "${activeCourse.course_title}" بنجاح! استمر في التألق!` : `🎉 Congratulations! You have successfully completed chapter "${activeCourse.course_title}"! Keep shining!`;
        welcomeMsg.type = 'achievement';
      } else {
        welcomeMsg.message = language === "ar" ? 'إنت على الطريق الصح! أكمل ما بدأته وحقق أهدافك التعليمية.' : 'You are on the right track! Complete what you started and achieve your learning goals.';
        welcomeMsg.type = 'motivation';
      }
    } else {
      welcomeMsg.message = language === "ar" ? 'ابدأ رحلتك التعليمية اليوم بالتسجيل في أحد الكورسات المتاحة.' : 'Start your learning journey today by enrolling in one of the available courses.';
      welcomeMsg.action = {
        label: language === "ar" ? 'استكشف الكورسات' : 'Explore Courses',
        onClick: () => {
          window.location.href = '/courses';
        }
      };
    }

    generatedMessages.push(welcomeMsg);

    // 2. Streak reminder
    if (analytics.streak_days > 0) {
      generatedMessages.push({
        id: 'streak',
        title: language === "ar" ? '🔥 مواظبة التعلم اليومية' : '🔥 Daily Learning Streak',
        message: language === "ar" ? `حافظ على مواظبتك! ${analytics.streak_days} أيام متتالية من التعلم. لا تفوّت اليوم!` : `Keep your streak going! ${analytics.streak_days} consecutive days of learning. Don't miss today!`,
        type: 'reminder'
      });
    }

    // 3. Points motivation
    if (analytics.points > 0) {
      const nextLevel = analytics.level + 1;
      const nextLevelPoints = Math.pow((nextLevel - 1) * 10, 2);
      const remaining = nextLevelPoints - analytics.points;
      
      if (remaining > 0) {
        generatedMessages.push({
          id: 'points',
          title: language === "ar" ? '⭐ نقاطك وتقدمك' : '⭐ Your Points & Progress',
          message: language === "ar" ? `لديك ${analytics.points} نقطة. أكمل ${remaining} نقاط إضافية للوصول إلى المستوى ${nextLevel}!` : `You have ${analytics.points} points. Complete ${remaining} more points to reach level ${nextLevel}!`,
          type: 'motivation'
        });
      }
    }

    // 4. Quiz reminder if no recent quizzes
    if (analytics.total_quizzes_taken === 0 && courseProgress.length > 0) {
      generatedMessages.push({
        id: 'quiz',
        title: language === "ar" ? '📝 اختبر معلوماتك' : '📝 Test Your Knowledge',
        message: language === "ar" ? "لم تجرِ أي اختبار بعد. اختبر فهمك للمحتوى واحصل على نقاط إضافية!" : "You haven't taken any quizzes yet. Test your understanding of the content and earn extra points!",
        type: 'reminder'
      });
    }

    setMessages(generatedMessages);
    setIsVisible(true);
  };

  const handleClose = () => {
    setIsVisible(false);
    // Save to session storage to avoid showing again in this session
    sessionStorage.setItem('welcomeNotificationShown', 'true');
    onClose?.();
  };

  const handleNext = () => {
    if (currentMessageIndex < messages.length - 1) {
      setCurrentMessageIndex(prev => prev + 1);
    } else {
      handleClose();
    }
  };

  const handlePrevious = () => {
    if (currentMessageIndex > 0) {
      setCurrentMessageIndex(prev => prev - 1);
    }
  };

  const currentMessage = messages[currentMessageIndex];

  // Type styles
  const typeStyles = {
    welcome: 'from-blue-500/20 to-cyan-500/20 border-blue-500/30',
    reminder: 'from-amber-500/20 to-yellow-500/20 border-amber-500/30',
    achievement: 'from-emerald-500/20 to-green-500/20 border-emerald-500/30',
    motivation: 'from-blue-500/20 to-violet-500/20 border-blue-500/30'
  };

  const typeIcons = {
    welcome: <BookOpen className="w-6 h-6 text-blue-400 dark:text-blue-300" />,
    reminder: <Zap className="w-6 h-6 text-amber-400 dark:text-amber-300" />,
    achievement: '🏆',
    motivation: '💪'
  };

  return (
    <AnimatePresence>
      {isVisible && currentMessage && (
        <motion.div
          initial={{ opacity: 0, y: -50, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.9 }}
          transition={{ type: "spring", stiffness: 300, damping: 25 }}
          className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50 w-full max-w-lg px-4"
        >
          <div className={`relative overflow-hidden rounded-2xl border bg-gradient-to-br ${typeStyles[currentMessage.type]} backdrop-blur-lg shadow-2xl`}>
            {/* Animated background */}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent animate-shimmer" />
            
            {/* Content */}
            <div className="relative p-6">
              {/* Header */}
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-black/30">
                    {typeof typeIcons[currentMessage.type] === 'string' ? (
                      <span className="text-2xl">{typeIcons[currentMessage.type]}</span>
                    ) : (
                      typeIcons[currentMessage.type]
                    )}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">{currentMessage.title}</h3>
                    <p className="text-sm text-gray-400 dark:text-muted-foreground">
                      {language === "ar" ? `رسالة ${currentMessageIndex + 1} من ${messages.length}` : `Message ${currentMessageIndex + 1} of ${messages.length}`}
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleClose}
                  className="p-1 rounded-full hover:bg-white/10 dark:hover:bg-white/[0.06] transition-colors"
                >
                  <X className="w-5 h-5 text-gray-400 dark:text-muted-foreground" />
                </button>
              </div>

              {/* Message */}
              <p className="mt-4 text-white leading-relaxed">{currentMessage.message}</p>

              {/* Action Button */}
              {currentMessage.action && (
                <div className="mt-4">
                  <Button
                    onClick={currentMessage.action.onClick}
                    className="w-full bg-gradient-to-r from-amber-500 to-yellow-600 text-black font-semibold hover:shadow-lg dark:hover:shadow-none hover:shadow-amber-500/30 transition-all"
                  >
                    {currentMessage.action.label}
                    <ChevronLeft className="w-4 h-4 mr-2" />
                  </Button>
                </div>
              )}

              {/* Navigation */}
              <div className="flex items-center justify-between mt-4 pt-4 border-t border-white/10">
                <button
                  onClick={handlePrevious}
                  disabled={currentMessageIndex === 0}
                  className={`text-sm transition-colors ${
                    currentMessageIndex === 0 
                      ? 'text-gray-600 dark:text-muted-foreground cursor-not-allowed' 
                      : 'text-gray-400 dark:text-muted-foreground hover:text-white'
                  }`}
                >
                  {language === "ar" ? "السابق" : "Previous"}
                </button>
                
                {/* Progress dots */}
                <div className="flex items-center gap-1.5">
                  {messages.map((_, idx) => (
                    <div
                      key={idx}
                      className={`w-2 h-2 rounded-full transition-all ${
                        idx === currentMessageIndex
                          ? 'bg-amber-500 w-4'
                          : 'bg-gray-600'
                      }`}
                    />
                  ))}
                </div>
                
                <button
                  onClick={handleNext}
                  className="text-sm text-gray-400 dark:text-muted-foreground hover:text-white transition-colors"
                >
                  {language === "ar" ? (currentMessageIndex === messages.length - 1 ? 'اقفل' : 'التالي') : (currentMessageIndex === messages.length - 1 ? 'Close' : 'Next')}
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

// Simplified hook to check if notification should show
export const useShouldShowWelcome = () => {
  const [shouldShow, setShouldShow] = useState(false);

  useEffect(() => {
    // Check if already shown in this session
    const hasShown = sessionStorage.getItem('welcomeNotificationShown');
    if (!hasShown) {
      setShouldShow(true);
    }
  }, []);

  return shouldShow;
};

export default SmartWelcomeNotification;
