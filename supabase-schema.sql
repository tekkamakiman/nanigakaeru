-- 週間ランキング用テーブル。Supabase の SQL Editor に丸ごと貼って実行してください。
-- 対応する hero_key は js/data-heroes.js の id（カスタム主人公はランキング対象外）。

create table if not exists public.scores (
  id          bigint generated always as identity primary key,
  hero_key    text        not null,
  nickname    text        not null,
  time_ms     integer     not null,
  ops         integer     not null,
  week_start  date        not null default ((date_trunc('week', now() at time zone 'utc'))::date),
  created_at  timestamptz not null default now(),

  constraint scores_hero_key_chk check (hero_key in (
    'uragane','jumbo','kimitsu','expo','olympics','shoshika','kodomo','boei',
    'tokyo','yanai','son','gates','mhlw','kokka','musk'
  )),
  constraint scores_nickname_chk check (char_length(btrim(nickname)) between 1 and 16),
  -- 0.5秒未満・24時間超は不自然なので弾く（簡易的な不正対策）
  constraint scores_time_chk check (time_ms between 500 and 86400000),
  constraint scores_ops_chk  check (ops between 1 and 1000000)
);

create index if not exists scores_week_hero_time_idx
  on public.scores (week_start, hero_key, time_ms);

-- 週の開始（月曜 00:00 UTC ＝ 日本時間 月曜 9:00）と登録時刻はサーバー側で強制する。
-- クライアントが week_start / created_at を偽装して別の週に書き込むことを防ぐ。
create or replace function public.scores_force_server_fields()
returns trigger
language plpgsql
as $$
begin
  new.week_start := (date_trunc('week', now() at time zone 'utc'))::date;
  new.created_at := now();
  new.nickname   := btrim(new.nickname);
  return new;
end;
$$;

drop trigger if exists scores_force_server_fields_trg on public.scores;
create trigger scores_force_server_fields_trg
  before insert on public.scores
  for each row execute function public.scores_force_server_fields();

-- Row Level Security：誰でも読める／誰でも追加できる。更新・削除は一切できない。
alter table public.scores enable row level security;

drop policy if exists "scores are readable by everyone" on public.scores;
create policy "scores are readable by everyone"
  on public.scores for select
  to anon, authenticated
  using (true);

drop policy if exists "anyone can submit a score" on public.scores;
create policy "anyone can submit a score"
  on public.scores for insert
  to anon, authenticated
  with check (true);   -- 値の妥当性は上の check 制約とトリガーで担保

revoke all on public.scores from anon, authenticated;
grant select, insert on public.scores to anon, authenticated;

-- 注意：タイムはクライアントの自己申告で、リプレイ検証はしていません。
-- 本格的に不正対策をするなら、Edge Function で購入履歴を再生検証してから insert する構成にしてください。
-- 古い週のデータを消したい場合（任意・手動）:
--   delete from public.scores where week_start < (date_trunc('week', now() at time zone 'utc'))::date - 28;
