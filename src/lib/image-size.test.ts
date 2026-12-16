import { describe, it, expect } from 'vitest';
import { sizedImage, originalImage } from './image-size';

const BASE = 'https://x.supabase.co/storage/v1';

describe('sizedImage', () => {
  it('rewrites public storage URLs to the resize endpoint', () => {
    expect(sizedImage(`${BASE}/object/public/product-images/a.jpg`, 400))
      .toBe(`${BASE}/render/image/public/product-images/a.jpg?width=400&quality=75`);
  });
  it('keeps existing query params', () => {
    expect(sizedImage(`${BASE}/object/public/product-images/a.jpg?v=1`, 400, 60))
      .toBe(`${BASE}/render/image/public/product-images/a.jpg?v=1&width=400&quality=60`);
  });
  it('leaves other URLs alone', () => {
    expect(sizedImage('/images/a.jpg', 400)).toBe('/images/a.jpg');
    expect(sizedImage(null, 400)).toBe('');
  });
  it('sizes Unsplash photos through their own parameters', () => {
    expect(sizedImage('https://images.unsplash.com/photo-1?auto=format&fit=crop&q=80&w=1600', 400))
      .toBe('https://images.unsplash.com/photo-1?auto=format&fit=crop&q=75&w=400');
    expect(sizedImage('https://images.unsplash.com/photo-1', 400)).toBe('https://images.unsplash.com/photo-1?w=400&q=75&auto=format');
  });
  it('round-trips back to the original', () => {
    const orig = `${BASE}/object/public/product-images/a.jpg?v=1`;
    expect(originalImage(sizedImage(orig, 400))).toBe(orig);
    expect(originalImage(sizedImage(`${BASE}/object/public/b.png`, 200))).toBe(`${BASE}/object/public/b.png`);
  });
});
