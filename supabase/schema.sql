create extension if not exists "pgcrypto";

create table if not exists app_users (
  id text primary key,
  username text not null unique,
  email text not null unique,
  password text not null default '',
  full_name text not null,
  role text not null default 'admin',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

create table if not exists products (
  id text primary key,
  name text not null,
  sku text,
  description text not null default '',
  image_url text not null default '',
  price numeric(10,2) not null default 0,
  category text not null default 'Otros',
  stock integer not null default 0,
  active boolean not null default true
);

create table if not exists sales (
  id text primary key,
  note_number text not null unique,
  created_at timestamptz not null default now(),
  user_id text not null,
  user_name text not null,
  payment_method text not null,
  lines jsonb not null default '[]'::jsonb,
  subtotal numeric(10,2) not null default 0,
  discount numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  status text not null default 'active',
  void_reason text,
  payment_breakdown jsonb not null default '{"efectivo":0,"yape":0,"plin":0,"tarjeta":0}'::jsonb
);

create table if not exists cash_entries (
  id text primary key,
  type text not null default 'expense',
  created_at timestamptz not null default now(),
  amount numeric(10,2) not null default 0,
  description text not null default '',
  category text not null default 'General',
  user_id text not null default '',
  user_name text not null default '',
  receipt_url text not null default '',
  note text not null default '',
  updated_at timestamptz,
  updated_by_user_id text,
  updated_by_user_name text
);

create table if not exists purchases (
  id text primary key,
  created_at timestamptz not null default now(),
  product text not null,
  supplier text not null,
  quantity integer not null default 0,
  unit_price numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  receipt text,
  notes text
);

create table if not exists expense_categories (
  id text primary key,
  name text not null unique
);

create table if not exists expenses (
  id text primary key,
  created_at timestamptz not null default now(),
  category_id text not null references expense_categories(id) on delete restrict,
  category_name text not null,
  description text not null,
  amount numeric(10,2) not null default 0,
  cadence text not null,
  payment_method text not null,
  responsible text not null
);

create table if not exists business_settings (
  id text primary key default 'main',
  business_name text not null default 'Typica Cafe',
  logo_url text not null default '',
  address text not null default '',
  whatsapp text not null default '',
  ruc text not null default '',
  ticket_message text not null default 'Gracias por tu compra. Te esperamos pronto.',
  printer_name text not null default '',
  printer_width text not null default '80mm',
  primary_color text not null default '#2563eb',
  currency text not null default 'PEN',
  bluetooth_service_uuid text not null default '0000ffe0-0000-1000-8000-00805f9b34fb',
  bluetooth_characteristic_uuid text not null default '0000ffe1-0000-1000-8000-00805f9b34fb',
  note_prefix text not null default 'NV',
  dark_mode boolean not null default false,
  auto_print boolean not null default true
);

create index if not exists idx_sales_created_at on sales(created_at desc);
create index if not exists idx_cash_entries_created_at on cash_entries(created_at desc);
create index if not exists idx_purchases_created_at on purchases(created_at desc);
create index if not exists idx_expenses_created_at on expenses(created_at desc);

insert into business_settings (id)
values ('main')
on conflict (id) do nothing;

insert into expense_categories (id, name)
values
  ('cat-insumos', 'Insumos'),
  ('cat-servicios', 'Servicios'),
  ('cat-transporte', 'Transporte'),
  ('cat-limpieza', 'Limpieza')
on conflict (id) do nothing;

alter table app_users enable row level security;
alter table products enable row level security;
alter table sales enable row level security;
alter table cash_entries enable row level security;
alter table purchases enable row level security;
alter table expense_categories enable row level security;
alter table expenses enable row level security;
alter table business_settings enable row level security;

drop policy if exists "authenticated users full access app_users" on app_users;
drop policy if exists "authenticated users full access products" on products;
drop policy if exists "authenticated users full access sales" on sales;
drop policy if exists "authenticated users full access cash_entries" on cash_entries;
drop policy if exists "authenticated users full access purchases" on purchases;
drop policy if exists "authenticated users full access expense_categories" on expense_categories;
drop policy if exists "authenticated users full access expenses" on expenses;
drop policy if exists "authenticated users full access business_settings" on business_settings;

create policy "authenticated users full access app_users"
on app_users for all
using (auth.role() = 'authenticated')
with check (auth.role() = 'authenticated');

create policy "authenticated users full access products"
on products for all
using (auth.role() = 'authenticated')
with check (auth.role() = 'authenticated');

create policy "authenticated users full access sales"
on sales for all
using (auth.role() = 'authenticated')
with check (auth.role() = 'authenticated');

create policy "authenticated users full access cash_entries"
on cash_entries for all
using (auth.role() = 'authenticated')
with check (auth.role() = 'authenticated');

create policy "authenticated users full access purchases"
on purchases for all
using (auth.role() = 'authenticated')
with check (auth.role() = 'authenticated');

create policy "authenticated users full access expense_categories"
on expense_categories for all
using (auth.role() = 'authenticated')
with check (auth.role() = 'authenticated');

create policy "authenticated users full access expenses"
on expenses for all
using (auth.role() = 'authenticated')
with check (auth.role() = 'authenticated');

create policy "authenticated users full access business_settings"
on business_settings for all
using (auth.role() = 'authenticated')
with check (auth.role() = 'authenticated');
