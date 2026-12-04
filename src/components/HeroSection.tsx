import { motion } from "@/lib/motion";
import { useLanguage } from "../contexts/LanguageContext";

export function HeroSection() {
  const { language, t, dir } = useLanguage();
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-950 rounded-3xl">
      {/* Fluid/Liquid Blob Background */}
      <div className="absolute inset-0 z-[-10] pointer-events-none overflow-hidden">
        <motion.div
          animate={{
            x: [0, 80, -40, 60, 0],
            y: [0, -60, 40, -30, 0],
            scale: [1, 1.2, 0.9, 1.1, 1],
          }}
          transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -top-1/4 -left-1/4 w-[600px] h-[600px] bg-cyan-500/20 rounded-full blur-3xl"
        />
        <motion.div
          animate={{
            x: [0, -60, 70, -50, 0],
            y: [0, 50, -70, 30, 0],
            scale: [1, 0.85, 1.15, 0.95, 1],
          }}
          transition={{ duration: 25, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -bottom-1/4 -right-1/4 w-[700px] h-[700px] bg-blue-600/20 rounded-full blur-3xl"
        />
        <motion.div
          animate={{
            x: [0, 50, -60, 30, 0],
            y: [0, -40, 50, -60, 0],
            scale: [1, 1.1, 0.8, 1.05, 1],
          }}
          transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-indigo-900/25 rounded-full blur-3xl"
        />
      </div>

      {/* Pencil Sketch Background Text */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <span className="absolute top-[12%] left-[8%] opacity-20 text-white text-4xl -rotate-12 font-[cursive] select-none">
          Learn English
        </span>
        <span className="absolute top-[25%] right-[10%] opacity-20 text-white text-5xl rotate-6 font-[cursive] select-none">
          Master Grammar
        </span>
        <span className="absolute bottom-[30%] left-[15%] opacity-20 text-white text-3xl -rotate-6 font-[cursive] select-none">
          Success
        </span>
        <span className="absolute bottom-[15%] right-[20%] opacity-20 text-white text-4xl rotate-12 font-[cursive] select-none">
          Communication
        </span>
        <span className="absolute top-[50%] left-[50%] -translate-x-1/2 -translate-y-1/2 opacity-20 text-white text-6xl -rotate-3 font-[cursive] select-none">
          Fluency
        </span>
      </div>

      {/* Floating Icons - Book & Eiffel Tower */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {/* Book Icon - Top Left */}
        <motion.div
          animate={{
            y: [0, -12, 0],
            rotate: [0, 3, -3, 0],
          }}
          transition={{
            duration: 6,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="absolute top-12 left-12"
        >
          <svg className="w-14 h-14 text-white opacity-10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          </svg>
        </motion.div>

        {/* Eiffel Tower - Top Right */}
        <motion.div
          animate={{
            y: [0, -8, 0],
            rotate: [0, -2, 2, 0],
          }}
          transition={{
            duration: 8,
            repeat: Infinity,
            ease: "easeInOut",
            delay: 1,
          }}
          className="absolute top-16 right-20"
        >
          <svg className="w-12 h-16 text-white opacity-10" viewBox="0 0 24 32" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M12 2L8 12H16L12 2Z" />
            <path d="M8 12L6 22H18L16 12" />
            <path d="M6 22L2 30H22L18 22" />
            <line x1="8" y1="17" x2="16" y2="17" />
            <line x1="6" y1="26" x2="18" y2="26" />
          </svg>
        </motion.div>

        {/* Book Icon - Bottom Right */}
        <motion.div
          animate={{
            y: [0, -10, 0],
            rotate: [0, -3, 3, 0],
          }}
          transition={{
            duration: 7,
            repeat: Infinity,
            ease: "easeInOut",
            delay: 2,
          }}
          className="absolute bottom-16 right-12"
        >
          <svg className="w-10 h-10 text-white opacity-10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
            <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
          </svg>
        </motion.div>

        {/* Eiffel Tower - Bottom Left */}
        <motion.div
          animate={{
            y: [0, -6, 0],
            rotate: [0, 2, -2, 0],
          }}
          transition={{
            duration: 9,
            repeat: Infinity,
            ease: "easeInOut",
            delay: 3,
          }}
          className="absolute bottom-20 left-20"
        >
          <svg className="w-8 h-12 text-white opacity-[0.07]" viewBox="0 0 24 32" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M12 2L8 12H16L12 2Z" />
            <path d="M8 12L6 22H18L16 12" />
            <path d="M6 22L2 30H22L18 22" />
            <line x1="8" y1="17" x2="16" y2="17" />
            <line x1="6" y1="26" x2="18" y2="26" />
          </svg>
        </motion.div>

        {/* Subtle Circles */}
        <motion.div
          animate={{ scale: [1, 1.1, 1], opacity: [0.1, 0.15, 0.1] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-1/4 right-1/4 w-32 h-32 border border-white/10 rounded-full"
        />
        <motion.div
          animate={{ scale: [1, 1.05, 1], opacity: [0.08, 0.12, 0.08] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 1 }}
          className="absolute bottom-1/3 left-1/4 w-20 h-20 border border-white/10 rounded-full"
        />
      </div>

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 p-8 sm:p-12 lg:p-16 items-center min-h-[550px]">
        {/* Left Side - Portrait Tablet/Screen Frame with Float Animation */}
        <motion.div
          initial={{ opacity: 0, x: -50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{
            opacity: { duration: 0.8, ease: "easeOut" },
            x: { duration: 0.8, ease: "easeOut" },
          }}
          className="flex justify-center lg:justify-end"
        >
          <motion.div
            animate={{ y: [0, -8, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          >
          <div className="relative">
            {/* Glow Effect Behind Tablet - Cyan/Blue */}
            <motion.div
              animate={{ opacity: [0.2, 0.3, 0.2], scale: [1, 1.05, 1] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              className="absolute inset-0 bg-cyan-400 blur-[100px] rounded-3xl scale-110"
            />
            <motion.div
              animate={{ opacity: [0.15, 0.2, 0.15] }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
              className="absolute inset-0 bg-blue-500 blur-[80px] rounded-3xl scale-105 translate-x-4 translate-y-4"
            />
            
            {/* Tablet Frame - Portrait, Glassmorphism */}
            <div className="relative w-[280px] sm:w-[320px] lg:w-[340px] aspect-[3/4] bg-white/10 dark:bg-white/[0.06] backdrop-blur-md border border-white/20 rounded-3xl p-3 shadow-2xl dark:shadow-none">
              {/* Screen */}
              <div className="w-full h-full rounded-2xl overflow-hidden relative">
                <img
                  src="/teacher.jpg"
                  alt={language === "ar" ? "صورة المعلم" : "Teacher Image"}
                  className="absolute inset-0 w-full h-full object-cover rounded-xl"
                />
                
                {/* mr.mido Badge - High Contrast */}
                <div className="absolute top-4 left-4 bg-cyan-500 text-slate-900 dark:text-foreground px-3 py-1 text-xs rounded-full font-bold shadow-lg dark:shadow-none">
                  {language === "ar" ? "أ. ميدو" : "mr.mido"}
                </div>
              </div>
              
              {/* Home Button */}
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-12 h-1 bg-white/20 dark:bg-white/[0.06] rounded-full" />
            </div>
            
            {/* Speech Bubble - Glassmorphism */}
            <motion.div
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.5 }}
              className="absolute -top-6 -right-6 bg-white/10 dark:bg-white/[0.06] backdrop-blur-md rounded-2xl px-4 py-3 shadow-lg dark:shadow-none border border-white/20"
            >
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 bg-cyan-400 rounded-full" />
                <div className="w-2.5 h-2.5 bg-blue-400 rounded-full" />
                <div className="w-2.5 h-2.5 bg-indigo-400 rounded-full" />
              </div>
              <div className="absolute -bottom-2 left-6 w-4 h-4 bg-white/10 dark:bg-white/[0.06] backdrop-blur-md transform rotate-45 border-r border-b border-white/20" />
            </motion.div>
          </div>
          </motion.div>
        </motion.div>

        {/* Right Side - Text Content */}
        <motion.div
          initial={{ opacity: 0, x: 50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
          className="text-center lg:text-right"
          dir={dir}
        >
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-white leading-tight mb-4 tracking-tight drop-shadow-lg">
            {language === "ar" ? "مع ابن عبدالنبي" : "With Mr. Abdelnaby"}
          </h1>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-cyan-300 dark:text-cyan-300 leading-tight tracking-tight drop-shadow-md">
            {language === "ar" ? "ماتخافش من الأجنبي" : "Don't be afraid of English"}
          </h2>
          
          {/* Decorative Line */}
          <div className="mt-8 flex items-center justify-center lg:justify-start gap-2" dir="ltr">
            <div className="w-16 h-1 bg-cyan-400" />
            <div className="w-8 h-1 bg-blue-400" />
            <div className="w-4 h-1 bg-indigo-400" />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
