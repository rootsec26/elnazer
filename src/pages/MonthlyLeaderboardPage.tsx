import React from 'react';
import { motion } from 'framer-motion';
import { MonthlyLeaderboard } from '../components/MonthlyLeaderboard';
import { Sparkles } from 'lucide-react';
import { Leaderboard3DTrophy } from '../components/ui/3d/Leaderboard3DTrophy';
import { useLanguage } from '../contexts/LanguageContext';

export function MonthlyLeaderboardPage() {
  const { language, t, dir } = useLanguage();
  return (
    <div className="min-h-screen bg-card pb-12 relative overflow-hidden">
      {/* Background with subtle gradient and texture */}
      <div className="absolute inset-0">
        <div className="absolute inset-0 bg-gradient-to-br from-[#FFF8F0] via-[#FFFBEE] to-[#FFF3D6] dark:from-[#171310] dark:via-[#1d1815] dark:to-[#241d17]" />
        <div className="absolute inset-0 opacity-30">
          <div className="absolute top-0 left-0 w-full h-full bg-grid-[#F59E0B]/10 bg-[size:40px_40px]" />
        </div>
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-[#F59E0B]/10 via-[#FCD34D]/5 to-transparent rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-gradient-to-br from-[#FCD34D]/10 via-[#F59E0B]/5 to-transparent rounded-full blur-3xl" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 relative z-10">
        {/* Hero Banner */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-2xl bg-card/80 backdrop-blur-md border border-[#F59E0B]/20 p-6 sm:p-8 mb-8 shadow-[0_4px_30px_rgba(245,158,11,0.08)]"
        >
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <motion.div
              className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-br from-[#F59E0B]/15 via-[#FCD34D]/10 to-transparent rounded-full blur-3xl"
              animate={{ scale: [1, 1.1, 1], opacity: [0.3, 0.6, 0.3] }}
              transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.div
              className="absolute bottom-0 left-0 w-80 h-80 bg-gradient-to-br from-[#FCD34D]/15 via-[#F59E0B]/10 to-transparent rounded-full blur-3xl"
              animate={{ scale: [1.1, 1, 1.1], opacity: [0.3, 0.6, 0.3] }}
              transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
            />
          </div>

          <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="text-center md:text-left">
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="flex items-center gap-2 mb-4 justify-center md:justify-start"
              >
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF3C7]/80 dark:bg-amber-500/15 border border-[#F59E0B]/30 dark:border-amber-500/30 text-[#92400E] dark:text-amber-300 text-xs font-medium backdrop-blur-sm">
                  <Sparkles className="w-3 h-3" />
                  {language === "ar" ? "مركز المنافسة" : "Competition Center"}
                </span>
              </motion.div>
              <motion.h1
                className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[#1F2937] dark:text-foreground mb-4"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
              >
                {language === "ar" ? (
                <>لوحة الصدارة <span className="text-[#F59E0B]">الشهرية</span></>
              ) : (
                <>Monthly{' '}<span className="text-[#F59E0B]">Leaderboard</span></>
              )}
              </motion.h1>
              <motion.p
                className="text-base text-[#4B5563] dark:text-muted-foreground max-w-xl"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
              >
                {language === "ar" ? "أفضل 10 طلاب مرتبة حسب متوسط أدائهم في الاختبارات ده الشهر. اختار مرحلتك وشاهد موقعك بين زملائك." : "The top 10 students ranked by average quiz performance this month. Select your stage and see where you stand among your peers."}
              </motion.p>
            </div>

            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.5 }}
              className="w-64 h-64"
            >
              <Leaderboard3DTrophy />
            </motion.div>
          </div>
        </motion.div>

        {/* Leaderboard Component */}
        <MonthlyLeaderboard />
      </div>
    </div>
  );
}

export default MonthlyLeaderboardPage;
