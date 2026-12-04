
import { createServerClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import AdminHistoryView from '@/components/bapp/AdminHistoryView';
import type { AdminBappRow } from '@/components/bapp/AdminBappTable';
import { parseDocType } from '@/components/layout/DocTypeToggle';
import type { BappStatus } from '@/types/bapp';

interface AdminHistoryPageProps {
  searchParams: Promise<{
    status?: string | string[];
    q?: string | string[];
    mekanik?: string | string[];
    type?: string | string[];
    from?: string | string[];
    to?: string | string[];
    page?: string | string[];
  }>;
}

interface HistoryDocument {
  id: string;
  unit_model: string | null;
  nama_customer: string | null;
  status: string;
  created_at: string;
  mekanik_id: string | null;
  work_date: string | null;
  wo_number?: string | null;
  owner: { name: string } | { name: string }[] | null;
}

const VALID_STATUS: BappStatus[] = [
  'draft',
  'signed_mekanik',
  'completed',
];

const PAGE_SIZE = 20;

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function first(
  value: string | string[] | undefined
): string {
  return Array.isArray(value)
    ? (value[0] ?? '')
    : (value ?? '');
}

function validDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return '';
  }

  const date = new Date(value + 'T00:00:00Z');

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toISOString().slice(0, 10) === value
    ? value
    : '';
}

function parsePage(value: string): number {
  const n = Number(value);

  return Number.isSafeInteger(n) && n > 0
    ? Math.min(n, 100000)
    : 1;
}

export default async function AdminHistoryPage({
  searchParams,
}: AdminHistoryPageProps) {
  const params = await searchParams;

  const type = parseDocType(params.type);
  const supabase = await createServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profile?.role !== 'admin') {
    redirect('/history');
  }

  // Filter status
  const rawStatus = first(params.status);

  const status = VALID_STATUS.find(
    (s) => s === rawStatus
  );

  // Sanitasi karakter khusus PostgREST
  const q = first(params.q)
    .replace(/[%*,()"'\\]/g, ' ')
    .trim()
    .slice(0, 100);

  // Filter rentang tanggal
  const from = validDate(first(params.from));
  const to = validDate(first(params.to));

  const dateError =
    from && to && from > to
      ? 'Tanggal awal tidak boleh melebihi tanggal akhir.'
      : null;

  // Pagination
  const page = parsePage(first(params.page));

  const start = (page - 1) * PAGE_SIZE;
  const end = start + PAGE_SIZE - 1;

  // Filter mekanik
  const rawMekanik = first(params.mekanik);

  const mekanikId = UUID.test(rawMekanik)
    ? rawMekanik
    : '';

  let mekanikFilter: {
    id: string;
    name: string;
  } | null = null;

  if (mekanikId) {
    const { data: mekanik } = await supabase
      .from('users')
      .select('id, name')
      .eq('id', mekanikId)
      .maybeSingle();

    mekanikFilter = {
      id: mekanikId,
      name: mekanik?.name ?? 'Mekanik',
    };
  }

  // Tanggal yang digunakan mengikuti jenis dokumen.
  const dateColumn =
    type === 'mar'
      ? 'tanggal'
      : 'tanggal_penyerahan';

  // WO hanya tersedia pada MAR.
  const columns =
    type === 'mar'
      ? 'id, unit_model, nama_customer, status, created_at, mekanik_id, work_date:tanggal, wo_number, owner:users(name), matched_mechanic:users()'
      : 'id, unit_model, nama_customer, status, created_at, mekanik_id, work_date:tanggal_penyerahan, owner:users(name), matched_mechanic:users()';

  let query = supabase
    .from(type)
    .select(columns, {
      count: 'exact',
    })
    .is('deleted_at', null)
    .order('created_at', {
      ascending: false,
    })
    .order('id', {
      ascending: false,
    });

  // Filter status dokumen
  if (status) {
    // Kompatibilitas BAPP lama yang masih
    // menggunakan status reviewed.
    if (
      type === 'bapp' &&
      status === 'completed'
    ) {
      query = query.in('status', [
        'completed',
        'reviewed',
      ]);
    } else {
      query = query.eq('status', status);
    }
  }

  // Filter berdasarkan mekanik
  if (mekanikId) {
    query = query.eq(
      'mekanik_id',
      mekanikId
    );
  }

  // Filter tanggal pekerjaan/penyerahan
  if (from) {
    query = query.gte(dateColumn, from);
  }

  if (to) {
    query = query.lte(dateColumn, to);
  }

  // Pencarian dokumen
  if (q) {
    const conditions = [
      `unit_model.ilike.%${q}%`,
      `nama_customer.ilike.%${q}%`,
      'matched_mechanic.not.is.null',
    ];

    // Hanya MAR yang memiliki kolom WO.
    if (type === 'mar') {
      conditions.push(
        `wo_number.ilike.%${q}%`
      );
    }

    query = query
      .ilike(
        'matched_mechanic.name',
        `%${q}%`
      )
      .or(conditions.join(','));
  }

  // Jangan jalankan query jika tanggal tidak valid.
  if (dateError) {
    return (
      <AdminHistoryView
        type={type}
        status={status}
        q={q}
        from={from}
        to={to}
        rows={[]}
        page={1}
        totalPages={1}
        totalRows={0}
        mekanikFilter={mekanikFilter}
        error={dateError}
      />
    );
  }

  const {
    data: documents,
    count,
    error,
  } = await query.range(start, end);

  const totalRows = count ?? 0;

  const totalPages = Math.max(
    1,
    Math.ceil(totalRows / PAGE_SIZE)
  );

  // Jika halaman tidak lagi tersedia, misalnya
  // karena dokumen terakhir telah dihapus.
  if (
    page > 1 &&
    (
      (count !== null && page > totalPages) ||
      error?.code === 'PGRST103'
    )
  ) {
    const search = new URLSearchParams();

    if (type === 'mar') {
      search.set('type', 'mar');
    }

    if (status) search.set('status', status);
    if (q) search.set('q', q);
    if (from) search.set('from', from);
    if (to) search.set('to', to);

    if (mekanikId) {
      search.set('mekanik', mekanikId);
    }

    search.set(
      'page',
      String(count === null ? 1 : totalPages)
    );

    redirect(
      '/admin/history?' + search.toString()
    );
  }

  if (error) {
    console.error(
      'Gagal mengambil history admin:',
      error.message
    );
  }

  const result = (
    documents ?? []
  ) as unknown as HistoryDocument[];

  const rows: AdminBappRow[] = result.map(
    (doc) => {
      const owner = Array.isArray(doc.owner)
        ? doc.owner[0]
        : doc.owner;

      return {
        id: doc.id,
        unit_model: doc.unit_model,
        nama_customer: doc.nama_customer,

        status:
          doc.status === 'reviewed'
            ? 'completed'
            : doc.status,

        created_at: doc.created_at,
        workDate: doc.work_date,
        woNumber: doc.wo_number ?? null,

        mekanikName:
          owner?.name ?? 'Mekanik',
      };
    }
  );

  return (
    <AdminHistoryView
      type={type}
      status={status}
      q={q}
      from={from}
      to={to}
      rows={rows}
      page={page}
      totalPages={totalPages}
      totalRows={totalRows}
      mekanikFilter={mekanikFilter}
      error={
        error
          ? 'Gagal memuat dokumen. Silakan coba kembali.'
          : null
      }
    />
  );
}
