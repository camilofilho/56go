-- 29-11-2026: the studio is charged $4.590 a month, IVA included (decided by Camilo).
update public.app_settings set value = '4590'::jsonb where key = 'studio_price_clp';
