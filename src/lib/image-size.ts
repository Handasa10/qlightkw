// Product photos are stored at full camera size (often 100-200 KB+). Supabase Storage can resize
// them on request, so the storefront asks for a width that fits where the image is shown.
// Unsplash photos are resized through their own URL parameters. Anything else (local assets)
// passes through unchanged.

const OBJECT_PATH = '/storage/v1/object/public/';
const RENDER_PATH = '/storage/v1/render/image/public/';

export function sizedImage(url: string | null | undefined, width: number, quality = 75): string {
  if (!url) return '';
  if (url.startsWith('https://images.unsplash.com/')) {
    const u = new URL(url);
    u.searchParams.set('w', String(Math.round(width)));
    u.searchParams.set('q', String(quality));
    if (!u.searchParams.has('auto')) u.searchParams.set('auto', 'format');
    return u.toString();
  }
  if (!url.includes(OBJECT_PATH)) return url;
  const [base, query = ''] = url.split('?');
  const params = new URLSearchParams(query);
  params.set('width', String(Math.round(width)));
  params.set('quality', String(quality));
  return `${base.replace(OBJECT_PATH, RENDER_PATH)}?${params.toString()}`;
}

// The full-size original behind a resized URL, used as a fallback if resizing ever fails
export function originalImage(url: string): string {
  if (!url.includes(RENDER_PATH)) return url;
  const [base, query = ''] = url.split('?');
  const params = new URLSearchParams(query);
  params.delete('width');
  params.delete('quality');
  const rest = params.toString();
  return base.replace(RENDER_PATH, OBJECT_PATH) + (rest ? `?${rest}` : '');
}

// onError handler: swap a failed resized image for the original once
export function fallbackToOriginal(e: { currentTarget: HTMLImageElement }) {
  const img = e.currentTarget;
  const original = originalImage(img.src);
  if (original !== img.src) img.src = original;
}
