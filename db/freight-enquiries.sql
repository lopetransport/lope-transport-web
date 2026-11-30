-- Apply in the intended Supabase project. No client-side insert grants.
create table if not exists public.freight_enquiries (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 pickup text not null, delivery text not null,
 capacity text not null check (capacity in ('1—4','5—12','14—28','34')),
 cargo text not null, date text, name text not null, company text not null,
 email text not null, phone text not null, consented_at timestamptz not null,
 status text not null default 'new'
);
alter table public.freight_enquiries enable row level security;
revoke all on public.freight_enquiries from anon, authenticated;
