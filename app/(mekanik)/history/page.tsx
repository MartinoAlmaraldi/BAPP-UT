
import Image from 'next/image';
import { createServerClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import AppHeader from '@/components/layout/AppHeader';
import BappCard from '@/components/bapp/BappCard';
import BottomNav from '@/components/layout/BottomNav';
import DocTypeToggle, {
  parseDocType,
  type DocType,
} from '@/components/layout/DocTypeToggle';
import type { BappStatus } from '@/types/bapp';

import '@/styles/pages/history.css';
import '@/styles/pages/admin-history.css';

interface HistoryPageProps {
  searchParams: Promise<{
    status?: string | string[];
    q?: string | string[];
    type?: string | string[];
    page?: string | string[];
  }>;
}

const PAGE_SIZE = 20;

const VALID_STATUS: BappStatus[] = [
  'draft',
  'signed_mekanik',
  'completed',
];

const FILTERS: {
  label: string;
  value: BappStatus | undefined;
}[] = [
  { label: 'Semua', value: undefined },
  { label: 'Draft', value: 'draft' },
  { label: 'Sign mekanik', value: 'signed_mekanik' },
  { label: 'Selesai', value: 'completed' },
];

function first(
  value: string | string[] | undefined
): string {
  return Array.isArray(value)
    ? (value[0] ?? '')
    : (value ?? '');
}

function parsePage(value: string): number {
  const n = Number(value);

  return Number.isSafeInteger(n) && n > 0
    ? Math.min(n, 100000)
    : 1;
}

function buildHref(
  status: BappStatus | undefined,
  q: string,
  type: DocType,
  page = 1
): string {
  const search = new URLSearchParams();

  if (type === 'mar') {
    search.set('type', 'mar');
  }

  if (status) {
    search.set('status', status);
  }

  if (q) {
    search.set('q', q);
  }

  if (page > 1) {
    search.set('page', String(page));
  }

  const qs = search.toString();

  return qs
    ? `/history?${qs}`
    : '/history';
}

export default async function HistoryPage({
  searchParams,
}: HistoryPageProps) {
  const params = await searchParams;

  const type = parseDocType(params.type);
  const label = type === 'mar' ? 'MAR' : 'BAPP';

  const supabase = await createServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Filter status

  const rawStatus = first(params.status);

  const status = VALID_STATUS.find(
    (s) => s === rawStatus
  );

  // Sanitasi input pencarian

  const q = first(params.q)
    .replace(/[%*,()"'\\]/g, ' ')
    .trim()
    .slice(0, 100);

  // Pagination

  const page = parsePage(first(params.page));

  const start = (page - 1) * PAGE_SIZE;
  const end = start + PAGE_SIZE - 1;

  // Ambil dokumen milik mekanik yang sedang login

  let query = supabase
    .from(type)
    .select(
      'id, unit_model, nama_customer, status, created_at',
      {
        count: 'exact',
      }
    )
    .eq('mekanik_id', user.id)
    .is('deleted_at', null)
    .order('created_at', {
      ascending: false,
    })
    .order('id', {
      ascending: false,
    });

  // Filter status dokumen

  if (status) {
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

  // Pencarian dokumen

  if (q) {
    query = query.or(
      `unit_model.ilike.%${q}%,nama_customer.ilike.%${q}%`
    );
  }

  // Batasi hasil query sesuai halaman aktif

  const {
    data: bappList,
    count,
    error,
  } = await query.range(start, end);

  const totalRows = count ?? 0;

  const totalPages = Math.max(
    1,
    Math.ceil(totalRows / PAGE_SIZE)
  );

  // Kembali ke halaman yang tersedia apabila
  // halaman aktif sudah tidak memiliki dokumen.

  if (
    page > 1 &&
    (
      (count !== null && page > totalPages) ||
      error?.code === 'PGRST103'
    )
  ) {
    redirect(
      buildHref(
        status,
        q,
        type,
        count === null ? 1 : totalPages
      )
    );
  }

  if (error) {
    console.error(
      'Gagal mengambil history mekanik:',
      error.message
    );
  }

  const documents = bappList ?? [];

  const firstRow =
    documents.length > 0
      ? start + 1
      : 0;

  const lastRow =
    documents.length > 0
      ? start + documents.length
      : 0;

  return (
    <div className="app-shell">
      <AppHeader>
        <h1 className="history__title">
          History {label}
        </h1>

        <form
          className="history__search"
          method="get"
          action="/history"
        >
          {status && (
            <input
              type="hidden"
              name="status"
              value={status}
            />
          )}

          {type === 'mar' && (
            <input
              type="hidden"
              name="type"
              value="mar"
            />
          )}

          <button
            type="submit"
            className="history__search-btn"
            aria-label="Cari"
          >
            <SearchIcon />
          </button>

          <input
            className="history__search-input"
            type="text"
            name="q"
            defaultValue={q}
            placeholder="Cari berdasarkan unit atau vendor"
            maxLength={100}
            aria-label="Cari dokumen"
          />
        </form>
      </AppHeader>

      <main className="history">
        <div className="history__inner">

          {/* Pilihan jenis dokumen */}

          <DocTypeToggle
            active={type}
            hrefFor={(t) =>
              buildHref(status, q, t)
            }
          />

          {/* Filter status */}

          <div className="history__filters">
            {FILTERS.map((f) => {
              const isActive =
                status === f.value;

              return (
                <a
                  key={f.label}
                  href={buildHref(
                    f.value,
                    q,
                    type
                  )}
                  className={
                    isActive
                      ? 'filter-pill filter-pill--active'
                      : 'filter-pill'
                  }
                >
                  {f.label}
                </a>
              );
            })}
          </div>

          {/* Informasi jumlah dokumen */}

          {!error && (
            <p className="admin-history__count">
              Menampilkan {firstRow}–{lastRow} dari{' '}
              {totalRows} dokumen {label}
            </p>
          )}

          {error && (
            <p
              className="admin-history__error"
              role="alert"
            >
              Gagal memuat dokumen.
              Silakan coba kembali.
            </p>
          )}

          {/* Daftar dokumen */}

          <div className="history__list">
            {documents.map((bapp) => (
              <BappCard
                key={bapp.id}
                bapp={bapp}
                kind={type}
                allowDeleteDraft
              />
            ))}
          </div>

          {!error && documents.length === 0 && (
            <p className="history__empty">
              Tidak ada {label} ditemukan
            </p>
          )}

          {/* Pagination */}

          {!error && (
            <nav
              className="admin-pagination"
              aria-label="Navigasi halaman dokumen"
            >
              {page > 1 ? (
                <a
                  href={buildHref(
                    status,
                    q,
                    type,
                    page - 1
                  )}
                  className="admin-pagination__button"
                  aria-label="Halaman sebelumnya"
                >
                  <ChevronLeft />
                  Sebelumnya
                </a>
              ) : (
                <span
                  className="admin-pagination__button admin-pagination__button--disabled"
                  aria-disabled="true"
                >
                  <ChevronLeft />
                  Sebelumnya
                </span>
              )}

              <span className="admin-pagination__info">
                {page} / {totalPages}
              </span>

              {page < totalPages ? (
                <a
                  href={buildHref(
                    status,
                    q,
                    type,
                    page + 1
                  )}
                  className="admin-pagination__button"
                  aria-label="Halaman berikutnya"
                >
                  Berikutnya
                  <ChevronRight />
                </a>
              ) : (
                <span
                  className="admin-pagination__button admin-pagination__button--disabled"
                  aria-disabled="true"
                >
                  Berikutnya
                  <ChevronRight />
                </span>
              )}
            </nav>
          )}
        </div>

        <div className="history__footer">
          <Image
            src="/moving-as-one.png"
            alt="Moving as one"
            width={190}
            height={56}
          />
        </div>
      </main>

      <BottomNav active="history" />
    </div>
  );
}

function SearchIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-4-4" />
    </svg>
  );
}

function ChevronLeft() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}

function ChevronRight() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}
