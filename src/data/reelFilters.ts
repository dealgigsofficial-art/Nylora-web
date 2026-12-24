export interface ReelFilterPreset {
  id: string;
  name: string;
  category: 'Cinema' | 'Moody' | 'Warm' | 'Editorial' | 'Mono';
  swatch: string;
  brightness?: number;
  contrast?: number;
  saturate?: number;
  sepia?: number;
  hueRotate?: number;
  grayscale?: number;
}

export const REEL_FILTERS_30: ReelFilterPreset[] = [
  { id: 'original', name: 'Original', category: 'Editorial', swatch: '#1F1F27' },
  { id: 'obsidian-velvet', name: 'Obsidian Velvet', category: 'Moody', swatch: '#2D1B3D', contrast: 118, saturate: 88, brightness: 94 },
  { id: 'satin-gold', name: 'Satin Gold', category: 'Warm', swatch: '#D4A853', sepia: 24, contrast: 110, saturate: 118, brightness: 103 },
  { id: 'paris-noir', name: 'Paris Noir', category: 'Mono', swatch: '#2A2A2E', grayscale: 100, contrast: 132, brightness: 96 },
  { id: 'tokyo-neon', name: 'Tokyo Neon', category: 'Cinema', swatch: '#A855F7', contrast: 122, saturate: 145, hueRotate: -10 },
  { id: 'fuji-velvia', name: 'Fuji Velvia', category: 'Cinema', swatch: '#E11D48', contrast: 116, saturate: 136, brightness: 102 },
  { id: 'portra-400', name: 'Portra 400', category: 'Warm', swatch: '#E6B89C', sepia: 14, saturate: 108, contrast: 104, brightness: 105 },
  { id: 'kodak-gold', name: 'Kodak Gold', category: 'Warm', swatch: '#F59E0B', sepia: 28, saturate: 126, contrast: 108 },
  { id: 'ilford-hp5', name: 'Ilford HP5', category: 'Mono', swatch: '#52525B', grayscale: 100, contrast: 120, brightness: 102 },
  { id: 'midnight-salon', name: 'Midnight Salon', category: 'Moody', swatch: '#4C1D95', brightness: 92, contrast: 124, saturate: 95, hueRotate: 12 },
  { id: 'orchid-mist', name: 'Orchid Mist', category: 'Moody', swatch: '#C084FC', brightness: 104, contrast: 96, saturate: 115, hueRotate: -18 },
  { id: 'amber-dusk', name: 'Amber Dusk', category: 'Warm', swatch: '#EA580C', sepia: 32, contrast: 114, brightness: 98, saturate: 120 },
  { id: 'cinema-teal', name: 'Cinema Teal', category: 'Cinema', swatch: '#0D9488', hueRotate: 15, contrast: 118, saturate: 112 },
  { id: 'champagne-frost', name: 'Champagne Frost', category: 'Editorial', swatch: '#FDE68A', brightness: 108, contrast: 95, saturate: 90, sepia: 12 },
  { id: 'espresso-dark', name: 'Espresso Dark', category: 'Moody', swatch: '#451A03', sepia: 35, brightness: 88, contrast: 128 },
  { id: 'silver-halide', name: 'Silver Halide', category: 'Mono', swatch: '#A1A1AA', grayscale: 100, contrast: 112, brightness: 106 },
  { id: 'copper-glow', name: 'Copper Glow', category: 'Warm', swatch: '#B45309', sepia: 38, saturate: 130, contrast: 110 },
  { id: 'arctic-slate', name: 'Arctic Slate', category: 'Editorial', swatch: '#38BDF8', saturate: 82, contrast: 114, hueRotate: -8, brightness: 103 },
  { id: 'rosewood', name: 'Rosewood', category: 'Warm', swatch: '#BE185D', sepia: 18, saturate: 122, hueRotate: -14, contrast: 108 },
  { id: 'velvet-matte', name: 'Velvet Matte', category: 'Moody', swatch: '#3F3F46', contrast: 88, brightness: 104, saturate: 84 },
  { id: 'solstice', name: 'Solstice', category: 'Warm', swatch: '#F97316', brightness: 106, saturate: 134, sepia: 16 },
  { id: 'prism-split', name: 'Prism Split', category: 'Cinema', swatch: '#EC4899', hueRotate: 26, contrast: 120, saturate: 135 },
  { id: 'nocturne-blue', name: 'Nocturne Blue', category: 'Moody', swatch: '#1E3A8A', brightness: 90, contrast: 122, hueRotate: -22, saturate: 112 },
  { id: 'studio-clean', name: 'Studio Clean', category: 'Editorial', swatch: '#E4E4E7', brightness: 106, contrast: 108, saturate: 104 },
  { id: 'sepia-archival', name: 'Sepia Archival', category: 'Mono', swatch: '#78350F', sepia: 72, contrast: 114, brightness: 98 },
  { id: 'ultraviolet', name: 'Ultraviolet', category: 'Cinema', swatch: '#7C3AED', hueRotate: -28, saturate: 140, contrast: 124 },
  { id: 'desert-sand', name: 'Desert Sand', category: 'Warm', swatch: '#D6D3D1', sepia: 26, brightness: 106, contrast: 96, saturate: 92 },
  { id: 'emerald-moss', name: 'Emerald Moss', category: 'Cinema', swatch: '#047857', hueRotate: 18, contrast: 116, saturate: 114, brightness: 96 },
  { id: 'pearl-highkey', name: 'Pearl High-Key', category: 'Editorial', swatch: '#F4F4F5', brightness: 114, contrast: 92, saturate: 88 },
  { id: 'titanium-edge', name: 'Titanium Edge', category: 'Editorial', swatch: '#71717A', contrast: 136, saturate: 72, brightness: 98 },
];

function lerp(neutral: number, target: number | undefined, t: number): number {
  const dest = target ?? neutral;
  return neutral + (dest - neutral) * t;
}

export function buildReelFilterCss(params: {
  preset: ReelFilterPreset;
  intensity: number; // 0..100
  brightness: number; // 50..150
  contrast: number; // 50..150
  lux: number; // 0..100
}): string {
  const t = Math.max(0, Math.min(1, params.intensity / 100));
  const fBright = lerp(100, params.preset.brightness, t);
  const fContrast = lerp(100, params.preset.contrast, t);
  const fSaturate = lerp(100, params.preset.saturate, t);
  const fSepia = lerp(0, params.preset.sepia, t);
  const fHue = lerp(0, params.preset.hueRotate, t);
  const fGray = lerp(0, params.preset.grayscale, t);

  const luxBoost = params.lux / 100;
  const totalBright = (fBright * (params.brightness / 100) + luxBoost * 4).toFixed(1);
  const totalContrast = (fContrast * (params.contrast / 100) + luxBoost * 18).toFixed(1);
  const totalSaturate = (fSaturate + luxBoost * 22).toFixed(1);

  return `brightness(${totalBright}%) contrast(${totalContrast}%) saturate(${totalSaturate}%) sepia(${fSepia.toFixed(1)}%) hue-rotate(${fHue.toFixed(1)}deg) grayscale(${fGray.toFixed(1)}%)`;
}
