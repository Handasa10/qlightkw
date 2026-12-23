import { describe, expect, it } from 'vitest';
import { categoryHref, departmentHref, localizedStoreHref, storeLanguageHref } from './store-nav';

describe('storefront collection links', () => {
  it('links the bulbs department to its only category, in both languages', () => {
    const href = departmentHref('bulbs');
    expect(href).toBe('/shop?category=led-bulbs-tubes');
    expect(localizedStoreHref(href, true)).toBe('/shop?category=led-bulbs-tubes&lang=ar');
  });

  it('keeps the decorative department separate from its chandelier category', () => {
    expect(departmentHref('decorative-lighting')).toBe('/shop?dept=decorative-lighting');
    expect(localizedStoreHref(categoryHref('chandelier'), true)).toBe('/shop?category=chandelier&lang=ar');
    expect(localizedStoreHref('/shop', true)).toBe('/shop?lang=ar');
  });

  it('switches language without losing the current filters or fragment', () => {
    const href = '/shop?category=chandelier&sort=best&lang=ar#results';
    expect(storeLanguageHref(href, 'en')).toBe('/shop?category=chandelier&sort=best&lang=en#results');
  });
});
