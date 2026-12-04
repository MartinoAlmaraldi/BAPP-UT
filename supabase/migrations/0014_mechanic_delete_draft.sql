
-- Mengizinkan mekanik menghapus draft miliknya sendiri.
-- Dokumen yang sudah ditandatangani tidak dapat dihapus
-- melalui kebijakan ini.

grant delete on table public.bapp to authenticated;
grant delete on table public.mar to authenticated;

drop policy if exists "bapp_delete_own_draft"
on public.bapp;

create policy "bapp_delete_own_draft"
on public.bapp
for delete
to authenticated
using (
  mekanik_id = auth.uid()
  and status = 'draft'
  and exists (
    select 1
    from public.users u
    where u.id = auth.uid()
      and u.role = 'mekanik'
  )
);

drop policy if exists "mar_delete_own_draft"
on public.mar;

create policy "mar_delete_own_draft"
on public.mar
for delete
to authenticated
using (
  mekanik_id = auth.uid()
  and status = 'draft'
  and exists (
    select 1
    from public.users u
    where u.id = auth.uid()
      and u.role = 'mekanik'
  )
);
