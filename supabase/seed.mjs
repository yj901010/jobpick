// Run with Node 24. This prints SQL only; it never connects to a database.
import { publicJobs } from '../src/publicJobs.ts'
import { privateJobs } from '../src/privateJobs.ts'
import { parseCatalog } from '../src/catalog.ts'

const jobs = parseCatalog(
  [...publicJobs, ...privateJobs].map((job) => ({
    ...job,
    checkedOn: '2026-12-21',
  })),
)
const json = JSON.stringify(jobs).replaceAll("'", "''")

// Only populate new postings so a second run cannot overwrite later edits.
console.log(`with seed as (
  select split_part(id, '-', 1) as source, split_part(id, '-', 2) as source_id, s.*
  from jsonb_to_recordset('${json}'::jsonb) as s(
    id text, sector text, company text, logo text, original text, url text, "checkedOn" date,
    title text, region text, contract text, career text, tags text[], "start" timestamp,
    "close" date, "time" time, rolling boolean, work text, required text, preferred text,
    review text, exam text, schedule jsonb, evidence jsonb, docs text[], steps text[]
  )
), inserted_postings as (
  insert into jobpick.postings
    (source, source_id, sector, company, logo, original, url, checked_on, published)
  select distinct source, source_id, sector, company, logo, original, url, "checkedOn", true
  from seed
  on conflict (source, source_id) do nothing
  returning source, source_id
), inserted_positions as (
  insert into jobpick.positions
    (id, source, source_id, title, region, contract, career, tags, starts_at, closes_on, closes_at, rolling)
  select id, source, source_id, title, region, contract, career, tags, "start", "close", "time", coalesce(rolling, false)
  from seed join inserted_postings using (source, source_id)
  returning id
)
insert into jobpick.analyses
  (position_id, revision, work, required, preferred, review, exam, schedule, evidence, docs, steps)
select id, 1, work, required, preferred, review, exam, schedule, coalesce(evidence, '[]'), docs, steps
from seed join inserted_positions using (id)
returning position_id;`)
