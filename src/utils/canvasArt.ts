import { NYLORA_RIBBON_MARK } from '../data/seedData';

export interface EditPlanSpec {
  editMode?: string;
  replaceBackground?: boolean;
  subjectBox?: {
    cxPct: number;
    cyPct: number;
    rxPct: number;
    ryPct: number;
  };
  cssFilter?: string;
  backgroundSvg?: string;
  overlaySvg?: string;
}

export interface StudioArtSpec {
  title: string;
  caption: string;
  palette: string[];
  motif: string;
  lightAngle: number;
  complexity: number;
  renderStyle?: string;
  isRealistic?: boolean;
  svgIllustration?: string;
  editPlan?: EditPlanSpec;
}

const RATIO_DIMENSIONS: Record<'1:1' | '4:5' | '9:16' | '16:9', { w: number; h: number }> = {
  '1:1': { w: 1024, h: 1024 },
  '4:5': { w: 960, h: 1200 },
  '9:16': { w: 720, h: 1280 },
  '16:9': { w: 1280, h: 720 },
};

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function sanitizeSvgMarkup(rawSvg: string): string {
  let clean = rawSvg.trim();
  clean = clean.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '');
  clean = clean.replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '');
  clean = clean.replace(/<image[\s\S]*?>/gi, '');
  clean = clean.replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '');
  clean = clean.replace(/javascript:/gi, '');
  if (!clean.includes('xmlns="http://www.w3.org/2000/svg"')) {
    clean = clean.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return clean;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number
) {
  const srcW = img.naturalWidth || img.width || 512;
  const srcH = img.naturalHeight || img.height || 512;
  const scale = Math.max(w / srcW, h / srcH);
  const drawW = srcW * scale;
  const drawH = srcH * scale;
  const dx = (w - drawW) / 2;
  const dy = (h - drawH) / 2;
  ctx.drawImage(img, dx, dy, drawW, drawH);
}

async function drawSvgLayer(
  ctx: CanvasRenderingContext2D,
  rawSvg: string | undefined,
  w: number,
  h: number
): Promise<boolean> {
  const trimmed = rawSvg?.trim();
  if (!trimmed || !trimmed.includes('<svg')) return false;
  const sanitized = sanitizeSvgMarkup(trimmed);
  const svgBlob = new Blob([sanitized], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);
  try {
    const svgImg = await loadImage(svgUrl);
    if (!svgImg) return false;
    drawCoverImage(ctx, svgImg, w, h);
    return true;
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

function applyPhotorealFinish(ctx: CanvasRenderingContext2D, w: number, h: number) {
  // Soft natural optical lens vignette + subtle organic sensor grain (zero artificial tint)
  ctx.save();
  const vig = ctx.createRadialGradient(
    w * 0.5,
    h * 0.46,
    Math.min(w, h) * 0.25,
    w * 0.5,
    h * 0.5,
    Math.max(w, h) * 0.72
  );
  vig.addColorStop(0, 'rgba(255, 255, 255, 0.03)');
  vig.addColorStop(0.7, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.24)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

async function drawOptionalWatermark(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  withWatermark: boolean
) {
  if (!withWatermark) return;
  const ribbonImg = await loadImage(NYLORA_RIBBON_MARK);
  const pad = Math.round(Math.min(w, h) * 0.045);
  const badgeSize = Math.round(Math.min(w, h) * 0.075);

  ctx.save();
  ctx.fillStyle = 'rgba(8, 8, 12, 0.72)';
  ctx.strokeStyle = 'rgba(245, 208, 138, 0.32)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(w - pad - badgeSize * 3.1, h - pad - badgeSize, badgeSize * 3.1, badgeSize, badgeSize / 2);
  ctx.fill();
  ctx.stroke();

  if (ribbonImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(w - pad - badgeSize * 2.58, h - pad - badgeSize / 2, badgeSize * 0.34, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(
      ribbonImg,
      w - pad - badgeSize * 2.92,
      h - pad - badgeSize * 0.84,
      badgeSize * 0.68,
      badgeSize * 0.68
    );
    ctx.restore();
  }

  ctx.fillStyle = '#F4F4F6';
  ctx.font = `600 ${Math.round(badgeSize * 0.34)}px "Plus Jakarta Sans", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.fillText('NYLORA', w - pad - badgeSize * 2.05, h - pad - badgeSize / 2 + 1);
  ctx.restore();
}

export async function renderStudioArtwork(params: {
  prompt: string;
  style?: string;
  aspectRatio: '1:1' | '4:5' | '9:16' | '16:9';
  spec: StudioArtSpec;
  withWatermark: boolean;
}): Promise<string> {
  if (!params.prompt.trim()) {
    throw new Error('A text prompt is required for synthesis.');
  }

  const { w, h } = RATIO_DIMENSIONS[params.aspectRatio];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }

  const resolvedStyle = params.spec.renderStyle || params.style || '';
  const isMono = resolvedStyle === 'Black & White';
  const isRealistic = !!params.spec.isRealistic || resolvedStyle === 'Realistic' || resolvedStyle === 'Photoreal';

  const palette =
    Array.isArray(params.spec.palette) && params.spec.palette.length >= 4
      ? params.spec.palette
      : isRealistic
      ? ['#1A2024', '#39464E', '#8CA09E', '#EAE7DF']
      : ['#09080D', '#2D1640', '#A855F7', '#F5D08A'];

  ctx.fillStyle = palette[0] || '#09090B';
  ctx.fillRect(0, 0, w, h);

  const rawSvg = params.spec.svgIllustration?.trim();
  if (!rawSvg || !rawSvg.includes('<svg')) {
    throw new Error('Prompt illustration could not be synthesized.');
  }

  ctx.save();
  if (isMono) {
    ctx.filter = 'grayscale(1) contrast(1.16)';
  }
  const drawn = await drawSvgLayer(ctx, rawSvg, w, h);
  ctx.restore();

  if (!drawn) {
    throw new Error('Generated artwork could not be decoded.');
  }

  if (isRealistic) {
    applyPhotorealFinish(ctx, w, h);
  }

  await drawOptionalWatermark(ctx, w, h, params.withWatermark);

  return canvas.toDataURL('image/png');
}

export async function renderEditedArtwork(params: {
  sourceImageUrl: string;
  style?: string;
  aspectRatio: '1:1' | '4:5' | '9:16' | '16:9';
  spec: StudioArtSpec;
  withWatermark: boolean;
}): Promise<string> {
  const { w, h } = RATIO_DIMENSIONS[params.aspectRatio];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }

  const sourceImg = await loadImage(params.sourceImageUrl);
  if (!sourceImg) {
    throw new Error('Attached photo could not be loaded for editing.');
  }

  const editPlan = params.spec.editPlan || {};
  const isMono = (params.spec.renderStyle || params.style) === 'Black & White';
  const combinedFilter = [
    editPlan.cssFilter && editPlan.cssFilter !== 'none' ? editPlan.cssFilter : '',
    isMono ? 'grayscale(1) contrast(1.16)' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (editPlan.replaceBackground && editPlan.backgroundSvg) {
    // 1. Paint synthesized new background scene
    await drawSvgLayer(ctx, editPlan.backgroundSvg, w, h);

    // 2. Isolate & feather foreground subject onto offscreen buffer using AI-detected subjectBox
    const subCanvas = document.createElement('canvas');
    subCanvas.width = w;
    subCanvas.height = h;
    const subCtx = subCanvas.getContext('2d');
    if (subCtx) {
      if (combinedFilter) subCtx.filter = combinedFilter;
      drawCoverImage(subCtx, sourceImg, w, h);
      subCtx.filter = 'none';

      const box = editPlan.subjectBox || { cxPct: 50, cyPct: 54, rxPct: 34, ryPct: 44 };
      const cx = (Math.max(10, Math.min(90, box.cxPct)) / 100) * w;
      const cy = (Math.max(10, Math.min(90, box.cyPct)) / 100) * h;
      const rMax = Math.max(
        (Math.max(18, Math.min(60, box.rxPct)) / 100) * w,
        (Math.max(20, Math.min(65, box.ryPct)) / 100) * h
      );

      subCtx.globalCompositeOperation = 'destination-in';
      subCtx.save();
      subCtx.translate(cx, cy);
      subCtx.scale(
        ((Math.max(18, Math.min(60, box.rxPct)) / 100) * w) / rMax,
        ((Math.max(20, Math.min(65, box.ryPct)) / 100) * h) / rMax
      );
      const matte = subCtx.createRadialGradient(0, 0, rMax * 0.58, 0, 0, rMax);
      matte.addColorStop(0, 'rgba(0,0,0,1)');
      matte.addColorStop(0.75, 'rgba(0,0,0,0.92)');
      matte.addColorStop(1, 'rgba(0,0,0,0)');
      subCtx.fillStyle = matte;
      subCtx.beginPath();
      subCtx.arc(0, 0, rMax, 0, Math.PI * 2);
      subCtx.fill();
      subCtx.restore();

      ctx.drawImage(subCanvas, 0, 0);
    }
  } else {
    ctx.save();
    if (combinedFilter) ctx.filter = combinedFilter;
    drawCoverImage(ctx, sourceImg, w, h);
    ctx.restore();
  }

  // 3. Draw synthesized object/hat/accessory/lighting SVG overlay
  if (editPlan.overlaySvg) {
    ctx.save();
    if (isMono) ctx.filter = 'grayscale(1) contrast(1.12)';
    await drawSvgLayer(ctx, editPlan.overlaySvg, w, h);
    ctx.restore();
  }

  await drawOptionalWatermark(ctx, w, h, params.withWatermark);

  return canvas.toDataURL('image/png');
}

