-- سياسات Realtime لغرف اللعبة الجماعية (حضور + بث بين اللاعبين)
-- Realtime policies for the group quiz rooms (presence + broadcast).
--
-- شغّل هذا الملف مرة واحدة في:
-- Supabase Dashboard -> SQL Editor -> New query -> الصق الكل -> Run
--
-- Run once in: Supabase Dashboard -> SQL Editor -> New query -> paste -> Run.
--
-- ليه؟ المشاريع الجديدة في Supabase تفعّل Row Level Security على
-- realtime.messages افتراضياً. بدون سياسات، الخادم يرفض تسجيل حضور
-- اللاعبين وبثّ الرسائل (الضيوف خاصة)، فتفتح الغرفة لكن اللاعبين
-- لا يرون بعضهم أبداً. السياسات التالية تسمح بالقراءة/الكتابة على
-- رسائل Realtime فقط (لا تمس أي جدول بيانات آخر).
--
-- Why: new Supabase projects enable RLS on realtime.messages by default.
-- Without policies the server rejects presence joins and broadcast
-- messages (guests especially), so the room opens but players never see
-- each other. These policies allow Realtime messaging only; they do not
-- touch any data table.

alter table realtime.messages enable row level security;

drop policy if exists "hadarat rooms read" on realtime.messages;
create policy "hadarat rooms read"
  on realtime.messages for select
  to anon, authenticated
  using (true);

drop policy if exists "hadarat rooms write" on realtime.messages;
create policy "hadarat rooms write"
  on realtime.messages for insert
  to anon, authenticated
  with check (true);
