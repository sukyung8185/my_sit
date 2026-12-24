-- 설비 점검 기록을 저장할 표를 만드는 글입니다.
-- Supabase의 SQL Editor에 전체를 붙여 넣고 Run을 한 번만 누릅니다.
-- 누구나 읽기와 새로 쓰기만 할 수 있고, 고치기와 지우기는 할 수 없습니다.

-- 1. 표 만들기
create table public.machine_checks (
  id bigint generated always as identity primary key,                          -- 자동 번호
  created_at timestamptz not null default now(),                               -- 등록 시각
  check_date date not null,                                                    -- 점검 날짜
  machine_name text not null check (char_length(trim(machine_name)) between 1 and 50),  -- 설비 이름 (1~50자)
  status text not null check (status in ('정상', '이상')),                      -- 상태
  memo text not null default '' check (char_length(memo) <= 300)               -- 메모 (300자까지)
);

-- 2. 표에 자물쇠 걸기 (아래에서 허락한 일만 할 수 있습니다)
alter table public.machine_checks enable row level security;

-- 3. 누구나 읽기 허락
create policy "누구나 읽기"
  on public.machine_checks
  for select
  to anon, authenticated
  using (true);

-- 4. 누구나 새로 쓰기 허락
create policy "누구나 새로 쓰기"
  on public.machine_checks
  for insert
  to anon, authenticated
  with check (true);

-- 5. 사이트에서 이 표를 읽고 새로 쓸 수 있게 열어 주기
grant select, insert on public.machine_checks to anon, authenticated;
