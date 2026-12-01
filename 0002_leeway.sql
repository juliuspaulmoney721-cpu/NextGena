create table if not exists profiles (
  user_id text primary key,
  display_name text not null default '',
  home_currency text not null default 'USD',
  plan text not null default 'free',
  tone text not null default 'calm',
  onboarded boolean not null default false,
  browser_notify boolean not null default false,
  streak integer not null default 0,
  last_checkin date,
  created_at timestamptz not null default now()
);

create table if not exists circles (
  id text primary key,
  name text not null,
  owner_id text not null,
  invite_code text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists circle_members (
  circle_id text not null references circles (id) on delete cascade,
  user_id text not null,
  role text not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);

create table if not exists leeways (
  id text primary key,
  user_id text not null,
  circle_id text references circles (id) on delete set null,
  title text not null,
  merchant text not null default '',
  kind text not null,
  amount_cents integer,
  currency text not null default 'USD',
  deadline date not null,
  notes text not null default '',
  steps text not null default '[]',
  draft text not null default '',
  worth_note text not null default '',
  status text not null default 'open',
  recovered_cents integer,
  recovered_at timestamptz,
  source_text text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists leeways_user_idx on leeways (user_id);
create index if not exists leeways_circle_idx on leeways (circle_id);
create index if not exists leeways_deadline_idx on leeways (deadline);

create table if not exists notifications (
  id text primary key,
  user_id text not null,
  leeway_id text,
  dedupe text not null,
  title text not null,
  body text not null,
  read boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe)
);

create index if not exists notifications_user_idx on notifications (user_id, created_at desc);

create table if not exists ai_usage (
  user_id text not null,
  day date not null,
  calls integer not null default 0,
  primary key (user_id, day)
);
