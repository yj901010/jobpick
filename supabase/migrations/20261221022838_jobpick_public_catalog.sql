-- Jobpick keeps personal data entirely in the browser.
create schema jobpick;
revoke all on schema jobpick from public, anon, authenticated;

create table jobpick.postings (
  source text not null check (btrim(source) <> ''),
  source_id text not null check (btrim(source_id) <> ''),
  sector text not null check (sector in ('public', 'private')),
  company text not null check (btrim(company) <> ''),
  logo text,
  original text not null check (btrim(original) <> ''),
  url text not null check (url ~ '^https?://[^[:space:]]+$'),
  checked_on date not null,
  revision integer not null default 1 check (revision > 0),
  published boolean not null default false,
  primary key (source, source_id)
);

-- A single posting may have several positions with different deadlines.
-- Dates and local times are Korean wall time. Unknown times remain null.
create table jobpick.positions (
  id text primary key check (id ~ '^[a-z][a-z0-9_-]{0,119}$' and id not in ('constructor','prototype')),
  source text not null,
  source_id text not null,
  title text not null check (btrim(title) <> ''),
  region text not null check (btrim(region) <> ''),
  contract text not null check (btrim(contract) <> ''),
  career text not null check (btrim(career) <> ''),
  tags text[] not null default '{}',
  starts_at timestamp(0) without time zone,
  closes_on date,
  closes_at time(0) without time zone,
  rolling boolean not null default false,
  foreign key (source, source_id) references jobpick.postings (source, source_id),
  check (not rolling or closes_on is null),
  check (closes_at is null or (closes_on is not null and closes_at < time '24:00'
    and extract(second from closes_at) = 0)),
  check (starts_at is null or closes_on is null or
    starts_at <= closes_on + coalesce(closes_at, time '23:59:59'))
);
create index positions_posting_idx on jobpick.positions (source, source_id);

create table jobpick.analyses (
  position_id text not null references jobpick.positions (id),
  revision integer not null check (revision > 0),
  work text,
  required text,
  preferred text,
  review text,
  exam text,
  schedule jsonb not null default '[]' check (jsonb_typeof(schedule) = 'array'),
  evidence jsonb not null default '[]' check (jsonb_typeof(evidence) = 'array'),
  docs text[] not null default '{}',
  steps text[] not null default '{}',
  primary key (position_id, revision)
);

alter table jobpick.postings enable row level security;
alter table jobpick.positions enable row level security;
alter table jobpick.analyses enable row level security;

create policy read_published_postings on jobpick.postings
  for select to anon using (published);

create policy read_published_positions on jobpick.positions
  for select to anon using (exists (
    select 1 from jobpick.postings p
    where p.source = positions.source and p.source_id = positions.source_id and p.published
  ));

create policy read_current_analyses on jobpick.analyses
  for select to anon using (exists (
    select 1 from jobpick.positions j
    join jobpick.postings p using (source, source_id)
    where j.id = analyses.position_id and p.published and p.revision = analyses.revision
  ));

-- Only this read model lives in the Data API's exposed schema.
create view public.jobpick_jobs with (security_invoker = true) as
select j.id, p.sector, p.company, p.logo, j.title, p.original, j.region, j.contract,
       j.career, j.tags, p.url, p.checked_on as "checkedOn",
       to_char(j.starts_at, 'YYYY-MM-DD"T"HH24:MI:SS') as "start",
       j.closes_on as "close", to_char(j.closes_at, 'HH24:MI') as "time", j.rolling,
       a.work, a.required, a.preferred, a.review, a.schedule, a.exam,
       a.docs, a.steps, a.evidence
from jobpick.positions j
join jobpick.postings p using (source, source_id)
join jobpick.analyses a on a.position_id = j.id and a.revision = p.revision
where p.published;

revoke all on jobpick.postings, jobpick.positions, jobpick.analyses, public.jobpick_jobs
  from public, anon, authenticated;
grant usage on schema jobpick to anon;
grant select on jobpick.postings, jobpick.positions, jobpick.analyses, public.jobpick_jobs to anon;
