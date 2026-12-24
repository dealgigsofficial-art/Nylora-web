import type React from 'react';

export type TextStyleCategory =
  | 'All'
  | 'Editorial'
  | 'Sans'
  | 'Serif'
  | 'Script'
  | 'Display'
  | 'Outline'
  | 'Neon'
  | 'Mono'
  | 'Condensed'
  | 'Decorative';

export interface LuxuryTextStylePreset {
  id: string;
  name: string;
  category: Exclude<TextStyleCategory, 'All'>;
  fontFamily: string;
  fontWeight: number | string;
  fontStyle?: 'normal' | 'italic';
  letterSpacing?: string;
  textTransform?: 'none' | 'uppercase' | 'lowercase';
  textShadow?: string;
  webkitTextStroke?: string;
  defaultColor?: string;
  pillBg?: string;
  pillBorder?: string;
}

export const TEXT_STYLE_CATEGORIES: TextStyleCategory[] = [
  'All',
  'Editorial',
  'Sans',
  'Serif',
  'Script',
  'Display',
  'Outline',
  'Neon',
  'Mono',
  'Condensed',
  'Decorative',
];

const SANS_STACK = "'Manrope', -apple-system, BlinkMacSystemFont, sans-serif";
const JAKARTA_STACK = "'Plus Jakarta Sans', -apple-system, sans-serif";
const PLAYFAIR_STACK = "'Playfair Display', Georgia, serif";
const CORMORANT_STACK = "'Cormorant Garamond', Georgia, serif";
const BEBAS_STACK = "'Bebas Neue', Impact, sans-serif";
const OSWALD_STACK = "'Oswald', sans-serif";
const SCRIPT_STACK = "'Dancing Script', cursive";
const SYNE_STACK = "'Syne', sans-serif";
const MONO_STACK = "'JetBrains Mono', monospace";
const SPACE_MONO_STACK = "'Space Mono', monospace";

/**
 * 56 distinct, live-styled text presets (> 50 required) shared across
 * Status Styled Text, Reel Text Overlays, and Typography tools.
 */
export const TEXT_STYLES_56: LuxuryTextStylePreset[] = [
  // 1-6: Classic / Default Compatibility Keys + Editorial
  { id: 'modern', name: 'Modern Clean', category: 'Sans', fontFamily: JAKARTA_STACK, fontWeight: 700, letterSpacing: '-0.02em' },
  { id: 'classic', name: 'Classic Vogue', category: 'Serif', fontFamily: PLAYFAIR_STACK, fontWeight: 600 },
  { id: 'signature', name: 'Velvet Signature', category: 'Script', fontFamily: SCRIPT_STACK, fontWeight: 700 },
  { id: 'editorial', name: 'Atelier Caps', category: 'Editorial', fontFamily: SYNE_STACK, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.12em' },
  { id: 'mono', name: 'Obsidian Mono', category: 'Mono', fontFamily: MONO_STACK, fontWeight: 600, letterSpacing: '-0.01em' },
  { id: 'salon-italic', name: 'Salon Italic', category: 'Editorial', fontFamily: CORMORANT_STACK, fontWeight: 600, fontStyle: 'italic', letterSpacing: '0.03em' },

  // 7-12: Sans Variants
  { id: 'neo-grotesque', name: 'Neo Grotesque', category: 'Sans', fontFamily: SANS_STACK, fontWeight: 800, letterSpacing: '-0.03em' },
  { id: 'ultra-air', name: 'Ultra Air', category: 'Sans', fontFamily: SANS_STACK, fontWeight: 400, letterSpacing: '0.09em' },
  { id: 'swiss-wide', name: 'Swiss Wide', category: 'Sans', fontFamily: JAKARTA_STACK, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.2em' },
  { id: 'studio-headline', name: 'Studio Tight', category: 'Sans', fontFamily: JAKARTA_STACK, fontWeight: 800, letterSpacing: '-0.04em' },
  { id: 'soft-whisper', name: 'Soft Whisper', category: 'Sans', fontFamily: SANS_STACK, fontWeight: 500, letterSpacing: '0.04em' },
  { id: 'bold-capsule', name: 'Bold Capsule', category: 'Sans', fontFamily: JAKARTA_STACK, fontWeight: 700, pillBg: 'rgba(16,16,24,0.8)', pillBorder: '1px solid rgba(255,255,255,0.2)' },

  // 13-18: Serif Variants
  { id: 'playfair-bold', name: 'Playfair Couture', category: 'Serif', fontFamily: PLAYFAIR_STACK, fontWeight: 700, letterSpacing: '-0.01em' },
  { id: 'playfair-romance', name: 'Parisian Italic', category: 'Serif', fontFamily: PLAYFAIR_STACK, fontWeight: 600, fontStyle: 'italic' },
  { id: 'cormorant-fine', name: 'Cormorant Fine', category: 'Serif', fontFamily: CORMORANT_STACK, fontWeight: 600, letterSpacing: '0.04em' },
  { id: 'serif-archive', name: 'Archive Caps', category: 'Serif', fontFamily: PLAYFAIR_STACK, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.14em' },
  { id: 'poet-verse', name: 'Poet Verse', category: 'Serif', fontFamily: CORMORANT_STACK, fontWeight: 500, fontStyle: 'italic', letterSpacing: '0.05em' },
  { id: 'heirloom-gold', name: 'Heirloom Serif', category: 'Serif', fontFamily: PLAYFAIR_STACK, fontWeight: 700, defaultColor: '#F5D08A', textShadow: '0 2px 14px rgba(245,208,138,0.35)' },

  // 19-24: Script & Calligraphy
  { id: 'dancing-gold', name: 'Gold Calligraphy', category: 'Script', fontFamily: SCRIPT_STACK, fontWeight: 700, defaultColor: '#F5D08A' },
  { id: 'ink-ribbon', name: 'Ink Ribbon', category: 'Script', fontFamily: SCRIPT_STACK, fontWeight: 600, letterSpacing: '0.03em', textShadow: '0 2px 12px rgba(0,0,0,0.8)' },
  { id: 'orchid-brush', name: 'Orchid Brush', category: 'Script', fontFamily: SCRIPT_STACK, fontWeight: 700, textShadow: '0 0 18px rgba(168,85,247,0.7)' },
  { id: 'runway-note', name: 'Runway Note', category: 'Script', fontFamily: CORMORANT_STACK, fontWeight: 600, fontStyle: 'italic', letterSpacing: '0.08em' },
  { id: 'afterhours-sign', name: 'Afterhours Sign', category: 'Script', fontFamily: SCRIPT_STACK, fontWeight: 700, letterSpacing: '0.06em' },
  { id: 'rose-autograph', name: 'Rose Autograph', category: 'Script', fontFamily: SCRIPT_STACK, fontWeight: 700, textShadow: '0 0 16px rgba(236,72,153,0.65)' },

  // 25-30: Display & Poster
  { id: 'syne-avant', name: 'Avant Garde', category: 'Display', fontFamily: SYNE_STACK, fontWeight: 800, letterSpacing: '-0.02em' },
  { id: 'syne-sculpture', name: 'Sculpture Track', category: 'Display', fontFamily: SYNE_STACK, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.16em' },
  { id: 'monolith-impact', name: 'Monolith Tall', category: 'Display', fontFamily: BEBAS_STACK, fontWeight: 700, letterSpacing: '0.08em' },
  { id: 'gallery-marquee', name: 'Gallery Marquee', category: 'Display', fontFamily: BEBAS_STACK, fontWeight: 700, letterSpacing: '0.18em' },
  { id: 'art-deco', name: 'Nocturne Deco', category: 'Display', fontFamily: SYNE_STACK, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.24em' },
  { id: 'brutalist-heavy', name: 'Brutalist Heavy', category: 'Display', fontFamily: OSWALD_STACK, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' },

  // 31-36: Outline & Hollow
  { id: 'hollow-white', name: 'Hollow Chalk', category: 'Outline', fontFamily: SYNE_STACK, fontWeight: 800, webkitTextStroke: '1.5px #FFFFFF', defaultColor: 'transparent', letterSpacing: '0.04em' },
  { id: 'gold-wire', name: 'Gold Wire', category: 'Outline', fontFamily: BEBAS_STACK, fontWeight: 700, webkitTextStroke: '1.4px #F5D08A', defaultColor: 'transparent', letterSpacing: '0.1em' },
  { id: 'orchid-stroke', name: 'Orchid Stroke', category: 'Outline', fontFamily: SYNE_STACK, fontWeight: 800, webkitTextStroke: '1.5px #A855F7', defaultColor: 'rgba(168,85,247,0.12)', letterSpacing: '0.05em' },
  { id: 'magenta-rim', name: 'Magenta Rim', category: 'Outline', fontFamily: OSWALD_STACK, fontWeight: 700, webkitTextStroke: '1.4px #EC4899', defaultColor: 'transparent', textTransform: 'uppercase', letterSpacing: '0.08em' },
  { id: 'glass-etched', name: 'Glass Etched', category: 'Outline', fontFamily: JAKARTA_STACK, fontWeight: 800, webkitTextStroke: '1.2px rgba(255,255,255,0.85)', defaultColor: 'rgba(255,255,255,0.08)', letterSpacing: '0.05em' },
  { id: 'double-contour', name: 'Contour Frame', category: 'Outline', fontFamily: BEBAS_STACK, fontWeight: 700, webkitTextStroke: '1.5px #F4F4F6', defaultColor: 'transparent', textShadow: '3px 3px 0 rgba(168,85,247,0.65)', letterSpacing: '0.1em' },

  // 37-42: Neon & Glow
  { id: 'neon-orchid', name: 'Orchid Glow', category: 'Neon', fontFamily: SYNE_STACK, fontWeight: 700, textShadow: '0 0 10px rgba(168,85,247,0.95), 0 0 24px rgba(168,85,247,0.75)' },
  { id: 'neon-gold', name: 'Solar Gold', category: 'Neon', fontFamily: JAKARTA_STACK, fontWeight: 800, textShadow: '0 0 10px rgba(245,208,138,0.95), 0 0 26px rgba(234,179,8,0.7)' },
  { id: 'neon-magenta', name: 'Rose Pulse', category: 'Neon', fontFamily: BEBAS_STACK, fontWeight: 700, letterSpacing: '0.1em', textShadow: '0 0 12px rgba(236,72,153,0.95), 0 0 28px rgba(236,72,153,0.75)' },
  { id: 'neon-ice', name: 'Cryo Cyan', category: 'Neon', fontFamily: OSWALD_STACK, fontWeight: 700, textShadow: '0 0 10px rgba(56,189,248,0.95), 0 0 24px rgba(56,189,248,0.7)' },
  { id: 'neon-emerald', name: 'Emerald Haze', category: 'Neon', fontFamily: SYNE_STACK, fontWeight: 700, textShadow: '0 0 10px rgba(16,185,129,0.95), 0 0 24px rgba(16,185,129,0.65)' },
  { id: 'neon-crimson', name: 'Velvet Ember', category: 'Neon', fontFamily: PLAYFAIR_STACK, fontWeight: 700, fontStyle: 'italic', textShadow: '0 0 14px rgba(244,63,94,0.9)' },

  // 43-47: Mono & Terminal
  { id: 'terminal-gold', name: 'Terminal Data', category: 'Mono', fontFamily: MONO_STACK, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' },
  { id: 'space-italic', name: 'Space Italic', category: 'Mono', fontFamily: SPACE_MONO_STACK, fontWeight: 700, fontStyle: 'italic' },
  { id: 'typewriter-ink', name: 'Typewriter Ink', category: 'Mono', fontFamily: SPACE_MONO_STACK, fontWeight: 400, letterSpacing: '0.04em' },
  { id: 'code-pill', name: 'Code Block', category: 'Mono', fontFamily: MONO_STACK, fontWeight: 600, pillBg: 'rgba(10,10,15,0.88)', pillBorder: '1px solid rgba(245,208,138,0.35)' },
  { id: 'telemetry-wide', name: 'Archive Index', category: 'Mono', fontFamily: MONO_STACK, fontWeight: 500, letterSpacing: '0.22em', textTransform: 'uppercase' },

  // 48-51: Condensed
  { id: 'oswald-press', name: 'Editorial Spine', category: 'Condensed', fontFamily: OSWALD_STACK, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' },
  { id: 'cinema-credit', name: 'Cinema Credit', category: 'Condensed', fontFamily: BEBAS_STACK, fontWeight: 400, letterSpacing: '0.24em' },
  { id: 'tight-poster', name: 'Poster Strip', category: 'Condensed', fontFamily: OSWALD_STACK, fontWeight: 500, letterSpacing: '0.02em' },
  { id: 'tower-caps', name: 'Towering Caps', category: 'Condensed', fontFamily: BEBAS_STACK, fontWeight: 700, letterSpacing: '0.12em' },

  // 52-56: Decorative & Highlighted Plaques
  { id: 'obsidian-stamp', name: 'Obsidian Plaque', category: 'Decorative', fontFamily: JAKARTA_STACK, fontWeight: 700, pillBg: 'rgba(5,5,7,0.85)', pillBorder: '1px solid rgba(255,255,255,0.22)' },
  { id: 'frosted-banner', name: 'Frosted Plaque', category: 'Decorative', fontFamily: PLAYFAIR_STACK, fontWeight: 600, pillBg: 'rgba(255,255,255,0.14)', pillBorder: '1px solid rgba(255,255,255,0.28)' },
  { id: 'gold-ribbon', name: 'Gold Ribbon', category: 'Decorative', fontFamily: SYNE_STACK, fontWeight: 800, pillBg: 'rgba(245,208,138,0.92)', defaultColor: '#050507', textTransform: 'uppercase', letterSpacing: '0.08em' },
  { id: 'orchid-tag', name: 'Orchid Tape', category: 'Decorative', fontFamily: SANS_STACK, fontWeight: 700, pillBg: 'linear-gradient(90deg, rgba(168,85,247,0.9), rgba(236,72,153,0.9))' },
  { id: 'dual-shadow', name: 'Prism Offset', category: 'Decorative', fontFamily: SYNE_STACK, fontWeight: 800, textShadow: '-2px 0 #EC4899, 2px 0 #38BDF8, 0 4px 12px rgba(0,0,0,0.8)' },
];

export function getTextStylePreset(id?: string): LuxuryTextStylePreset {
  return TEXT_STYLES_56.find((s) => s.id === id) || TEXT_STYLES_56[0];
}

export function buildTextStyleCss(
  preset: LuxuryTextStylePreset,
  colorOverride?: string
): React.CSSProperties {
  const effectiveColor =
    preset.defaultColor === 'transparent'
      ? 'transparent'
      : colorOverride || preset.defaultColor || '#FFFFFF';

  const css: React.CSSProperties = {
    fontFamily: preset.fontFamily,
    fontWeight: preset.fontWeight,
    fontStyle: preset.fontStyle || 'normal',
    letterSpacing: preset.letterSpacing || 'normal',
    textTransform: preset.textTransform || 'none',
    color: effectiveColor,
    textShadow: preset.textShadow,
    WebkitTextStroke: preset.webkitTextStroke,
  };

  if (preset.pillBg) {
    css.background = preset.pillBg;
  }
  if (preset.pillBorder) {
    css.border = preset.pillBorder;
  }

  return css;
}
