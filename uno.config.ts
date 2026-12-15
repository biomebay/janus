import { defineConfig, presetAttributify, presetWind4, transformerDirectives } from 'unocss'

export default defineConfig({
  presets: [
    presetWind4({
      preflights: {
        reset: true,
      },
    }),
    presetAttributify(),
  ],
  transformers: [
    transformerDirectives(),
  ],
  theme: {
    colors: {
      neutral: {
        50: 'oklch(98.5% 0.002 240)',
        100: 'oklch(96.5% 0.002 240)',
        200: 'oklch(91% 0.002 240)',
        300: 'oklch(83% 0.002 240)',
        400: 'oklch(74% 0.002 240)',
        500: 'oklch(64% 0.002 240)',
        600: 'oklch(54% 0.002 240)',
        700: 'oklch(44% 0.002 240)',
        800: 'oklch(34% 0.002 240)',
        900: 'oklch(24% 0.002 240)',
        950: 'oklch(18% 0.002 240)',
      },
      green: {
        50: '#f0fdf4',
        100: '#dbfde6',
        200: '#baf8cf',
        300: '#84f1aa',
        400: '#48e07d',
        500: '#1db954',
        600: '#14a547',
        700: '#13823b',
        800: '#156633',
        900: '#13542c',
        950: '#042f15',
      },
      gold: 'oklch(77.19% 0.178 70.66)',
      background: 'var(--background)',
      foreground: 'var(--foreground)',
      card: {
        DEFAULT: 'var(--card)',
        foreground: 'var(--card-foreground)',
      },
      popover: {
        DEFAULT: 'var(--popover)',
        foreground: 'var(--popover-foreground)',
      },
      primary: {
        DEFAULT: 'var(--primary)',
        foreground: 'var(--primary-foreground)',
      },
      secondary: {
        DEFAULT: 'var(--secondary)',
        foreground: 'var(--secondary-foreground)',
      },
      muted: {
        DEFAULT: 'var(--muted)',
        foreground: 'var(--muted-foreground)',
      },
      accent: {
        DEFAULT: 'var(--accent)',
        foreground: 'var(--accent-foreground)',
      },
      destructive: 'var(--destructive)',
      border: 'var(--border)',
      input: 'var(--input)',
      ring: 'var(--ring)',
      chart: {
        1: 'var(--chart-1)',
        2: 'var(--chart-2)',
        3: 'var(--chart-3)',
        4: 'var(--chart-4)',
        5: 'var(--chart-5)',
      },
      sidebar: {
        DEFAULT: 'var(--sidebar)',
        foreground: 'var(--sidebar-foreground)',
        primary: 'var(--sidebar-primary)',
        'primary-foreground': 'var(--sidebar-primary-foreground)',
        accent: 'var(--sidebar-accent)',
        'accent-foreground': 'var(--sidebar-accent-foreground)',
        border: 'var(--sidebar-border)',
        ring: 'var(--sidebar-ring)',
      },
    },
    borderRadius: {
      sm: 'calc(var(--radius) * 0.6)',
      md: 'calc(var(--radius) * 0.8)',
      lg: 'var(--radius)',
      xl: 'calc(var(--radius) * 1.4)',
      '2xl': 'calc(var(--radius) * 1.8)',
      '3xl': 'calc(var(--radius) * 2.2)',
      '4xl': 'calc(var(--radius) * 2.6)',
    },
  },
})