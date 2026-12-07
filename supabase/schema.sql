-- ════════════════════════════════════════════════════════════
-- INFINITY NIGHT — Supabase schema
-- รันใน Supabase Dashboard → SQL Editor (เจ้าของโปรเจกต์เท่านั้น)
-- ทุกคำสั่งเป็นแบบเพิ่มของใหม่ ไม่ลบตาราง/ข้อมูลเดิม
-- ════════════════════════════════════════════════════════════

-- ── STEP 0: ตรวจของเดิมก่อน (รันแยก เก็บผลไว้ดู) ──
-- select column_name, data_type, is_nullable, column_default
-- from information_schema.columns
-- where table_schema = 'public' and table_name = 'applications'
-- order by ordinal_position;
--
-- select conname, pg_get_constraintdef(oid) as definition
-- from pg_constraint where conrelid = 'public.applications'::regclass;
--
-- select status, count(*) from public.applications group by status;
--
-- select policyname, cmd, roles, qual, with_check
-- from pg_policies where schemaname = 'public' and tablename = 'applications';
--
-- select relrowsecurity from pg_class where oid = 'public.applications'::regclass;

-- ── STEP 1: เพิ่มคอลัมน์ที่ยังไม่มี (ไม่แตะข้อมูลเดิม) ──
alter table public.applications
  add column if not exists role         text,
  add column if not exists name         text,
  add column if not exists email        text,
  add column if not exists discord      text,
  add column if not exists experience   text,
  add column if not exists user_id      uuid references auth.users(id) on delete set null,
  add column if not exists interview_at timestamptz,
  add column if not exists admin_note   text,
  add column if not exists reviewed_at  timestamptz;

update public.applications set role = 'player' where role is null;
alter table public.applications alter column role set default 'player';
alter table public.applications alter column role set not null;

-- ปลด NOT NULL ของช่องที่ฟอร์มไม่ได้บังคับ (ข้อมูลเดิมไม่หาย)
-- ใบสมัครผู้เล่นไม่มี character_name / reason, ใบสมัครแอดมินไม่มี age
alter table public.applications alter column character_name drop not null;
alter table public.applications alter column reason drop not null;
alter table public.applications alter column age drop not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'applications_role_check'
  ) then
    alter table public.applications
      add constraint applications_role_check check (role in ('player', 'admin'));
  end if;
end $$;

create index if not exists applications_user_id_idx on public.applications (user_id);
create index if not exists applications_status_idx on public.applications (status);

-- กันส่งใบสมัครซ้ำ: 1 บัญชีต่อ 1 บทบาท
create unique index if not exists applications_user_role_uniq
  on public.applications (user_id, role)
  where user_id is not null;

-- ── STEP 2: ตรวจสิทธิ์แอดมินจาก JWT (ไม่สร้างตารางซ้ำ) ──
create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
$$;

-- ── STEP 3: เปิด RLS + policies ──
alter table public.applications enable row level security;

-- ⚠️ ถ้า STEP 0 พบ policy เดิมที่เปิดกว้าง (เช่น USING (true)) ให้ drop ก่อน:
-- drop policy "ชื่อ policy เดิม" on public.applications;

drop policy if exists applications_insert_own on public.applications;
create policy applications_insert_own on public.applications
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and status = 'pending'
    and lower(email) = lower(auth.jwt() ->> 'email')
  );

drop policy if exists applications_select_own_or_admin on public.applications;
create policy applications_select_own_or_admin on public.applications
  for select to authenticated
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists applications_update_admin on public.applications;
create policy applications_update_admin on public.applications
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

revoke select, insert, update, delete on public.applications from anon;
grant select, insert, update on public.applications to authenticated;

-- ── STEP 4: ตั้งแอดมินคนแรก ──
-- สมัครบัญชีแอดมินผ่านหน้าเว็บ + ยืนยันอีเมลก่อน แล้วแก้ email ด้านล่างและรัน
-- หลังรันให้ sign out / sign in ใหม่ เพื่อให้ JWT มี role=admin
--
-- update auth.users
-- set raw_app_meta_data =
--   coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
-- where email = 'admin@example.com';
