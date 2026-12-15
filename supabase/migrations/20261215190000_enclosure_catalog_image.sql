-- Reuse the catalog illustration only while the original mismatched image is still primary.
update public.product_images as i
set url = 'https://yubebbfsmlopmnluajgf.supabase.co/storage/v1/object/public/product-images/studio/enclosure-box.jpg?v=1',
    alt_text_en = 'Steel enclosure (illustrative image)',
    alt_text_ar = 'صندوق معدني (صورة توضيحية)'
from public.products p
where i.product_id = p.id and p.sku = '15291'
  and p.name_en = 'Box Earth Leakage Steel 20/13'
  and i.is_primary and i.id = 'bc70e0d5-590f-469c-aad5-151d14788ea0'
  and i.url = 'https://yubebbfsmlopmnluajgf.supabase.co/storage/v1/object/public/product-images/studio/rccb-2p.jpg?v=1';
