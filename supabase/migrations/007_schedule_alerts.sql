-- 007: 학사일정 자동 알림
-- 001~006 다음에 실행한다. 여러 번 실행해도 괜찮다.
--
-- 매일 저녁(한국 시간 18~21시) 학교마다 한 번, 나이스 학사일정을 보고
--   "내일 학교 안 가요 / 겨울방학 시작 / 개학 / 1회고사 시작" 같은 알림과
--   "방학식 1월 5일 → 1월 6일" 같은 일정 변경 알림을 보낸다. (apps/web/lib/schedule-alerts.js)
--
-- 개인정보 없음: 기기에는 "학사일정 알림 켬/끔" 하나만 더 저장한다.
-- 004_cron.sql 에서 넣은 Vault 값(homenotice_web_url, homenotice_cron_secret)을 그대로 쓴다.

-- 1) 기기별 학사일정 알림 켬/끔 (앱 설정, 기본은 켬) ------------------------------
alter table public.devices add column if not exists schedule_alerts boolean not null default true;

-- 2) 학교별로 오늘 처리했는지 (하루 한 번만 보내기) ---------------------------------
create table if not exists public.schedule_alert_runs (
  school_id  uuid not null references public.schools(id) on delete cascade,
  run_date   date not null,                 -- 한국 날짜
  result     jsonb,                         -- 보낸 내용 요약(확인용)
  created_at timestamptz not null default now(),
  primary key (school_id, run_date)
);

-- 3) 학교별 마지막으로 받은 학사일정 (어제와 비교해 바뀐 것 찾기) ------------------
create table if not exists public.school_schedules (
  school_id  uuid primary key references public.schools(id) on delete cascade,
  events     jsonb not null,                -- [{ name, start, end }]
  fetched_on date not null,
  updated_at timestamptz not null default now()
);

alter table public.schedule_alert_runs enable row level security;
alter table public.school_schedules   enable row level security;
-- 정책이 없으므로 앱(anon)은 접근 불가. 서버만 사용.
grant all on public.schedule_alert_runs, public.school_schedules to service_role;

-- 4) 저녁 알람: 한국 시간 18:00~20:50 에 10분마다 (Supabase Cron 은 UTC 기준 → 9~11시) -----
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'homenotice-schedule',
  '*/10 9-11 * * *',
  $job$
  select net.http_get(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'homenotice_web_url') || '/api/cron/schedule',
    headers := jsonb_build_object(
      'Authorization',
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'homenotice_cron_secret')
    ),
    timeout_milliseconds := 60000
  )
  where exists (select 1 from vault.decrypted_secrets where name = 'homenotice_web_url')
    and exists (select 1 from vault.decrypted_secrets where name = 'homenotice_cron_secret');
  $job$
);

-- ■ 확인하기
--   select * from public.schedule_alert_runs order by created_at desc limit 10;   -- 학교별로 무엇을 보냈는지
--   select school_id, fetched_on, jsonb_array_length(events) from public.school_schedules;
-- ■ 멈추기:  select cron.unschedule('homenotice-schedule');
