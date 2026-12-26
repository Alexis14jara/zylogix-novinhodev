-- ============================================================================
-- ZyLogix - Esquema completo para Supabase (PostgreSQL + RLS + Storage)
-- Ejecutar este script una sola vez en Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Extensiones necesarias
create extension if not exists pgcrypto with schema extensions;

-- 2. Tabla de administradores autorizados
-- Solo los usuarios listados aquí pueden crear, editar o borrar productos e imágenes.
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  created_at timestamptz not null default now()
);

-- 3. Tabla principal de productos
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  name text not null,
  brand text not null,
  category text not null,
  badge text,
  featured boolean not null default false,
  active boolean not null default true,
  price numeric(12, 2) not null check (price >= 0),
  stock_label text not null default 'En stock',
  image_url text not null,
  image_path text,
  short_desc text not null default '',
  highlights jsonb not null default '[]'::jsonb,
  specs jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Índices para consultas rápidas del catálogo público
create index if not exists products_active_featured_created_idx
  on public.products (featured desc, created_at desc)
  where active = true;

create index if not exists products_active_category_idx
  on public.products (category)
  where active = true;

-- 5. Trigger automático para updated_at (SECURITY INVOKER y search_path vacío)
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row
  execute function public.set_updated_at();

-- 6. Permisos explícitos para la Data API (PostgREST)
grant usage on schema public to anon, authenticated;
grant select on table public.products to anon, authenticated;
grant insert, update, delete on table public.products to authenticated;
grant select on table public.admin_users to authenticated;

-- 7. Activar Row Level Security (RLS)
alter table public.admin_users enable row level security;
alter table public.products enable row level security;

-- Política para admin_users: cada usuario autenticado solo puede verificar su propia fila
drop policy if exists admin_users_select_own on public.admin_users;
create policy admin_users_select_own
  on public.admin_users
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- Políticas para products:
-- A) Público y usuarios logueados ven solo productos activos en la tienda
drop policy if exists products_public_read_active on public.products;
create policy products_public_read_active
  on public.products
  for select
  to anon, authenticated
  using (active = true);

-- B) Administradores ven todos los productos (incluidos los pausados)
drop policy if exists products_admin_read_all on public.products;
create policy products_admin_read_all
  on public.products
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.admin_users au
      where au.user_id = (select auth.uid())
    )
  );

-- C) Solo administradores pueden crear productos
drop policy if exists products_admin_insert on public.products;
create policy products_admin_insert
  on public.products
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.admin_users au
      where au.user_id = (select auth.uid())
    )
  );

-- D) Solo administradores pueden editar productos (USING + WITH CHECK)
drop policy if exists products_admin_update on public.products;
create policy products_admin_update
  on public.products
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.admin_users au
      where au.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.admin_users au
      where au.user_id = (select auth.uid())
    )
  );

-- E) Solo administradores pueden eliminar productos
drop policy if exists products_admin_delete on public.products;
create policy products_admin_delete
  on public.products
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.admin_users au
      where au.user_id = (select auth.uid())
    )
  );

-- 8. Bucket de Storage para imágenes de productos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880, -- 5 MB máx por archivo (el panel admin comprime a ~120 KB WebP)
  array['image/webp', 'image/png', 'image/jpeg']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Políticas de Storage en storage.objects (SELECT + INSERT + UPDATE + DELETE)
drop policy if exists product_images_public_select on storage.objects;
create policy product_images_public_select
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'product-images');

drop policy if exists product_images_admin_insert on storage.objects;
create policy product_images_admin_insert
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'product-images'
    and exists (
      select 1
      from public.admin_users au
      where au.user_id = (select auth.uid())
    )
  );

drop policy if exists product_images_admin_update on storage.objects;
create policy product_images_admin_update
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'product-images'
    and exists (
      select 1
      from public.admin_users au
      where au.user_id = (select auth.uid())
    )
  )
  with check (
    bucket_id = 'product-images'
    and exists (
      select 1
      from public.admin_users au
      where au.user_id = (select auth.uid())
    )
  );

drop policy if exists product_images_admin_delete on storage.objects;
create policy product_images_admin_delete
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'product-images'
    and exists (
      select 1
      from public.admin_users au
      where au.user_id = (select auth.uid())
    )
  );

-- 9. Carga inicial de los 3 productos de prueba
insert into public.products (
  sku, name, brand, category, badge, featured, active, price, stock_label,
  image_url, image_path, short_desc, highlights, specs
)
values
(
  'ZL-SW-001',
  'Haylou RS4 Plus',
  'Haylou',
  'Smartwatches',
  'Más vendido',
  true,
  true,
  390000,
  'En stock',
  'assets/images/products/haylou-rs4-plus.png',
  null,
  'Smartwatch con pantalla AMOLED HD de 1.78" a 60Hz, diseño premium y correa deportiva bicolor.',
  '["Pantalla AMOLED 1.78\" ultra fluida (60Hz)", "+100 modos deportivos y resistencia IP68", "Monitoreo de ritmo cardíaco, SpO2 y sueño"]'::jsonb,
  '["Pantalla táctil AMOLED 1.78\" (368 × 448 px)", "Tasa de refresco de 60Hz para navegación fluida", "Correa magnética cómoda negra con interior lima", "Más de 105 modos de entrenamiento integrados", "Resistencia al agua y polvo IP68", "Batería de hasta 10 días de uso típico"]'::jsonb
),
(
  'ZL-SW-002',
  'QCY Urban GS',
  'QCY',
  'Smartwatches',
  'Nuevo',
  false,
  true,
  295000,
  'En stock',
  'assets/images/products/qcy-urban-gs.png',
  null,
  'Reloj inteligente de estilo urbano minimalista con esfera amplia y llamadas Bluetooth.',
  '["Diseño urbano elegante con correa clara", "Llamadas Bluetooth y notificaciones en tiempo real", "Seguimiento de salud, pasos y calorías"]'::jsonb,
  '["Pantalla HD de gran formato con marcos reducidos", "Función de llamadas Bluetooth desde la muñeca", "Monitoreo continuo de frecuencia cardíaca y actividad diaria", "Múltiples esferas personalizables", "Resistencia al agua para uso diario", "Compatible con Android e iOS"]'::jsonb
),
(
  'ZL-AU-001',
  'Redragon Stentor GS500',
  'Redragon',
  'Audio Gaming',
  'Gaming',
  false,
  true,
  185000,
  'En stock',
  'assets/images/products/redragon-stentor-gs500.png',
  null,
  'Parlantes estéreo 2.0 compactos para PC con retroiluminación LED roja y perilla frontal.',
  '["Sonido estéreo 2.0 de 10W RMS (5W × 2)", "Retroiluminación LED roja estilo gamer", "Conexión simple USB + Jack 3.5mm"]'::jsonb,
  '["Configuración de audio estéreo 2.0", "Potencia de salida: 10W RMS totales (5W por parlante)", "Perilla frontal de encendido y control de volumen", "Alimentación por USB y audio por Jack 3.5mm", "Entrada auxiliar frontal para auriculares", "Ideal para escritorio gaming, PC y notebooks"]'::jsonb
)
on conflict (sku) do nothing;

-- ============================================================================
-- PASO FINAL (ejecutar LUEGO de crear tu usuario en Authentication -> Users):
-- Reemplazá 'tu-correo@ejemplo.com' por tu correo real y ejecutá esta consulta:
--
-- insert into public.admin_users (user_id, email)
-- select id, email from auth.users where email = 'tu-correo@ejemplo.com'
-- on conflict (user_id) do nothing;
-- ============================================================================
