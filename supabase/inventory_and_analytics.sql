-- ============================================================================
-- ZyLogix - Ampliación de Base de Datos: Inventario Privado + Visitas y Clics
-- Ejecutar este script una sola vez en Supabase Dashboard -> SQL Editor
-- (Compatible con proyectos que ya ejecutaron supabase/schema.sql)
-- ============================================================================

-- ============================================================================
-- 1. SISTEMA DE INVENTARIO PRIVADO (Solo administradores, sin relación con tienda)
-- ============================================================================

create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sku text not null default '',
  category text not null default 'General',
  current_stock integer not null default 0 check (current_stock >= 0),
  min_stock integer not null default 0 check (min_stock >= 0),
  unit_cost numeric(12, 2) not null default 0 check (unit_cost >= 0),
  location text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists inventory_items_name_idx
  on public.inventory_items (name);

create index if not exists inventory_items_stock_idx
  on public.inventory_items (current_stock, min_stock);

drop trigger if exists trg_inventory_items_updated_at on public.inventory_items;
create trigger trg_inventory_items_updated_at
  before update on public.inventory_items
  for each row
  execute function public.set_updated_at();

create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.inventory_items(id) on delete cascade,
  movement_type text not null check (
    movement_type in (
      'purchase',       -- Compra / Ingreso de mercadería
      'damaged',        -- Salida por producto dañado
      'internal_use',   -- Salida para uso interno dentro de ZyLogix
      'sale',           -- Salida por venta o entrega física
      'adjustment_in',  -- Ajuste manual positivo
      'adjustment_out'  -- Ajuste manual negativo
    )
  ),
  quantity integer not null check (quantity > 0),
  quantity_delta integer not null check (quantity_delta <> 0),
  stock_before integer not null check (stock_before >= 0),
  stock_after integer not null check (stock_after >= 0),
  unit_cost numeric(12, 2) check (unit_cost is null or unit_cost >= 0),
  reason text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists inventory_movements_item_id_idx
  on public.inventory_movements (item_id, created_at desc);

create index if not exists inventory_movements_created_at_idx
  on public.inventory_movements (created_at desc);

create index if not exists inventory_movements_type_idx
  on public.inventory_movements (movement_type, created_at desc);

-- Permisos explícitos (SOLO authenticated; anon NO tiene ningún acceso)
revoke all on table public.inventory_items from anon, public;
revoke all on table public.inventory_movements from anon, public;
grant select, insert, update, delete on table public.inventory_items to authenticated;
grant select, insert, delete on table public.inventory_movements to authenticated;

-- RLS obligatorio en tablas expuestas
alter table public.inventory_items enable row level security;
alter table public.inventory_movements enable row level security;

-- Políticas de inventory_items (solo admin_users)
drop policy if exists inventory_items_admin_select on public.inventory_items;
create policy inventory_items_admin_select
  on public.inventory_items
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.admin_users au
      where au.user_id = (select auth.uid())
    )
  );

drop policy if exists inventory_items_admin_insert on public.inventory_items;
create policy inventory_items_admin_insert
  on public.inventory_items
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.admin_users au
      where au.user_id = (select auth.uid())
    )
  );

drop policy if exists inventory_items_admin_update on public.inventory_items;
create policy inventory_items_admin_update
  on public.inventory_items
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

drop policy if exists inventory_items_admin_delete on public.inventory_items;
create policy inventory_items_admin_delete
  on public.inventory_items
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.admin_users au
      where au.user_id = (select auth.uid())
    )
  );

-- Políticas de inventory_movements (solo admin_users)
drop policy if exists inventory_movements_admin_select on public.inventory_movements;
create policy inventory_movements_admin_select
  on public.inventory_movements
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.admin_users au
      where au.user_id = (select auth.uid())
    )
  );

drop policy if exists inventory_movements_admin_insert on public.inventory_movements;
create policy inventory_movements_admin_insert
  on public.inventory_movements
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.admin_users au
      where au.user_id = (select auth.uid())
    )
  );

drop policy if exists inventory_movements_admin_delete on public.inventory_movements;
create policy inventory_movements_admin_delete
  on public.inventory_movements
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.admin_users au
      where au.user_id = (select auth.uid())
    )
  );

-- Función atómica para registrar compras, daños, uso interno o ajustes sin desincronizar el stock
create or replace function public.record_inventory_movement(
  p_item_id uuid,
  p_movement_type text,
  p_quantity integer,
  p_unit_cost numeric default null,
  p_reason text default ''
)
returns public.inventory_movements
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_item public.inventory_items%rowtype;
  v_delta integer;
  v_new_stock integer;
  v_movement public.inventory_movements%rowtype;
begin
  if v_uid is null or not exists (
    select 1 from public.admin_users au where au.user_id = v_uid
  ) then
    raise exception 'No autorizado para registrar movimientos de inventario.';
  end if;

  if p_quantity is null or p_quantity <= 0 then
    raise exception 'La cantidad debe ser mayor a 0.';
  end if;

  if p_movement_type in ('purchase', 'adjustment_in') then
    v_delta := p_quantity;
  elsif p_movement_type in ('damaged', 'internal_use', 'sale', 'adjustment_out') then
    v_delta := -p_quantity;
  else
    raise exception 'Tipo de movimiento inválido: %', p_movement_type;
  end if;

  select *
  into v_item
  from public.inventory_items
  where id = p_item_id
  for update;

  if not found then
    raise exception 'Ítem de inventario no encontrado.';
  end if;

  v_new_stock := v_item.current_stock + v_delta;
  if v_new_stock < 0 then
    raise exception 'Stock insuficiente (disponible: %, salida solicitada: %).', v_item.current_stock, p_quantity;
  end if;

  update public.inventory_items
  set
    current_stock = v_new_stock,
    unit_cost = case
      when p_movement_type = 'purchase' and p_unit_cost is not null and p_unit_cost >= 0
        then p_unit_cost
      else unit_cost
    end
  where id = p_item_id;

  insert into public.inventory_movements (
    item_id,
    movement_type,
    quantity,
    quantity_delta,
    stock_before,
    stock_after,
    unit_cost,
    reason,
    created_by
  )
  values (
    p_item_id,
    p_movement_type,
    p_quantity,
    v_delta,
    v_item.current_stock,
    v_new_stock,
    p_unit_cost,
    coalesce(btrim(p_reason), ''),
    v_uid
  )
  returning * into v_movement;

  return v_movement;
end;
$$;

revoke all on function public.record_inventory_movement(uuid, text, integer, numeric, text) from public, anon;
grant execute on function public.record_inventory_movement(uuid, text, integer, numeric, text) to authenticated;

-- ============================================================================
-- 2. ANALÍTICA DE VISITAS Y CLICS EN PRODUCTOS
-- ============================================================================

create table if not exists public.site_visits (
  id uuid primary key default gen_random_uuid(),
  session_key text not null default '',
  page_path text not null default '/',
  referrer text not null default '',
  device_type text not null default 'desktop' check (device_type in ('mobile', 'tablet', 'desktop')),
  created_at timestamptz not null default now()
);

create index if not exists site_visits_created_at_idx
  on public.site_visits (created_at desc);

create table if not exists public.product_clicks (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  product_sku text not null default '',
  click_type text not null default 'view' check (click_type in ('view', 'whatsapp', 'cart', 'featured')),
  created_at timestamptz not null default now()
);

create index if not exists product_clicks_created_at_idx
  on public.product_clicks (created_at desc);

create index if not exists product_clicks_product_id_idx
  on public.product_clicks (product_id);

-- Permisos: el público solo puede insertar (sin SELECT); solo admins leen y resetean
revoke all on table public.site_visits from anon, public;
revoke all on table public.product_clicks from anon, public;
grant insert on table public.site_visits to anon, authenticated;
grant select, delete on table public.site_visits to authenticated;
grant insert on table public.product_clicks to anon, authenticated;
grant select, delete on table public.product_clicks to authenticated;

alter table public.site_visits enable row level security;
alter table public.product_clicks enable row level security;

drop policy if exists site_visits_public_insert on public.site_visits;
create policy site_visits_public_insert
  on public.site_visits
  for insert
  to anon, authenticated
  with check (
    char_length(session_key) <= 100
    and char_length(page_path) <= 200
    and char_length(referrer) <= 500
  );

drop policy if exists site_visits_admin_select on public.site_visits;
create policy site_visits_admin_select
  on public.site_visits
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.admin_users au
      where au.user_id = (select auth.uid())
    )
  );

drop policy if exists site_visits_admin_delete on public.site_visits;
create policy site_visits_admin_delete
  on public.site_visits
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.admin_users au
      where au.user_id = (select auth.uid())
    )
  );

drop policy if exists product_clicks_public_insert on public.product_clicks;
create policy product_clicks_public_insert
  on public.product_clicks
  for insert
  to anon, authenticated
  with check (
    char_length(btrim(product_name)) > 0
    and char_length(product_name) <= 200
    and char_length(product_sku) <= 80
  );

drop policy if exists product_clicks_admin_select on public.product_clicks;
create policy product_clicks_admin_select
  on public.product_clicks
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.admin_users au
      where au.user_id = (select auth.uid())
    )
  );

drop policy if exists product_clicks_admin_delete on public.product_clicks;
create policy product_clicks_admin_delete
  on public.product_clicks
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.admin_users au
      where au.user_id = (select auth.uid())
    )
  );

-- Resumen de visitas (hoy, semana 7d, mes 30d, promedio diario y serie por día)
create or replace function public.get_analytics_summary(
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_tz text default 'America/Asuncion'
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_now_local timestamp;
  v_today_start timestamptz;
  v_week_start timestamptz;
  v_month_start timestamptz;
  v_range_start timestamptz;
  v_range_end timestamptz;
  v_first_visit timestamptz;
  v_days_in_range integer;
  v_visits_today bigint;
  v_visits_week bigint;
  v_visits_month bigint;
  v_visits_range bigint;
  v_clicks_range bigint;
  v_series_start date;
  v_series_end date;
  v_daily_series jsonb;
  v_devices jsonb;
begin
  if v_uid is null or not exists (
    select 1 from public.admin_users au where au.user_id = v_uid
  ) then
    raise exception 'No autorizado para consultar analítica.';
  end if;

  v_now_local := now() at time zone p_tz;
  v_today_start := date_trunc('day', v_now_local) at time zone p_tz;
  v_week_start := (date_trunc('day', v_now_local) - interval '6 days') at time zone p_tz;
  v_month_start := (date_trunc('day', v_now_local) - interval '29 days') at time zone p_tz;

  select count(*) into v_visits_today
  from public.site_visits
  where created_at >= v_today_start;

  select count(*) into v_visits_week
  from public.site_visits
  where created_at >= v_week_start;

  select count(*) into v_visits_month
  from public.site_visits
  where created_at >= v_month_start;

  if p_from is null then
    select least(
      coalesce((select min(created_at) from public.site_visits), v_today_start),
      coalesce((select min(created_at) from public.product_clicks), v_today_start)
    )
    into v_first_visit;
    v_range_start := coalesce(v_first_visit, v_today_start);
  else
    v_range_start := p_from;
  end if;

  v_range_end := coalesce(p_to, now());

  select count(*) into v_visits_range
  from public.site_visits
  where created_at >= v_range_start
    and created_at <= v_range_end;

  select count(*) into v_clicks_range
  from public.product_clicks
  where created_at >= v_range_start
    and created_at <= v_range_end;

  v_series_end := (v_range_end at time zone p_tz)::date;
  v_series_start := (v_range_start at time zone p_tz)::date;
  if v_series_start > v_series_end then
    v_series_start := v_series_end;
  end if;

  v_days_in_range := greatest(1, (v_series_end - v_series_start) + 1);

  -- Para la gráfica diaria mostramos como máximo los últimos 31 días del rango seleccionado
  if (v_series_end - v_series_start) > 30 then
    v_series_start := v_series_end - 30;
  end if;

  with days as (
    select generate_series(v_series_start::timestamp, v_series_end::timestamp, interval '1 day')::date as d
  ),
  v_agg as (
    select (created_at at time zone p_tz)::date as d, count(*)::bigint as cnt
    from public.site_visits
    where created_at >= (v_series_start::timestamp at time zone p_tz)
      and created_at <= v_range_end
    group by 1
  ),
  c_agg as (
    select (created_at at time zone p_tz)::date as d, count(*)::bigint as cnt
    from public.product_clicks
    where created_at >= (v_series_start::timestamp at time zone p_tz)
      and created_at <= v_range_end
    group by 1
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'date', to_char(days.d, 'YYYY-MM-DD'),
        'visits', coalesce(v_agg.cnt, 0),
        'clicks', coalesce(c_agg.cnt, 0)
      )
      order by days.d asc
    ),
    '[]'::jsonb
  )
  into v_daily_series
  from days
  left join v_agg on v_agg.d = days.d
  left join c_agg on c_agg.d = days.d;

  select jsonb_build_object(
    'mobile', count(*) filter (where device_type = 'mobile'),
    'tablet', count(*) filter (where device_type = 'tablet'),
    'desktop', count(*) filter (where device_type = 'desktop')
  )
  into v_devices
  from public.site_visits
  where created_at >= v_range_start
    and created_at <= v_range_end;

  return jsonb_build_object(
    'visits_today', v_visits_today,
    'visits_week', v_visits_week,
    'visits_month', v_visits_month,
    'visits_range', v_visits_range,
    'clicks_range', v_clicks_range,
    'days_in_range', v_days_in_range,
    'daily_avg_range', round(v_visits_range::numeric / v_days_in_range, 1),
    'daily_avg_month', round(v_visits_month::numeric / 30.0, 1),
    'devices', coalesce(v_devices, '{"mobile":0,"tablet":0,"desktop":0}'::jsonb),
    'daily_series', v_daily_series
  );
end;
$$;

revoke all on function public.get_analytics_summary(timestamptz, timestamptz, text) from public, anon;
grant execute on function public.get_analytics_summary(timestamptz, timestamptz, text) to authenticated;

-- Ranking de productos con más clics filtrable por fechas
create or replace function public.get_top_clicked_products(
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_limit integer default 25
)
returns table (
  product_key text,
  product_id uuid,
  product_name text,
  product_sku text,
  total_clicks bigint,
  view_clicks bigint,
  whatsapp_clicks bigint,
  cart_clicks bigint,
  featured_clicks bigint,
  last_click_at timestamptz
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not exists (
    select 1 from public.admin_users au where au.user_id = v_uid
  ) then
    raise exception 'No autorizado para consultar clics de productos.';
  end if;

  return query
  select
    coalesce(pc.product_id::text, pc.product_name) as product_key,
    pc.product_id as product_id,
    coalesce(max(p.name), max(pc.product_name)) as product_name,
    coalesce(max(p.sku), max(pc.product_sku)) as product_sku,
    count(*)::bigint as total_clicks,
    count(*) filter (where pc.click_type = 'view')::bigint as view_clicks,
    count(*) filter (where pc.click_type = 'whatsapp')::bigint as whatsapp_clicks,
    count(*) filter (where pc.click_type = 'cart')::bigint as cart_clicks,
    count(*) filter (where pc.click_type = 'featured')::bigint as featured_clicks,
    max(pc.created_at) as last_click_at
  from public.product_clicks pc
  left join public.products p on p.id = pc.product_id
  where (p_from is null or pc.created_at >= p_from)
    and (p_to is null or pc.created_at <= p_to)
  group by pc.product_id, coalesce(pc.product_id::text, pc.product_name)
  order by total_clicks desc, last_click_at desc
  limit greatest(1, least(coalesce(p_limit, 25), 100));
end;
$$;

revoke all on function public.get_top_clicked_products(timestamptz, timestamptz, integer) from public, anon;
grant execute on function public.get_top_clicked_products(timestamptz, timestamptz, integer) to authenticated;

-- Resetear datos de clics (o visitas/todo) para comenzar de cero tras lanzamiento
create or replace function public.reset_analytics(
  p_scope text default 'clicks'
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_deleted_clicks bigint := 0;
  v_deleted_visits bigint := 0;
begin
  if v_uid is null or not exists (
    select 1 from public.admin_users au where au.user_id = v_uid
  ) then
    raise exception 'No autorizado para reiniciar analítica.';
  end if;

  if p_scope not in ('clicks', 'visits', 'all') then
    raise exception 'Alcance inválido: %. Use clicks, visits o all.', p_scope;
  end if;

  if p_scope in ('clicks', 'all') then
    delete from public.product_clicks where true;
    get diagnostics v_deleted_clicks = row_count;
  end if;

  if p_scope in ('visits', 'all') then
    delete from public.site_visits where true;
    get diagnostics v_deleted_visits = row_count;
  end if;

  return jsonb_build_object(
    'scope', p_scope,
    'deleted_clicks', v_deleted_clicks,
    'deleted_visits', v_deleted_visits
  );
end;
$$;

revoke all on function public.reset_analytics(text) from public, anon;
grant execute on function public.reset_analytics(text) to authenticated;
