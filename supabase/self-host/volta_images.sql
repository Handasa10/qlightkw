-- Volta switches and sockets: real product photos from the QUALITY LIGHT showroom.
-- The images live in the site itself (public/images/volta/), so this only points the
-- products at them. Run on the self-hosted database after the PR that adds the images is live.
-- Safe to run more than once.
BEGIN;

INSERT INTO public.brands (name, name_ar, slug, is_active)
SELECT 'Volta', 'فولتا', 'volta', true
WHERE NOT EXISTS (SELECT 1 FROM public.brands WHERE slug = 'volta');

CREATE TEMP TABLE volta_map (sku text, sort int, file text, color_en text, color_ar text) ON COMMIT DROP;
INSERT INTO volta_map VALUES
  ('12009', 0, 'volta-bell-switch-gold.webp', 'Gold', 'ذهبي'),
  ('v12-005', 0, 'volta-bell-switch-gold.webp', 'Gold', 'ذهبي'),
  ('12098', 0, 'volta-tv-socket-bronze.webp', 'Bronze', 'برونزي'),
  ('12101', 0, 'volta-socket-13a-single-gold.webp', 'Gold', 'ذهبي'),
  ('12103', 0, 'volta-socket-13a-double-gold.webp', 'Gold', 'ذهبي'),
  ('12110', 0, 'volta-shutter-switch-gold.webp', 'Gold', 'ذهبي'),
  ('12114', 0, 'volta-switch-6-gang-3x6-gold.webp', 'Gold', 'ذهبي'),
  ('12114', 1, 'volta-switch-6-gang-3x6-bronze.webp', 'Bronze', 'برونزي'),
  ('12043', 0, 'volta-switch-1-gang-gold.webp', 'Gold', 'ذهبي'),
  ('12123', 0, 'volta-socket-13a-single-gold.webp', 'Gold', 'ذهبي'),
  ('12129', 0, 'volta-switch-4-gang-3x6-grey.webp', 'Grey', 'رمادي'),
  ('12130', 0, 'volta-socket-13a-double-gold.webp', 'Gold', 'ذهبي'),
  ('12135', 0, 'volta-dp-switch-black.webp', 'Black', 'أسود'),
  ('12004', 0, 'volta-switch-4-gang-3x6-black.webp', 'Black', 'أسود'),
  ('12141', 0, 'volta-dp-switch-black.webp', 'Black', 'أسود'),
  ('12039', 0, 'volta-switch-4-gang-3x6-black.webp', 'Black', 'أسود'),
  ('12039', 1, 'volta-switch-4-gang-3x6-grey.webp', 'Grey', 'رمادي'),
  ('12143', 0, 'volta-socket-13a-double-gold.webp', 'Gold', 'ذهبي'),
  ('12145', 0, 'volta-switch-6-gang-3x6-gold.webp', 'Gold', 'ذهبي'),
  ('12148', 0, 'volta-data-double-socket-grey.webp', 'Grey', 'رمادي'),
  ('12156', 0, 'volta-socket-13a-single-usb-black.webp', 'Black', 'أسود'),
  ('V12-001', 0, 'volta-switch-1-gang-gold.webp', 'Gold', 'ذهبي'),
  ('v12-004', 0, 'volta-switch-4-gang-3x3-grey.webp', 'Grey', 'رمادي'),
  ('v12-006', 0, 'volta-dp-switch-black.webp', 'Black', 'أسود'),
  ('v12-007', 0, 'volta-dp-switch-black.webp', 'Black', 'أسود'),
  ('v12-008', 0, 'volta-socket-13a-single-gold.webp', 'Gold', 'ذهبي'),
  ('v12-009', 0, 'volta-socket-13a-double-gold.webp', 'Gold', 'ذهبي'),
  ('v12-010', 0, 'volta-socket-13a-single-usb-black.webp', 'Black', 'أسود'),
  ('v12-011', 0, 'volta-socket-13a-double-usb-grey.webp', 'Grey', 'رمادي'),
  ('v12-013', 0, 'volta-data-double-socket-grey.webp', 'Grey', 'رمادي'),
  ('v12-016', 0, 'volta-data-double-socket-grey.webp', 'Grey', 'رمادي'),
  ('v12-017', 0, 'volta-data-double-socket-grey.webp', 'Grey', 'رمادي'),
  ('v12-014', 0, 'volta-tv-socket-bronze.webp', 'Bronze', 'برونزي'),
  ('v12-018', 0, 'volta-tv-socket-bronze.webp', 'Bronze', 'برونزي'),
  ('v12-054', 0, 'volta-tv-socket-bronze.webp', 'Bronze', 'برونزي'),
  ('v12-015', 0, 'volta-tv-tel-socket-black.webp', 'Black', 'أسود'),
  ('v12-019', 0, 'volta-tv-tel-socket-black.webp', 'Black', 'أسود'),
  ('v12-020', 0, 'volta-dimmer-2-gang-grey.webp', 'Grey', 'رمادي'),
  ('12033', 0, 'volta-dimmer-2-gang-grey.webp', 'Grey', 'رمادي'),
  ('v12-021', 0, 'volta-dimmer-3-gang-black.webp', 'Black', 'أسود'),
  ('v12-021', 1, 'volta-dimmer-3-gang-bronze.webp', 'Bronze', 'برونزي'),
  ('v12-021', 2, 'volta-dimmer-3-gang-grey.webp', 'Grey', 'رمادي'),
  ('12078', 0, 'volta-dimmer-3-gang-black.webp', 'Black', 'أسود'),
  ('12078', 1, 'volta-dimmer-3-gang-bronze.webp', 'Bronze', 'برونزي'),
  ('12078', 2, 'volta-dimmer-3-gang-grey.webp', 'Grey', 'رمادي'),
  ('v12-026', 0, 'volta-switch-4-gang-3x6-black.webp', 'Black', 'أسود'),
  ('v12-026', 1, 'volta-switch-4-gang-3x6-grey.webp', 'Grey', 'رمادي'),
  ('v12-027', 0, 'volta-switch-6-gang-3x6-gold.webp', 'Gold', 'ذهبي'),
  ('v12-027', 1, 'volta-switch-6-gang-3x6-bronze.webp', 'Bronze', 'برونزي'),
  ('v12-028', 0, 'volta-shutter-switch-gold.webp', 'Gold', 'ذهبي'),
  ('v12-071', 0, 'volta-tv-data-socket-bronze.webp', 'Bronze', 'برونزي'),
  ('v12-076', 0, 'volta-socket-15a-black.webp', 'Black', 'أسود'),
  ('v12-076', 1, 'volta-socket-15a-grey.webp', 'Grey', 'رمادي'),
  ('12044', 0, 'volta-dp-switch-black.webp', 'Black', 'أسود'),
  ('13180', 0, 'volta-blank-plate-3x3-bronze.webp', 'Bronze', 'برونزي'),
  ('13173', 0, 'volta-blank-plate-3x6-black.webp', 'Black', 'أسود'),
  ('13173', 1, 'volta-blank-plate-3x6-bronze.webp', 'Bronze', 'برونزي'),
  ('11006', 0, 'volta-switch-4-gang-3x3-grey.webp', 'Grey', 'رمادي'),
  ('11006', 1, 'volta-switch-4-gang-3x6-grey.webp', 'Grey', 'رمادي');

-- Products are matched by SKU inside the Switches & Sockets category only.
CREATE TEMP TABLE volta_products ON COMMIT DROP AS
SELECT DISTINCT p.id, p.sku, p.name_en, p.name_ar
FROM public.products p
JOIN public.categories c ON c.id = p.category_id AND c.slug = 'switches-sockets'
JOIN volta_map m ON m.sku = p.sku;

-- Old pictures: the generic studio renders and stock photos go; photos uploaded by hand stay,
-- moved after the new ones.
DELETE FROM public.product_images i
USING volta_products vp
WHERE i.product_id = vp.id
  AND (i.url LIKE '%/product-images/studio/%' OR i.url LIKE 'https://images.unsplash.com/%');

UPDATE public.product_images i
SET is_primary = false, sort_order = i.sort_order + 10
FROM volta_products vp
WHERE i.product_id = vp.id
  AND i.url NOT LIKE 'https://qlightkw.com/images/volta/%';

DELETE FROM public.product_images i
USING volta_products vp
WHERE i.product_id = vp.id AND i.url LIKE 'https://qlightkw.com/images/volta/%';

INSERT INTO public.product_images (product_id, url, alt_text_en, alt_text_ar, is_primary, sort_order)
SELECT vp.id,
       'https://qlightkw.com/images/volta/' || m.file,
       'Volta ' || vp.name_en || ' - ' || m.color_en,
       'فولتا ' || vp.name_ar || ' - ' || m.color_ar,
       m.sort = 0,
       m.sort
FROM volta_products vp
JOIN volta_map m ON m.sku = vp.sku;

UPDATE public.products p
SET brand_id = (SELECT id FROM public.brands WHERE slug = 'volta')
FROM volta_products vp
WHERE p.id = vp.id AND p.brand_id IS NULL;

SELECT count(*) AS volta_products FROM volta_products;
SELECT count(*) AS volta_images FROM public.product_images WHERE url LIKE 'https://qlightkw.com/images/volta/%';
COMMIT;
