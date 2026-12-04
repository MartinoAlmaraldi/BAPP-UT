begin;

-- =====================================================
-- 1. SOFT DELETE
-- =====================================================

alter table public.bapp
add column if not exists deleted_at timestamptz;

alter table public.mar
add column if not exists deleted_at timestamptz;


-- =====================================================
-- 2. RIWAYAT TINDAKAN ADMIN
-- =====================================================

create table if not exists public.admin_activity_logs (
    id uuid primary key default gen_random_uuid(),

    admin_id uuid not null,
    admin_name text not null,

    action text not null
        check (action in ('delete')),

    document_type text not null
        check (document_type in ('bapp', 'mar')),

    document_id uuid not null,
    document_status text not null,

    mekanik_id uuid,
    mekanik_name text,

    unit_model text,
    nama_customer text,
    wo_number text,

    created_at timestamptz not null default now()
);

create index if not exists idx_admin_activity_created_at
on public.admin_activity_logs (created_at desc);

create index if not exists idx_bapp_active_date
on public.bapp (tanggal_penyerahan)
where deleted_at is null;

create index if not exists idx_mar_active_date
on public.mar (tanggal)
where deleted_at is null;


-- =====================================================
-- 3. RLS RIWAYAT TINDAKAN ADMIN
-- =====================================================

alter table public.admin_activity_logs
enable row level security;

revoke all on public.admin_activity_logs
from public, anon, authenticated;

grant select on public.admin_activity_logs
to authenticated;

drop policy if exists "admin_activity_select"
on public.admin_activity_logs;

create policy "admin_activity_select"
on public.admin_activity_logs
for select
to authenticated
using (
    public.is_admin(auth.uid())
);


-- =====================================================
-- 4. SEMBUNYIKAN DOKUMEN YANG DIHAPUS
-- =====================================================

drop policy if exists "bapp_active_only"
on public.bapp;

create policy "bapp_active_only"
on public.bapp
as restrictive
for all
to authenticated
using (
    deleted_at is null
)
with check (
    deleted_at is null
);

drop policy if exists "mar_active_only"
on public.mar;

create policy "mar_active_only"
on public.mar
as restrictive
for all
to authenticated
using (
    deleted_at is null
)
with check (
    deleted_at is null
);


-- =====================================================
-- 5. SEMBUNYIKAN RINCIAN DOKUMEN YANG DIHAPUS
-- =====================================================

drop policy if exists "bapp_job_desc_active_parent"
on public.bapp_job_desc;

create policy "bapp_job_desc_active_parent"
on public.bapp_job_desc
as restrictive
for all
to authenticated
using (
    exists (
        select 1
        from public.bapp b
        where b.id = bapp_job_desc.bapp_id
          and b.deleted_at is null
    )
)
with check (
    exists (
        select 1
        from public.bapp b
        where b.id = bapp_job_desc.bapp_id
          and b.deleted_at is null
    )
);

drop policy if exists "mar_rows_active_parent"
on public.mar_rows;

create policy "mar_rows_active_parent"
on public.mar_rows
as restrictive
for all
to authenticated
using (
    exists (
        select 1
        from public.mar m
        where m.id = mar_rows.mar_id
          and m.deleted_at is null
    )
)
with check (
    exists (
        select 1
        from public.mar m
        where m.id = mar_rows.mar_id
          and m.deleted_at is null
    )
);


-- =====================================================
-- 6. CEGAH BAPP YANG SUDAH SIGN KEMBALI KE DRAFT
-- =====================================================

create or replace function public.prevent_bapp_return_to_draft()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if old.status <> 'draft'
       and new.status = 'draft' then

        raise exception
            'BAPP yang sudah ditandatangani tidak dapat kembali menjadi draft';
    end if;

    return new;
end;
$$;

drop trigger if exists trg_bapp_prevent_return_to_draft
on public.bapp;

create trigger trg_bapp_prevent_return_to_draft
before update of status on public.bapp
for each row
execute function public.prevent_bapp_return_to_draft();


-- =====================================================
-- 7. RPC PENGHAPUSAN DOKUMEN OLEH ADMIN
-- =====================================================

create or replace function public.admin_delete_document(
    p_document_type text,
    p_document_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_admin_id uuid;
    v_admin_name text;
    v_mekanik_name text;
    v_document record;
begin

    -- Ambil identitas pengguna yang sedang login
    v_admin_id := auth.uid();

    if v_admin_id is null then
        raise exception 'Pengguna belum login';
    end if;

    -- Pastikan pengguna benar-benar admin
    select u.name
    into v_admin_name
    from public.users u
    where u.id = v_admin_id
      and u.role = 'admin';

    if not found then
        raise exception 'Akses hanya untuk admin';
    end if;


    -- Soft delete berdasarkan jenis dokumen
    if p_document_type = 'bapp' then

        update public.bapp as b
        set deleted_at = now()
        where b.id = p_document_id
          and b.deleted_at is null

        returning
            b.id,
            b.status,
            b.mekanik_id,
            b.unit_model,
            b.nama_customer,
            null::text as wo_number

        into v_document;

    elsif p_document_type = 'mar' then

        update public.mar as m
        set deleted_at = now()
        where m.id = p_document_id
          and m.deleted_at is null

        returning
            m.id,
            m.status,
            m.mekanik_id,
            m.unit_model,
            m.nama_customer,
            m.wo_number

        into v_document;

    else

        raise exception 'Jenis dokumen tidak valid';

    end if;


    -- Pastikan dokumen ditemukan dan berhasil dihapus
    if not found then
        raise exception
            'Dokumen tidak ditemukan atau sudah dihapus';
    end if;


    -- Ambil nama mekanik pembuat dokumen
    select u.name
    into v_mekanik_name
    from public.users u
    where u.id = v_document.mekanik_id;


    -- Catat tindakan admin
    insert into public.admin_activity_logs (
        admin_id,
        admin_name,
        action,
        document_type,
        document_id,
        document_status,
        mekanik_id,
        mekanik_name,
        unit_model,
        nama_customer,
        wo_number
    )
    values (
        v_admin_id,
        v_admin_name,
        'delete',
        p_document_type,
        v_document.id,
        v_document.status,
        v_document.mekanik_id,
        v_mekanik_name,
        v_document.unit_model,
        v_document.nama_customer,
        v_document.wo_number
    );

end;
$$;


-- =====================================================
-- 8. BATASI AKSES RPC
-- =====================================================

revoke all
on function public.admin_delete_document(text, uuid)
from public, anon, authenticated;

grant execute
on function public.admin_delete_document(text, uuid)
to authenticated;

commit;