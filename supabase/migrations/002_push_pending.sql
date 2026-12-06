-- 002: 못 보낸 알림 다시 보내기 (packages/core)
-- 001_init.sql 다음에 실행한다.
--
-- 새 글을 알림 대상으로 정하면 push_pending = true 로 저장하고, Expo 발송이 끝나면 false 로 바꾼다(notified_at 과 함께).
-- Expo 서버 장애 등으로 발송이 통째로 실패하면 true 로 남아 있어서, 다음 수집(10분 뒤) 때 다시 보낸다(처음 본 지 24시간 안의 글만).
-- 처음 등록 때 저장만 한 글(baseline), 오래된 글, 제외 단어 글은 처음부터 false 라서 다시 보낼 일이 없다.

alter table public.posts add column if not exists push_pending boolean not null default false;

-- 남은 알림만 빨리 찾도록 true 인 행만 담는 작은 색인
create index if not exists posts_push_pending_idx on public.posts (first_seen_at) where push_pending;
