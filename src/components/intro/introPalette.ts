// ── Intro palette: every color lives here so retuning is one file ────────
// Rule: no color may have R,G,B all above 0.8 simultaneously (no white).
// Shader caps are the vec3 strings below — fragment shaders min() against them.

export const INK = {
  bg: '#07070C',
  // calm teal — nodes, edges, signals, ambient particles
  teal: '#2BB5A0',
  tealBright: '#5CCFB4',
  // warm amber — hubs, output layer, word labels, final name
  amber: '#E3A23B',
  amberSoft: '#F0C071',
} as const;

// GLSL vec3 caps — paste into fragment shaders via template strings.
export const GLSL_CAP_TEAL = 'vec3(0.45, 0.85, 0.72)';
export const GLSL_CAP_AMBER = 'vec3(0.95, 0.66, 0.26)';
export const GLSL_CAP_WARM = 'vec3(0.92, 0.74, 0.45)';

// DOM-side Tailwind-friendly hexes (opacity applied via /xx modifiers)
export const DOM = {
  textDim: 'text-teal-200/70',
  textAmber: 'text-amber-200/75',
  accent: 'text-teal-300',
} as const;
