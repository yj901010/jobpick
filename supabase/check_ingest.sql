-- Run inside a disposable transaction. All rows below must be rolled back.
begin;
do $test$
declare
  pos jsonb := '{
   "id":"jobcheck-1-it","title":"Test","region":"서울","contract":"정규직",
   "career":"신입","start":"2099-01-01T00:00:00","close":"2099-01-02","time":"17:00",
   "rolling":false,"tags":["IT"],"work":"Test","required":"Test","preferred":"Test",
   "review":"Test","exam":"Test","schedule":[["01.02","접수 마감"]],
   "docs":["Test"],"steps":["Test"],"evidence":[["Example","https://example.org/demo"]]
  }';
  p jsonb := '{"source":"jobcheck","source_id":"1","sector":"public","company":"Example Demo",
               "original":"Example Demo","url":"https://example.org/jobcheck?id=1"}';
  bad jsonb;
  saved jsonb;
  result jsonb;
  rejected boolean;
begin
  if exists (select 1 from jobpick.postings where source='jobcheck') then raise exception 'fixture conflict'; end if;
  foreach bad in array array[
    '{"evidence":[["unsafe","javascript:alert(1)"]]}'::jsonb,
    '{"schedule":[["incomplete"]]}'::jsonb, '{"docs":[null]}'::jsonb,
    '{"start":"2099-01-02T17:00:00"}'::jsonb, '{"time":"24:00"}'::jsonb,
    '{"close":"2000-01-01","start":null}'::jsonb, '{"review":""}'::jsonb,
    '{"id":"constructor"}'::jsonb, '{"close":null,"time":null}'::jsonb
  ] loop
    rejected := false;
    begin
      perform jobpick.ingest(p || jsonb_build_object('positions',jsonb_build_array(pos || bad)));
    exception when others then rejected := true;
    end;
    if not rejected or exists(select 1 from jobpick.postings where source='jobcheck') then
      raise exception 'Invalid row published: %', bad;
    end if;
  end loop;
  saved := p || jsonb_build_object('positions',jsonb_build_array(
    pos, pos || '{"id":"jobcheck-1-web","start":null,"close":null,"time":null,"rolling":true}'::jsonb));
  result := jobpick.ingest(saved);
  if result->>'status' <> 'inserted' or (select count(*) from public.jobpick_jobs where id like 'jobcheck-%') <> 2 then
    raise exception 'Missing public positions';
  end if;
  if jobpick.ingest(saved)->>'status' <> 'exists' then raise exception 'Not idempotent'; end if;
  foreach bad in array array[
    saved || '{"source_id":"2"}'::jsonb,
    saved || '{"expected_revision":2}'::jsonb,
    (saved #- '{positions,1}') || '{"expected_revision":1}'::jsonb
  ] loop
    rejected := false;
    begin
      perform jobpick.ingest(bad);
    exception when others then rejected := true;
    end;
    if not rejected then raise exception 'Conflict should have been rejected'; end if;
  end loop;
  result := jobpick.ingest(jsonb_set(saved,'{positions,0,time}','"18:00"') || '{"expected_revision":1}'::jsonb);
  if result->>'status' <> 'updated' or result->>'revision'<>'2'
    or (select count(*) from public.jobpick_jobs where id like 'jobcheck-%') <> 2
    or (select count(*) from jobpick.analyses where position_id like 'jobcheck-%') <> 4
    or (select "time" from public.jobpick_jobs where id='jobcheck-1-it') <> '18:00'
    or has_function_privilege('anon','jobpick.ingest(jsonb)','EXECUTE')
    or has_function_privilege('authenticated','jobpick.ingest(jsonb)','EXECUTE') then
    raise exception 'Revision or permission test failed';
  end if;
end
$test$;
set local role anon;
select id, "time", rolling, "checkedOn" from public.jobpick_jobs where id like 'jobcheck-%' order by id;
rollback;
