/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        // Unified platform tokens
        canvas: 'hsl(var(--canvas))',
        'canvas-glass': 'hsl(var(--canvas-glass))',
        'surface-2': 'hsl(var(--surface-2))',
        'ink-navy': 'hsl(var(--ink-navy))',
        subtle: 'hsl(var(--text-secondary))',
        'primary-hover': 'hsl(var(--primary-hover))',
        'primary-soft': 'hsl(var(--primary-soft))',
        'accent-gold': 'hsl(var(--accent-gold))',
        'accent-gold-soft': 'hsl(var(--accent-gold-soft))',
        success: 'hsl(var(--success))',
        warning: 'hsl(var(--warning))',
        danger: 'hsl(var(--danger))',
        info: 'hsl(var(--info))',
        // UI Specification Colors
        'brand-black': '#050505',
        'brand-navy': '#111111',
        'brand-blue': '#3B82F6',
        'brand-blue-bright': '#60A5FA',
        'brand-gold': '#F59E0B',
        'brand-gold-bright': '#FBBF24',
        'brand-gray': '#9CA3AF',
        'brand-gray-dark': '#6B7280',
        'brand-white': '#FFFFFF',
        'brand-charcoal': '#1a1a1a',
        'brand-dark': '#020202',
        'gold': '#E2B755',
        'gold-light': '#F5C453',
        'gold-dark': '#C49A3C',
        'onyx': '#0B0F17',
        'obsidian': '#070A0F',
        'glass': 'rgba(255, 255, 255, 0.03)',
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      fontFamily: {
        sans: ['var(--font-body)'],
        body: ['var(--font-body)'],
        heading: ['var(--font-heading)'],
        latin: ['var(--font-latin)'],
        cairo: ['Cairo', 'IBM Plex Sans Arabic', 'Segoe UI', 'Tahoma', 'sans-serif'],
        serif: ['"Plus Jakarta Sans"', '"Amiri"', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [
    function ({ addVariant }) {
      // "light:" variant — applies only when .dark is NOT on <html>.
      // Used for components that are dark-by-default and need explicit
      // light-mode styling without touching dark mode.
      addVariant('light', ':root:not(.dark) &');
    },
  ],
}
