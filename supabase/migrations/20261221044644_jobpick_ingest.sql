-- One call publishes one complete source posting. No dynamic SQL or public RPC.
-- The caller supplies no checked date, publication flag, logo or personal records.
create function jobpick.ingest(payload jsonb) returns jsonb
language plpgsql security invoker set search_path = pg_catalog
as $fn$
declare
  src text := payload->>'source';
  sid text := payload->>'source_id';
  roles jsonb := payload->'positions';
  rec jobpick.postings%rowtype;
  rev integer := 1;
  item jsonb;
  k text;
  v jsonb;
  ids text[] := '{}';
  today date := (statement_timestamp() at time zone 'Asia/Seoul')::date;
  url_pattern constant text := '^https://([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}([/?#][^[:space:]\\]*)?$';
begin
  if jsonb_typeof(payload) is distinct from 'object' or
     jsonb_typeof(roles) is distinct from 'array' or jsonb_array_length(roles) = 0 then
    raise exception 'A non-empty positions array is required';
  end if;
  foreach k in array array['source','source_id','sector','company','original','url'] loop
    if jsonb_typeof(payload->k) is distinct from 'string' or (payload->>k) !~ '[^[:space:]]' then
      raise exception 'Missing posting field %', k;
    end if;
  end loop;
  if src !~ '^[a-z][a-z0-9_-]{0,49}$' or sid !~ '^[A-Za-z0-9._-]{1,100}$'
     or (payload->>'url') !~* url_pattern then
    raise exception 'Invalid source, source_id or URL';
  end if;

  -- Serialize this short write so even concurrent runs check other source IDs.
  lock table jobpick.postings in share row exclusive mode;
  select * into rec from jobpick.postings where source = src and source_id = sid;
  if found then
    if not rec.published or rec.company <> payload->>'company' or rec.sector <> payload->>'sector'
       or rec.url <> payload->>'url' then
      raise exception 'Source identity changed or unpublished, review manually';
    end if;
    if not (payload ? 'expected_revision') then
      return jsonb_build_object('status','exists','revision',rec.revision);
    end if;
    if payload->'expected_revision' is distinct from to_jsonb(rec.revision) then
      raise exception 'Stale revision';
    end if;
    if exists (
      select 1 from jobpick.positions j where j.source=src and j.source_id=sid
      and not exists (select 1 from jsonb_array_elements(roles) r where r->>'id'=j.id)
    ) then
      raise exception 'Correction would hide an existing position';
    end if;
    rev := rec.revision + 1;
    update jobpick.postings set original=payload->>'original', revision=rev, checked_on=today
      where source=src and source_id=sid;
  else
    if payload ? 'expected_revision' then
      raise exception 'Correction target not found';
    end if;
    if exists (select 1 from jobpick.postings p
      where rtrim(split_part(p.url,'#',1),'/')=rtrim(split_part(payload->>'url','#',1),'/')
      or (p.company=payload->>'company' and p.original=payload->>'original')) then
      raise exception 'Possible duplicate across sources, review manually';
    end if;
    insert into jobpick.postings(source,source_id,sector,company,original,url,checked_on,published)
    values (src,sid,payload->>'sector',payload->>'company',payload->>'original',payload->>'url',today,true);
  end if;

  for item in select * from jsonb_array_elements(roles) loop
    foreach k in array array['id','title','region','contract','career','work','required',
                              'preferred','review','exam'] loop
      if jsonb_typeof(item->k) is distinct from 'string' or (item->>k) !~ '[^[:space:]]' then
        raise exception 'Missing or invalid position field %', k;
      end if;
    end loop;
    if (item->>'id') = any(ids) or (item->>'id') !~ ('^'||src||'-') then
      raise exception 'Duplicate or mismatched position ID';
    end if;
    ids := array_append(ids,item->>'id');
    if jsonb_typeof(item->'rolling') is distinct from 'boolean'
      or (item->>'start') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$'
      or (item->>'close') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      or (item->>'time') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      or ((item->>'close') is null and not (item->>'rolling')::boolean)
      or (item->>'start')::timestamp >= (item->>'close')::date + (item->>'time')::time
      or (item->>'close')::date + coalesce((item->>'time')::time, time '23:59:59')
          <= statement_timestamp() at time zone 'Asia/Seoul' then
      raise exception 'Invalid, unconfirmed or expired deadline';
    end if;
    foreach k in array array['tags','docs','steps','schedule','evidence'] loop
      if jsonb_typeof(item->k) is distinct from 'array' then
        raise exception 'Array expected for %', k;
      end if;
      for v in select * from jsonb_array_elements(item->k) loop
        if k in ('schedule','evidence') then
          if jsonb_typeof(v) <> 'array' or jsonb_array_length(v) <> 2
             or jsonb_typeof(v->0) <> 'string' or jsonb_typeof(v->1) <> 'string'
             or (v->>0) !~ '[^[:space:]]' or (v->>1) !~ '[^[:space:]]'
             or (k='evidence' and (v->>1) !~* url_pattern) then
            raise exception 'Invalid pair in %', k;
          end if;
        elsif jsonb_typeof(v) <> 'string' or (v#>>'{}') !~ '[^[:space:]]' then
          raise exception 'Invalid text in %', k;
        end if;
      end loop;
    end loop;

    insert into jobpick.positions as j
      (id,source,source_id,title,region,contract,career,tags,starts_at,closes_on,closes_at,rolling)
    values (item->>'id',src,sid,item->>'title',item->>'region',item->>'contract',item->>'career',
      array(select jsonb_array_elements_text(item->'tags')), (item->>'start')::timestamp,
      (item->>'close')::date,(item->>'time')::time,(item->>'rolling')::boolean)
    on conflict (id) do update set title=excluded.title,region=excluded.region,contract=excluded.contract,
      career=excluded.career,tags=excluded.tags,starts_at=excluded.starts_at,closes_on=excluded.closes_on,
      closes_at=excluded.closes_at,rolling=excluded.rolling
    where j.source=excluded.source and j.source_id=excluded.source_id;
    if not found then
      raise exception 'Position ID belongs to another posting';
    end if;
    insert into jobpick.analyses
      (position_id,revision,work,required,preferred,review,exam,schedule,evidence,docs,steps)
    values (item->>'id',rev,item->>'work',item->>'required',item->>'preferred',item->>'review',
      item->>'exam',item->'schedule',item->'evidence',array(select jsonb_array_elements_text(item->'docs')),
      array(select jsonb_array_elements_text(item->'steps')));
  end loop;
  return jsonb_build_object('status',case when rev=1 then 'inserted' else 'updated' end,
                            'revision',rev,'ids',ids);
end
$fn$;

revoke all on function jobpick.ingest(jsonb) from public, anon, authenticated, service_role;
