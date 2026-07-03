import { useEffect, useState, useRef } from "react";

interface VideoWatermarkProps {
  studentName: string;
  studentPhone: string;
}

export function VideoWatermark({ studentName, studentPhone }: VideoWatermarkProps) {
  const [position, setPosition] = useState({ x: 10, y: 10 });
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const moveWatermark = () => {
      const containerWidth = window.innerWidth * 0.7; // Video container width estimate
      const containerHeight = window.innerHeight * 0.6; // Video container height estimate

      // Generate random position within video container
      const newX = Math.random() * (containerWidth - 300); // 300 is watermark width
      const newY = Math.random() * (containerHeight - 50); // 50 is watermark height

      setPosition({ x: newX, y: newY });
    };

    // Move every 5 seconds
    intervalRef.current = setInterval(moveWatermark, 5000);

    // Initial position
    moveWatermark();

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  return (
    <div
      className="absolute pointer-events-none select-none z-50"
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        transition: "all 1s ease-in-out",
      }}
    >
      <div
        className="px-4 py-2 rounded text-sm font-semibold"
        style={{
          backgroundColor: "rgba(255, 255, 255, 0.15)",
          backdropFilter: "blur(2px)",
          color: "rgba(255, 255, 255, 0.7)",
          textShadow: "1px 1px 2px rgba(0,0,0,0.5)",
          transform: "rotate(-15deg)",
          border: "1px solid rgba(255, 255, 255, 0.2)",
        }}
      >
        {studentName} - {studentPhone}
      </div>
    </div>
  );
}
