import { motion, useReducedMotion } from "framer-motion";

const PHRASE = "مع ابن عبدالنبي ماتخفش من الأجنبي";
const WORDS = PHRASE.split(" ");
const STAGGER = 0.12;
const UNDERLINE_DELAY = WORDS.length * STAGGER + 0.35;

const FLOATING_WORDS = [
  { text: "Hello", top: "8%", left: "6%", size: "text-2xl md:text-4xl", opacity: 0.12, duration: 7.5, delay: 0 },
  { text: "Grammar", top: "14%", right: "10%", size: "text-xl md:text-3xl", opacity: 0.1, duration: 8.5, delay: 1.2 },
  { text: "Success", top: "55%", left: "4%", size: "text-2xl md:text-3xl", opacity: 0.08, duration: 9, delay: 0.6 },
  { text: "Speak", top: "60%", right: "5%", size: "text-xl md:text-2xl", opacity: 0.12, duration: 6.5, delay: 2 },
  { text: "Learn", top: "38%", left: "14%", size: "text-lg md:text-2xl", opacity: 0.09, duration: 8, delay: 1.6 },
  { text: "Confidence", top: "30%", right: "16%", size: "text-lg md:text-2xl", opacity: 0.1, duration: 7, delay: 0.9 },
  { text: "Speak", top: "78%", left: "22%", size: "text-base md:text-xl", opacity: 0.08, duration: 10, delay: 2.4 },
  { text: "Hello", top: "80%", right: "24%", size: "text-base md:text-xl", opacity: 0.09, duration: 8.8, delay: 0.3 },
];

export function CatchphraseSection() {
  const reduceMotion = useReducedMotion();

  return (
    <section className="relative overflow-hidden rounded-[32px] border border-blue-100/70 bg-gradient-to-br from-[#071A38] via-[#0B2A5B] to-[#1447B8] shadow-[0_20px_60px_rgba(7,26,56,0.35)] py-20 md:py-24">
      {/* ambient glow blobs */}
      <div className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-blue-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-sky-400/15 blur-3xl" />

      {/* floating English words */}
      {!reduceMotion &&
        FLOATING_WORDS.map((w, i) => (
          <motion.span
            key={`${w.text}-${i}`}
            aria-hidden
            className={`pointer-events-none absolute select-none font-latin font-bold tracking-widest text-white ${w.size}`}
            style={{
              top: w.top,
              left: "left" in w ? w.left : undefined,
              right: "right" in w ? w.right : undefined,
              opacity: w.opacity,
            }}
            animate={{ y: [0, -18, 0], rotate: [0, 3, 0] }}
            transition={{ duration: w.duration, delay: w.delay, repeat: Infinity, ease: "easeInOut" }}
          >
            {w.text}
          </motion.span>
        ))}

      <div className="relative mx-auto max-w-4xl px-6 text-center">
        <motion.p
          dir="rtl"
          className="font-heading text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black leading-[1.35] text-white"
          initial={reduceMotion ? false : { opacity: 0 }}
          whileInView={reduceMotion ? undefined : { opacity: 1 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.4 }}
        >
          {WORDS.map((word, i) => {
            const isShh = word === "ماتخفش";
            const isForeign = word === "الأجنبي";
            return (
              <motion.span
                key={`${word}-${i}`}
                className="relative inline-block mx-[0.22em]"
                initial={reduceMotion ? false : { opacity: 0, y: 32, filter: "blur(8px)" }}
                whileInView={reduceMotion ? undefined : { opacity: 1, y: 0, filter: "blur(0px)" }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ delay: i * STAGGER, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              >
                {isShh ? (
                  reduceMotion ? (
                    <span className="text-sky-300" style={{ textShadow: "0 0 18px rgba(125,211,252,0.65), 0 0 42px rgba(56,189,248,0.35)" }}>
                      {word}
                    </span>
                  ) : (
                    <motion.span
                      className="text-sky-300"
                      animate={{
                        textShadow: [
                          "0 0 10px rgba(125,211,252,0.45), 0 0 24px rgba(56,189,248,0.25)",
                          "0 0 22px rgba(125,211,252,0.85), 0 0 48px rgba(56,189,248,0.45)",
                          "0 0 10px rgba(125,211,252,0.45), 0 0 24px rgba(56,189,248,0.25)",
                        ],
                      }}
                      transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                    >
                      {word}
                    </motion.span>
                  )
                ) : (
                  <span>{word}</span>
                )}

                {/* animated underline under الأجنبي */}
                {isForeign &&
                  (reduceMotion ? (
                    <span className="absolute inset-x-0 -bottom-1 h-[6px] rounded-full bg-gradient-to-l from-amber-300 via-yellow-300 to-amber-400" />
                  ) : (
                    <motion.span
                      className="absolute inset-x-0 -bottom-1 h-[6px] rounded-full bg-gradient-to-l from-amber-300 via-yellow-300 to-amber-400 origin-right"
                      initial={{ scaleX: 0 }}
                      whileInView={{ scaleX: 1 }}
                      viewport={{ once: true, margin: "-80px" }}
                      transition={{ delay: UNDERLINE_DELAY, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                    />
                  ))}
              </motion.span>
            );
          })}
        </motion.p>

        <motion.p
          dir="ltr"
          className="mt-8 font-latin text-sm md:text-base font-semibold tracking-[0.35em] text-sky-200/70 uppercase"
          initial={reduceMotion ? false : { opacity: 0, y: 16 }}
          whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ delay: reduceMotion ? 0 : UNDERLINE_DELAY + 0.35, duration: 0.5 }}
        >
          Mr Mido
        </motion.p>
      </div>
    </section>
  );
}
