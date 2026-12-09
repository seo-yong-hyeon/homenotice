-- 10분 자동 수집 알람 (Supabase Cron)
-- Supabase 가 정해진 시각마다 운영자 웹(버셀)의 /api/cron/crawl 을 불러 수집을 시킨다.
-- 학교 홈페이지를 읽는 일은 운영자 웹이 하고, 여기서는 "지금 수집해" 하고 부르기만 한다.
--
-- ■ 실행 전에 할 일 (한 번만) — 운영자 웹을 버셀에 배포한 뒤
--   Supabase 화면 → SQL Editor 에서 아래 두 줄의 값을 바꿔 실행한다. (이 파일에는 실제 값을 적지 않는다: 커밋 금지)
--
--     select vault.create_secret('https://<버셀 주소>', 'homenotice_web_url');
--     select vault.create_secret('<버셀 환경변수 CRON_SECRET 과 같은 값>', 'homenotice_cron_secret');
--
--   값을 바꿔야 할 때는:
--     select vault.update_secret((select id from vault.secrets where name = 'homenotice_web_url'), 'https://<새 주소>');
--
-- ■ 그다음 이 파일 전체를 실행한다. 여러 번 실행해도 알람은 하나만 남는다.
--
-- ■ 왜 5분마다인가
--   한 번 부를 때 게시판을 최대 10개만 읽는다(버셀 무료 함수 60초 안에 끝나도록).
--   5분마다 부르면 10분에 20개까지 읽을 수 있다. 게시판마다 "10분 이상 간격" 규칙은
--   수집 로직(packages/core 의 pickDueBoards)이 지키므로, 자주 불러도 같은 학교를 10분 안에 두 번 읽지 않는다.
--   학교가 20곳을 넘으면 아래 '*/5' 를 '*/2' 처럼 줄이면 된다.
--
-- ■ 확인하기
--   select * from cron.job;                                               -- 알람이 있는지
--   select status, return_message, start_time from cron.job_run_details
--     order by start_time desc limit 10;                                  -- 알람이 울렸는지
--   select status_code, left(content, 300), created from net._http_response
--     order by created desc limit 10;                                     -- 운영자 웹이 뭐라고 답했는지 (6시간 보관)
--
-- ■ 멈추기:  select cron.unschedule('homenotice-crawl');

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'homenotice-crawl',
  '*/5 * * * *',
  $job$
  select net.http_get(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'homenotice_web_url') || '/api/cron/crawl',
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
