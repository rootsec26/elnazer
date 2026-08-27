import { useEffect, useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLanguage } from "../contexts/LanguageContext";

interface DynamicWatermarkProps {
  studentName: string;
  studentPhone: string;
  userId?: string;
  videoId?: string;
  courseId?: string;
}

interface WatermarkPosition {
  x: number;
  y: number;
  rotation: number;
  scale: number;
}

export function DynamicWatermark({
  studentName,
  studentPhone,
  userId,
  videoId,
  courseId,
}: DynamicWatermarkProps) {
  const { language, t, dir } = useLanguage();
  const [position, setPosition] = useState<WatermarkPosition>({
    x: 50,
    y: 50,
    rotation: -15,
    scale: 1,
  });
  const [isVisible, setIsVisible] = useState(true);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const animationRef = useRef<number | null>(null);

  // Generate watermark text
  const watermarkText = `${studentName} | ${studentPhone}`;
  const watermarkId = `${studentName}-${studentPhone}`.replace(/[^a-zA-Z0-9]/g, "");

  // Generate random position within container bounds
  const generateRandomPosition = useCallback((): WatermarkPosition => {
    if (!containerRef.current) {
      return { x: 50, y: 50, rotation: -15, scale: 1 };
    }

    const container = containerRef.current.parentElement || containerRef.current;
    const rect = container.getBoundingClientRect();
    const padding = 100; // Keep away from edges

    // Generate random position
    const x = padding + Math.random() * (rect.width - padding * 2);
    const y = padding + Math.random() * (rect.height - padding * 2);
    const rotation = -25 + Math.random() * 50; // Random rotation between -25 and 25 degrees
    const scale = 0.8 + Math.random() * 0.4; // Random scale between 0.8 and 1.2

    return { x, y, rotation, scale };
  }, []);

  // Move watermark to new position
  const moveWatermark = useCallback(() => {
    const newPosition = generateRandomPosition();
    setPosition(newPosition);
  }, [generateRandomPosition]);

  // Record watermark session in database
  useEffect(() => {
    if (userId && videoId) {
      // Record session start
      const startSession = async () => {
        try {
          const { supabase } = await import("../lib/supabase");
          const { data } = await supabase.rpc("record_watermark_session", {
            p_user_id: userId,
            p_video_id: videoId,
            p_course_id: courseId,
            p_watermark_text: watermarkText,
          });
          if (data) {
            setSessionId(data);
          }
        } catch (error) {
          console.error("Failed to record watermark session:", error);
        }
      };
      startSession();

      // End session on unmount
      return () => {
        if (sessionId) {
          const endSession = async () => {
            try {
              const { supabase } = await import("../lib/supabase");
              await supabase.rpc("end_watermark_session", {
                p_session_id: sessionId,
              });
            } catch (error) {
              console.error("Failed to end watermark session:", error);
            }
          };
          endSession();
        }
      };
    }
  }, [userId, videoId, courseId, watermarkText, sessionId]);

  // Set up movement interval
  useEffect(() => {
    // Initial position
    moveWatermark();

    // Move every 6-10 seconds (random interval to make it harder to predict)
    const scheduleNextMove = () => {
      const nextInterval = 6000 + Math.random() * 4000; // 6-10 seconds
      intervalRef.current = setTimeout(() => {
        moveWatermark();
        scheduleNextMove();
      }, nextInterval);
    };

    scheduleNextMove();

    // Blink effect (subtle visibility change)
    const blinkInterval = setInterval(() => {
      setIsVisible(false);
      setTimeout(() => setIsVisible(true), 200);
    }, 30000); // Every 30 seconds

    return () => {
      if (intervalRef.current) {
        clearTimeout(intervalRef.current);
      }
      clearInterval(blinkInterval);
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [moveWatermark]);

  // Handle window resize
  useEffect(() => {
    const handleResize = () => {
      moveWatermark();
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [moveWatermark]);

  // Multiple watermark instances for better protection
  const watermarkInstances = [
    { id: 1, delay: 0 },
    { id: 2, delay: 2 },
    { id: 3, delay: 4 },
  ];

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 pointer-events-none overflow-hidden z-50"
      style={{ isolation: "isolate" }}
    >
      <AnimatePresence>
        {isVisible && (
          <>
            {/* Main animated watermark */}
            <motion.div
              key="main-watermark"
              className="absolute"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{
                opacity: 1,
                x: position.x,
                y: position.y,
                rotate: position.rotation,
                scale: position.scale,
              }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{
                x: { duration: 2, ease: "easeInOut" },
                y: { duration: 2, ease: "easeInOut" },
                rotate: { duration: 2, ease: "easeInOut" },
                scale: { duration: 2, ease: "easeInOut" },
                opacity: { duration: 0.5 },
              }}
              style={{
                willChange: "transform",
              }}
            >
              <div
                className="relative select-none"
                style={{
                  background: `linear-gradient(135deg, 
                    rgba(255, 255, 255, 0.1) 0%, 
                    rgba(255, 255, 255, 0.05) 50%,
                    rgba(255, 255, 255, 0.1) 100%)`,
                  backdropFilter: "blur(3px)",
                  border: "1px solid rgba(255, 255, 255, 0.15)",
                  borderRadius: "12px",
                  padding: "12px 20px",
                  boxShadow: "0 4px 30px rgba(0, 0, 0, 0.1)",
                }}
              >
                {/* Main text */}
                <div
                  className="text-sm font-bold whitespace-nowrap"
                  style={{
                    color: "rgba(255, 255, 255, 0.4)",
                    textShadow: "2px 2px 4px rgba(0, 0, 0, 0.3)",
                    fontFamily: "system-ui, -apple-system, sans-serif",
                    letterSpacing: "1px",
                  }}
                >
                  {watermarkText}
                </div>

                {/* Subtle ID text */}
                <div
                  className="text-[8px] text-center mt-1"
                  style={{
                    color: "rgba(255, 255, 255, 0.25)",
                    fontFamily: "monospace",
                  }}
                >
                  {language === "ar" ? "معرف: " : "ID: "}{watermarkId.slice(0, 12)}
                </div>
              </div>
            </motion.div>

            {/* Secondary watermarks at corners (static but subtle) */}
            <motion.div
              key="corner-watermark-1"
              className="absolute top-4 left-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.15 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1, delay: 1 }}
            >
              <div
                className="text-xs font-semibold select-none"
                style={{
                  color: "rgba(255, 255, 255, 0.3)",
                  transform: "rotate(-45deg)",
                  textShadow: "1px 1px 2px rgba(0, 0, 0, 0.5)",
                }}
              >
                {studentName}
              </div>
            </motion.div>

            <motion.div
              key="corner-watermark-2"
              className="absolute bottom-4 right-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.15 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1, delay: 2 }}
            >
              <div
                className="text-xs font-semibold select-none"
                style={{
                  color: "rgba(255, 255, 255, 0.3)",
                  transform: "rotate(45deg)",
                  textShadow: "1px 1px 2px rgba(0, 0, 0, 0.5)",
                }}
              >
                {studentPhone}
              </div>
            </motion.div>

            {/* Tiled pattern overlay (very subtle) */}
            <motion.div
              key="pattern-overlay"
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.03 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2, delay: 3 }}
              style={{
                backgroundImage: `repeating-linear-gradient(
                  45deg,
                  transparent,
                  transparent 35px,
                  rgba(255, 255, 255, 0.02) 35px,
                  rgba(255, 255, 255, 0.02) 70px
                )`,
                backgroundSize: "100px 100px",
              }}
            />
          </>
        )}
      </AnimatePresence>

      {/* CSS to prevent screen capture tools from easily removing watermark */}
      <style>{`
        @media print {
          .dynamic-watermark {
            display: block !important;
            opacity: 1 !important;
          }
        }
      `}</style>
    </div>
  );
}

// Simplified static watermark for thumbnails/previews
export function StaticWatermark({
  studentName,
  studentPhone,
}: {
  studentName: string;
  studentPhone: string;
}) {
  return (
    <div
      className="absolute inset-0 pointer-events-none select-none z-10 overflow-hidden"
      style={{ opacity: 0.2 }}
    >
      <div
        className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 rotate-[-30deg]"
        style={{
          fontSize: "24px",
          fontWeight: "bold",
          color: "rgba(255, 255, 255, 0.6)",
          textShadow: "2px 2px 4px rgba(0, 0, 0, 0.5)",
          whiteSpace: "nowrap",
          letterSpacing: "2px",
        }}
      >
        {studentName} | {studentPhone}
      </div>
    </div>
  );
}

export default DynamicWatermark;
