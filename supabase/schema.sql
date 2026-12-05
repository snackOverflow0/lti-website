-- Luxury Travel Institute website tables. Run once in Supabase: SQL Editor > New query > paste > Run.
-- The website uses the service role key on the server only; row level security blocks the public anon key.
create extension if not exists pgcrypto;

create table if not exists site_reviews (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  invite_nonce text not null unique,          -- one review per invite link
  client_name text not null,
  client_email text,
  display_name text not null,
  trip text,
  travel_month text,
  rating smallint not null check (rating between 1 and 5),
  title text,
  body text not null,
  status text not null default 'pending' check (status in ('pending', 'published', 'hidden'))
);
create index if not exists site_reviews_status_idx on site_reviews (status, created_at desc);

create table if not exists site_review_invites (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  email text,
  trip text,
  nonce text not null unique
);

create table if not exists site_inquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  email text not null,
  phone text,
  voyage text,
  departure text,
  message text,
  page text
);

alter table site_reviews enable row level security;
alter table site_review_invites enable row level security;
alter table site_inquiries enable row level security;
