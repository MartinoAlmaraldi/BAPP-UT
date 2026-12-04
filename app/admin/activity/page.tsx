
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { createServerClient } from '@/lib/supabase/server';
import SubPageHeader from '@/components/profile/SubPageHeader';
import AdminBottomNav from '@/components/layout/AdminBottomNav';
import StatusBadge from '@/components/bapp/StatusBadge';

import '@/styles/pages/admin.css';
import '@/styles/pages/admin-mekanik.css';
import '@/styles/pages/admin-history.css';

interface AdminActivityPageProps {
  searchParams: Promise<{
    page?: string | string[];
  }>;
}

interface ActivityLog {
  id: string;
  admin_id: string;
  admin_name: string;
  action: string;
  document_type: 'bapp' | 'mar';
  document_id: string;
  document_status: string;
  mekanik_id: string | null;
  mekanik_name: string | null;
  unit_model: string | null;
  nama_customer: string | null;
  wo_number: string | null;
  created_at: string;
}

const PAGE_SIZE = 20;

function parsePage(
  value: string | string[] | undefined
): number {
  const raw = Array.isArray(value)
    ? value[0]
    : value;

  const n = Number(raw ?? '1');

  return Number.isSafeInteger(n) && n > 0
    ? Math.min(n, 100000)
    : 1;
}

function buildHref(page: number): string {
  return page > 1
    ? `/admin/activity?page=${page}`
    : '/admin/activity';
}

function formatDate(value: string): string {
  return new Date(value).toLocaleString(
    'id-ID',
    {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Makassar',
      hour12: false,
    }
  ) + ' WITA';
}

export default async function AdminActivityPage({
  searchParams,
}: AdminActivityPageProps) {
  const params = await searchParams;
  const page = parsePage(params.page);

  const supabase = await createServerClient();

  // Pemeriksaan autentikasi

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Pemeriksaan hak akses admin

  const { data: profile } = await supabase
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profile?.role !== 'admin') {
    redirect('/dashboard');
  }

  // Pagination

  const start = (page - 1) * PAGE_SIZE;
  const end = start + PAGE_SIZE - 1;

  const {
    data,
    count,
    error,
  } = await supabase
    .from('admin_activity_logs')
    .select(
      'id, admin_id, admin_name, action, document_type, document_id, document_status, mekanik_id, mekanik_name, unit_model, nama_customer, wo_number, created_at',
      {
        count: 'exact',
      }
    )
    .order('created_at', {
      ascending: false,
    })
    .order('id', {
      ascending: false,
    })
    .range(start, end);

  const totalRows = count ?? 0;

  const totalPages = Math.max(
    1,
    Math.ceil(totalRows / PAGE_SIZE)
  );

  // Jika halaman tidak tersedia

  if (
    page > 1 &&
    (
      (count !== null && page > totalPages) ||
      error?.code === 'PGRST103'
    )
  ) {
    redirect(
      buildHref(
        count === null ? 1 : totalPages
      )
    );
  }

  if (error) {
    console.error(
      'Gagal mengambil riwayat tindakan admin:',
      error.message
    );
  }

  const logs = (data ?? []) as ActivityLog[];

  return (
    <div className="app-shell">
      <SubPageHeader
        title="Riwayat tindakan admin"
        backHref="/admin/history"
      />

      <main className="mk-page">
        <div className="mk-inner mk-inner--narrow">
          <p className="admin-activity__description">
            Riwayat penghapusan dokumen BAPP dan MAR
            yang dilakukan oleh admin.
          </p>

          {!error && (
            <p className="admin-history__count">
              {totalRows} tindakan tercatat
            </p>
          )}

          {error && (
            <p
              className="admin-history__error"
              role="alert"
            >
              Gagal memuat riwayat tindakan admin.
              Silakan coba kembali.
            </p>
          )}

          {!error && (
            <div className="admin-activity__list">
              {logs.map((log) => {
                const label =
                  log.document_type === 'mar'
                    ? 'MAR'
                    : 'BAPP';

                return (
                  <article
                    key={log.id}
                    className="admin-activity__card"
                  >
                    <div className="admin-activity__head">
                      <div>
                        <p className="admin-activity__kind">
                          {label}
                        </p>

                        <p className="admin-activity__title">
                          {log.unit_model ??
                            '(belum diisi)'}
                        </p>
                      </div>

                      <span className="admin-activity__action">
                        {log.action === 'delete'
                          ? 'Dihapus'
                          : log.action}
                      </span>
                    </div>

                    <div className="admin-activity__info">
                      <InfoRow
                        label="Admin"
                        value={log.admin_name}
                      />

                      <InfoRow
                        label="Mekanik"
                        value={
                          log.mekanik_name ?? '-'
                        }
                      />

                      <InfoRow
                        label="Customer"
                        value={
                          log.nama_customer ?? '-'
                        }
                      />

                      {log.document_type === 'mar' && (
                        <InfoRow
                          label="WO number"
                          value={
                            log.wo_number ?? '-'
                          }
                        />
                      )}

                      <div className="admin-activity__row">
                        <span className="admin-activity__label">
                          Status sebelumnya
                        </span>

                        <span className="admin-activity__value">
                          <StatusBadge
                            status={
                              log.document_status
                            }
                          />
                        </span>
                      </div>

                      <InfoRow
                        label="Waktu penghapusan"
                        value={formatDate(
                          log.created_at
                        )}
                      />

                      <div className="admin-activity__row">
                        <span className="admin-activity__label">
                          ID dokumen
                        </span>

                        <span className="admin-activity__value admin-activity__id">
                          {log.document_id}
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {!error && logs.length === 0 && (
            <p className="admin__empty">
              Belum ada tindakan admin tercatat
            </p>
          )}

          {/* Pagination */}

          {!error && totalPages > 1 && (
            <nav
              className="admin-pagination"
              aria-label="Navigasi riwayat tindakan admin"
            >
              {page > 1 ? (
                <a
                  href={buildHref(page - 1)}
                  className="admin-pagination__button"
                >
                  Sebelumnya
                </a>
              ) : (
                <span className="admin-pagination__button admin-pagination__button--disabled">
                  Sebelumnya
                </span>
              )}

              <span className="admin-pagination__info">
                {page} / {totalPages}
              </span>

              {page < totalPages ? (
                <a
                  href={buildHref(page + 1)}
                  className="admin-pagination__button"
                >
                  Berikutnya
                </a>
              ) : (
                <span className="admin-pagination__button admin-pagination__button--disabled">
                  Berikutnya
                </span>
              )}
            </nav>
          )}
        </div>

        <div className="mkd-footer">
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

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="admin-activity__row">
      <span className="admin-activity__label">
        {label}
      </span>

      <span className="admin-activity__value">
        {value}
      </span>
    </div>
  );
}
