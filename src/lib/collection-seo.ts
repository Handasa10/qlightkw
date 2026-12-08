// Scoped SEO metadata (title, description, H1) for the two priority collection pages,
// bulbs and chandeliers, in both storefront languages. Every other category keeps the
// generic Shop page pattern. Search results and filtered views are suppressed here too;
// they stay on the generic pattern and remain noindexed in Shop.tsx.
//
// Wording targets the queries these pages already surface for in Search Console
// (Dec 2026): "chandelier light", "chandelier kuwait", "led bulb price in kuwait",
// "ثريا". Claims match what the site already states elsewhere: showroom prices,
// delivery across Kuwait, cash on delivery, the Hawalli showroom, and the G4/GU10/A60/T5
// base types named in the published category introductions.

export interface CollectionSeo {
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  h1En: string;
  h1Ar: string;
}

const COLLECTION_SEO: Record<string, CollectionSeo> = {
  'led-bulbs-tubes': {
    titleEn: 'LED Bulbs & Tube Lights in Kuwait',
    titleAr: 'لمبات LED وتيوبات إضاءة في الكويت',
    descriptionEn:
      'Shop LED bulbs and tube lights in Kuwait: G4, GU10, A60 and T5 options at showroom prices, with delivery across Kuwait and cash on delivery.',
    descriptionAr:
      'تسوق لمبات LED وتيوبات إضاءة في الكويت: قواعد G4 وGU10 وA60 وT5 بأسعار المعرض، مع توصيل لجميع المناطق والدفع عند الاستلام.',
    h1En: 'LED Bulbs & Tubes in Kuwait',
    h1Ar: 'لمبات LED وتيوبات إضاءة في الكويت',
  },
  chandelier: {
    titleEn: 'Chandelier Lights in Kuwait',
    titleAr: 'ثريات في الكويت',
    descriptionEn:
      'Shop chandeliers in Kuwait: ring, linear and cluster chandelier lights with delivery across Kuwait. Hawalli showroom, cash on delivery.',
    descriptionAr:
      'تسوق الثريات في الكويت: ثريات دائرية وخطية وعنقودية مع توصيل لجميع مناطق الكويت. معرض حولي، والدفع عند الاستلام.',
    h1En: 'Chandeliers in Kuwait',
    h1Ar: 'ثريات في الكويت',
  },
};

interface SeoOptions {
  categorySlug: string;
  department?: { id: string; categories: string[] };
  suppressed: boolean;
}

export function collectionSeo({ categorySlug, department, suppressed }: SeoOptions): CollectionSeo | null {
  if (suppressed) return null;
  const slug = categorySlug || (department?.id === 'bulbs' && department.categories.length === 1 ? department.categories[0] : '');
  return COLLECTION_SEO[slug] ?? null;
}
