import { describe, it, expect } from 'vitest';
import { collectionSeo } from './collection-seo';

const options = { categorySlug: 'led-bulbs-tubes', suppressed: false };

describe('priority collection SEO metadata', () => {
  it('returns English and Arabic metadata for the bulbs category', () => {
    const seo = collectionSeo(options);
    expect(seo?.titleEn).toBe('LED Bulbs & Tube Lights in Kuwait');
    expect(seo?.titleAr).toContain('الكويت');
    expect(seo?.h1En).toContain('Kuwait');
    expect(seo?.h1Ar).toContain('الكويت');
  });
  it('returns metadata for the chandelier category', () => {
    const seo = collectionSeo({ ...options, categorySlug: 'chandelier' });
    expect(seo?.titleEn).toBe('Chandelier Lights in Kuwait');
    expect(seo?.titleAr).toContain('ثريات');
  });
  it('targets the observed chandelier queries in the English copy', () => {
    const seo = collectionSeo({ ...options, categorySlug: 'chandelier' });
    expect(`${seo?.titleEn} ${seo?.h1En}`.toLowerCase()).toContain('chandelier');
    expect(seo?.descriptionEn.toLowerCase()).toContain('kuwait');
  });
  it('supports the single-category bulb department', () => {
    const seo = collectionSeo({ categorySlug: '', department: { id: 'bulbs', categories: ['led-bulbs-tubes'] }, suppressed: false });
    expect(seo?.titleEn).toBe('LED Bulbs & Tube Lights in Kuwait');
  });
  it('does not generalize chandelier metadata to its department', () => {
    expect(collectionSeo({ categorySlug: '', department: { id: 'decorative-lighting', categories: ['chandelier', 'pendant-lighting'] }, suppressed: false })).toBeNull();
  });
  it('does not show bulb metadata if the department gains other categories', () => {
    expect(collectionSeo({ categorySlug: '', department: { id: 'bulbs', categories: ['led-bulbs-tubes', 'other'] }, suppressed: false })).toBeNull();
  });
  it('suppresses search and filtered views', () => {
    expect(collectionSeo({ ...options, suppressed: true })).toBeNull();
  });
  it('does not change other categories', () => {
    expect(collectionSeo({ ...options, categorySlug: 'pendant-lighting' })).toBeNull();
  });
  it('keeps descriptions within the 160-character meta limit', () => {
    for (const slug of ['led-bulbs-tubes', 'chandelier']) {
      const seo = collectionSeo({ ...options, categorySlug: slug });
      expect(seo?.descriptionEn.length).toBeLessThanOrEqual(160);
      expect(seo?.descriptionAr.length).toBeLessThanOrEqual(160);
    }
  });
});
