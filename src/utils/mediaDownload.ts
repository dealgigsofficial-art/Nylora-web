/**
 * Nylora media download helpers:
 * - downloadCleanMedia: Saves raw chat media with ZERO watermark or branding.
 * - downloadWatermarkedReel: Burns a subtle Nylora emblem + creator handle watermark
 *   onto downloaded Feed/Reels imagery (or video frame capture) before saving.
 */

function triggerBlobDownload(blob: Blob, filename: string): void {
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
}

function triggerDirectLink(url: string, filename: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function sanitizeFileSlug(raw?: string): string {
  return (raw || 'nylora-media')
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'nylora-media';
}

function inferImageExt(mime?: string, url?: string): string {
  if (mime?.includes('png')) return 'png';
  if (mime?.includes('webp')) return 'webp';
  if (mime?.includes('gif')) return 'gif';
  if (url?.includes('.png')) return 'png';
  if (url?.includes('.webp')) return 'webp';
  return 'jpg';
}

/**
 * Downloads chat-received media cleanly with NO watermark or branding overlay.
 */
export async function downloadCleanMedia(url: string, baseName?: string): Promise<void> {
  if (!url) throw new Error('Missing media URL');
  const slug = sanitizeFileSlug(baseName || 'chat-media');

  if (url.startsWith('data:') || url.startsWith('blob:')) {
    const ext = url.startsWith('data:image/png') ? 'png' : 'jpg';
    triggerDirectLink(url, `${slug}.${ext}`);
    return;
  }

  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) throw new Error('Fetch failed');
    const blob = await res.blob();
    const ext = inferImageExt(blob.type, url);
    triggerBlobDownload(blob, `${slug}.${ext}`);
  } catch {
    triggerDirectLink(url, `${slug}.jpg`);
  }
}

function drawWatermarkOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  creatorHandle: string
): void {
  const cleanHandle = creatorHandle.startsWith('@') ? creatorHandle : `@${creatorHandle}`;
  const minDim = Math.min(width, height);
  const scale = Math.max(0.75, Math.min(2.2, minDim / 720));

  const margin = Math.round(22 * scale);
  const badgeH = Math.round(44 * scale);
  const fontSize = Math.round(16 * scale);
  const subSize = Math.round(13 * scale);

  ctx.save();
  ctx.font = `700 ${fontSize}px Inter, system-ui, -apple-system, sans-serif`;
  const brandW = ctx.measureText('Nylora').width;
  ctx.font = `500 ${subSize}px Inter, system-ui, -apple-system, sans-serif`;
  const handleW = ctx.measureText(cleanHandle).width;

  const orbSize = Math.round(28 * scale);
  const padX = Math.round(12 * scale);
  const gap = Math.round(9 * scale);
  const dividerW = Math.round(1 * scale);
  const textBlockW = Math.max(brandW, handleW) + Math.round(4 * scale);
  const totalW = padX + orbSize + gap + dividerW + gap + textBlockW + padX;

  const x = width - totalW - margin;
  const y = height - badgeH - margin;
  const r = Math.round(badgeH / 2);

  // Subtle smoked-obsidian translucent watermark pill
  ctx.fillStyle = 'rgba(5, 5, 8, 0.68)';
  ctx.beginPath();
  ctx.roundRect(x, y, totalW, badgeH, r);
  ctx.fill();

  ctx.strokeStyle = 'rgba(245, 208, 138, 0.42)';
  ctx.lineWidth = Math.max(1, 1.2 * scale);
  ctx.stroke();

  // Mini Nylora emblem orb
  const orbX = x + padX + orbSize / 2;
  const orbY = y + badgeH / 2;
  const orbGrad = ctx.createLinearGradient(
    orbX - orbSize / 2,
    orbY - orbSize / 2,
    orbX + orbSize / 2,
    orbY + orbSize / 2
  );
  orbGrad.addColorStop(0, '#A855F7');
  orbGrad.addColorStop(0.55, '#EC4899');
  orbGrad.addColorStop(1, '#F5D08A');
  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(orbX, orbY, orbSize / 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#050507';
  ctx.beginPath();
  ctx.arc(orbX, orbY, orbSize / 2 - Math.round(2.5 * scale), 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#F5D08A';
  ctx.font = `700 ${Math.round(14 * scale)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', orbX, orbY + 0.5);

  // Hairline vertical divider
  const divX = x + padX + orbSize + gap;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.fillRect(divX, y + Math.round(10 * scale), dividerW, badgeH - Math.round(20 * scale));

  // Brand name + creator handle
  const textX = divX + dividerW + gap;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#F4F4F6';
  ctx.font = `700 ${Math.round(13.5 * scale)}px Inter, system-ui, -apple-system, sans-serif`;
  ctx.fillText('Nylora', textX, y + Math.round(19 * scale));

  ctx.fillStyle = '#F5D08A';
  ctx.font = `500 ${Math.round(12 * scale)}px Inter, system-ui, -apple-system, sans-serif`;
  ctx.fillText(cleanHandle, textX, y + Math.round(34 * scale));

  ctx.restore();
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load error'));
    img.src = src;
  });
}

function loadVideoFrame(src: string): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.onloadeddata = () => {
      video.currentTime = Math.min(0.15, (video.duration || 1) * 0.1);
    };
    video.onseeked = () => resolve(video);
    video.onerror = () => reject(new Error('Video load error'));
    video.src = src;
  });
}

/**
 * Downloads a Feed/Reel image or video frame with a subtle burned-in
 * Nylora logo badge + creator handle watermark.
 */
export async function downloadWatermarkedReel(opts: {
  url: string;
  mediaType?: 'image' | 'video';
  creatorHandle: string;
  filterCss?: string;
  title?: string;
}): Promise<{ savedAs: 'image' | 'video-frame' }> {
  const { url, mediaType = 'image', creatorHandle, filterCss, title } = opts;
  const slug = sanitizeFileSlug(`${creatorHandle}-${title || 'reel'}`);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  if (mediaType === 'video') {
    const video = await loadVideoFrame(url);
    const w = Math.max(video.videoWidth || 720, 480);
    const h = Math.max(video.videoHeight || 1280, 480);
    canvas.width = w;
    canvas.height = h;
    if (filterCss) ctx.filter = filterCss;
    ctx.drawImage(video, 0, 0, w, h);
    ctx.filter = 'none';
    drawWatermarkOverlay(ctx, w, h, creatorHandle);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png', 0.94)
    );
    if (!blob) throw new Error('Failed to encode watermarked video frame');
    triggerBlobDownload(blob, `${slug}-nylora.png`);
    return { savedAs: 'video-frame' };
  }

  let objectUrlFallback: string | null = null;
  try {
    let sourceUrl = url;
    if (!url.startsWith('data:') && !url.startsWith('blob:')) {
      try {
        const res = await fetch(url, { mode: 'cors' });
        if (res.ok) {
          const rawBlob = await res.blob();
          objectUrlFallback = URL.createObjectURL(rawBlob);
          sourceUrl = objectUrlFallback;
        }
      } catch {
        // Proceed with direct crossOrigin image load
      }
    }

    const img = await loadImageElement(sourceUrl);
    const w = Math.max(img.naturalWidth || 1080, 480);
    const h = Math.max(img.naturalHeight || 1080, 480);
    canvas.width = w;
    canvas.height = h;
    if (filterCss) ctx.filter = filterCss;
    ctx.drawImage(img, 0, 0, w, h);
    ctx.filter = 'none';
    drawWatermarkOverlay(ctx, w, h, creatorHandle);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png', 0.95)
    );
    if (!blob) throw new Error('Export failed');
    triggerBlobDownload(blob, `${slug}-nylora.png`);
    return { savedAs: 'image' };
  } finally {
    if (objectUrlFallback) {
      window.setTimeout(() => URL.revokeObjectURL(objectUrlFallback!), 2500);
    }
  }
}
