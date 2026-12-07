
import Image from 'next/image';
import AppHeader from '@/components/layout/AppHeader';
import BappCard from '@/components/bapp/BappCard';
import AdminBappTable, {
  type AdminBappRow,
} from '@/components/bapp/AdminBappTable';
import AdminBottomNav from '@/components/layout/AdminBottomNav';
import DocTypeToggle, {
  type DocType,
} from '@/components/layout/DocTypeToggle';
import type { BappStatus } from '@/types/bapp';

import '@/styles/pages/history.css';
import '@/styles/pages/admin.css';
import '@/styles/pages/admin-history.css';

interface AdminHistoryViewProps {
  type: DocType;
  status?: BappStatus;
  q: string;
  from: string;
  to: string;
  rows: AdminBappRow[];
  page: number;
  totalPages: number;
  totalRows: number;

  mekanikFilter?: {
    id: string;
    name: string;
  } | null;

  error?: string | null;
}

const PAGE_SIZE = 20;

const FILTERS: {
  label: string;
  value: BappStatus | undefined;
}[] = [
  {
    label: 'Semua',
    value: undefined,
  },
  {
    label: 'Draft',
    value: 'draft',
  },
  {
    label: 'Sign mekanik',
    value: 'signed_mekanik',
  },
  {
    label: 'Selesai',
    value: 'completed',
  },
];

interface HistoryFilters {
  type: DocType;
  status?: BappStatus;
  q?: string;
  from?: string;
  to?: string;
  mekanikId?: string;
  page?: number;
}

function buildHref({
  type,
  status,
  q,
  from,
  to,
  mekanikId,
  page,
}: HistoryFilters): string {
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

  if (page && page > 1) {
    search.set('page', String(page));
  }

  const qs = search.toString();

  return qs
    ? `/admin/history?${qs}`
    : '/admin/history';
}

function formatDate(
  value: string | null | undefined
): string {
  if (!value) return '-';

  return new Date(value).toLocaleDateString(
    'id-ID',
    {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Makassar',
    }
  );
}

export default function AdminHistoryView({
  type,
  status,
  q,
  from,
  to,
  rows,
  page,
  totalPages,
  totalRows,
  mekanikFilter,
  error,
}: AdminHistoryViewProps) {
  const label = type === 'mar' ? 'MAR' : 'BAPP';

  const dateLabel =
    type === 'mar'
      ? 'Tanggal pekerjaan'
      : 'Tanggal penyerahan';

  const detailBase =
    type === 'mar'
      ? '/admin/mar/'
      : '/admin/bapp/';

  const filters: HistoryFilters = {
    type,
    status,
    q,
    from,
    to,
    mekanikId: mekanikFilter?.id,
  };

  const start = (page - 1) * PAGE_SIZE;

  const firstRow =
    rows.length > 0
      ? start + 1
      : 0;

  const lastRow =
    rows.length > 0
      ? start + rows.length
      : 0;

  return (
    <div className="app-shell">
      <AppHeader>
        <h1 className="history__title">
          History {label}
        </h1>

        <div className="history__search">
          <button
            type="submit"
            form="admin-history-filter"
            className="history__search-btn"
            aria-label="Cari"
          >
            <SearchIcon />
          </button>

          <input
            form="admin-history-filter"
            className="history__search-input"
            type="text"
            name="q"
            defaultValue={q}
            aria-label="Cari dokumen"
            placeholder={
              type === 'mar'
                ? 'Cari WO, model, customer, mekanik'
                : 'Cari model, customer, mekanik'
            }
            maxLength={100}
          />
        </div>
      </AppHeader>

      <main className="history">
        <div className="history__inner">

          {/* Pilihan jenis dokumen */}

          <DocTypeToggle
            active={type}
            hrefFor={(t) =>
              buildHref({
                ...filters,
                type: t,
              })
            }
          />

          {/* Filter mekanik */}

          {mekanikFilter && (
            <div className="history__chip">
              <span>
                Mekanik: {mekanikFilter.name}
              </span>

              <a
                href={buildHref({
                  ...filters,
                  mekanikId: undefined,
                })}
                aria-label="Hapus filter mekanik"
              >
                &#10005;
              </a>
            </div>
          )}

          {/* Filter status dan Log Admin */}

          <div className="admin-history__toolbar">
            <div className="history__filters">
              {FILTERS.map((f) => {
                const isActive =
                  status === f.value;

                return (
                  <a
                    key={f.label}
                    href={buildHref({
                      ...filters,
                      status: f.value,
                    })}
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

            <a
              href="/admin/activity"
              className="admin-history__activity"
              aria-label="Riwayat tindakan admin"
              title="Riwayat tindakan admin"
            >
              <ActivityIcon />
              Log Admin
            </a>
          </div>

          {/* Filter rentang tanggal */}

          <form
            id="admin-history-filter"
            className="admin-history__filter"
            method="get"
            action="/admin/history"
          >
            {type === 'mar' && (
              <input
                type="hidden"
                name="type"
                value="mar"
              />
            )}

            {status && (
              <input
                type="hidden"
                name="status"
                value={status}
              />
            )}

            {mekanikFilter && (
              <input
                type="hidden"
                name="mekanik"
                value={mekanikFilter.id}
              />
            )}

            <p className="admin-history__filter-title">
              {dateLabel}
            </p>

            <div className="admin-history__dates">
              <div className="admin-history__field">
                <label htmlFor="date-from">
                  Dari tanggal
                </label>

                <input
                  id="date-from"
                  type="date"
                  name="from"
                  defaultValue={from}
                />
              </div>

              <div className="admin-history__field">
                <label htmlFor="date-to">
                  Sampai tanggal
                </label>

                <input
                  id="date-to"
                  type="date"
                  name="to"
                  defaultValue={to}
                />
              </div>
            </div>

            <div className="admin-history__actions">
              <a
                href={buildHref({ type })}
                className="admin-history__reset"
              >
                Reset
              </a>

              <button
                type="submit"
                className="admin-history__apply"
              >
                Terapkan
              </button>
            </div>
          </form>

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
              {error}
            </p>
          )}

          {/* Mobile dan tablet */}

          <div className="admin__list admin__list--cards">
            {rows.map((row) => (
              <BappCard
                key={row.id}
                bapp={row}
                kind={type}
                href={detailBase + row.id}
                by={[
                  row.mekanikName,

                  type === 'mar' && row.woNumber
                    ? `WO: ${row.woNumber}`
                    : '',

                  `${dateLabel}: ${formatDate(
                    row.workDate
                  )}`,

                  'Dibuat',
                ]
                  .filter(Boolean)
                  .join(' • ')}
              />
            ))}
          </div>

          {/* Desktop */}

          <AdminBappTable
            rows={rows}
            hrefBase={detailBase}
            dateLabel={dateLabel}
          />

          {!error && rows.length === 0 && (
            <p className="history__empty">
              Tidak ada {label} ditemukan
            </p>
          )}

          {/* Pagination selalu ditampilkan */}

          {!error && (
            <nav
              className="admin-pagination"
              aria-label="Navigasi halaman dokumen"
            >
              {page > 1 ? (
                <a
                  href={buildHref({
                    ...filters,
                    page: page - 1,
                  })}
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
                  href={buildHref({
                    ...filters,
                    page: page + 1,
                  })}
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
            width={250}
            height={89}
          />
        </div>
      </main>

      <AdminBottomNav active="history" />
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

function ActivityIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l3 2" />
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
