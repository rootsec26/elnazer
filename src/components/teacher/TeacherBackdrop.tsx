import React from 'react';

/**
 * Subtle decorative layer for the teacher page: soft gradient blobs and a
 * faint dot pattern only — quiet, low-opacity, never overlapping content.
 * Purely visual — aria-hidden, pointer-events-none.
 */
const TeacherBackdrop: React.FC = () => {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Soft gradient blobs */}
      <div className="absolute -top-24 -end-24 h-96 w-96 rounded-full bg-amber-300/20 blur-3xl dark:bg-amber-500/10" />
      <div className="absolute top-1/3 -start-32 h-80 w-80 rounded-full bg-orange-300/15 blur-3xl dark:bg-orange-600/10" />
      <div className="absolute bottom-0 end-1/4 h-72 w-72 rounded-full bg-yellow-200/25 blur-3xl dark:bg-yellow-700/10" />

      {/* Faint dot pattern */}
      <div
        className="absolute inset-0 opacity-[0.35] dark:opacity-20"
        style={{
          backgroundImage: 'radial-gradient(rgba(180,120,40,0.14) 1px, transparent 1px)',
          backgroundSize: '26px 26px',
        }}
      />
    </div>
  );
};

export default TeacherBackdrop;
