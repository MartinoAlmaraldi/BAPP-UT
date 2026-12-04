
import StatusBadge from '@/components/bapp/StatusBadge';
import '@/styles/pages/admin.css';

export interface AdminBappRow {
  id: string;
  unit_model: string | null;
  nama_customer: string | null;
  status: string;
  created_at: string;
  mekanikName: string;

  // Tanggal pekerjaan/penyerahan
  workDate?: string | null;

  // WO hanya tersedia pada MAR
  woNumber?: string | null;
}

interface AdminBappTableProps {
  rows: AdminBappRow[];
  hrefBase?: string;
  dateLabel?: string;
}

function formatDate(
  value: string | null | undefined
): string {
  if (!value) return '-';

  return new Date(
    value
  ).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Makassar',
  });
}

export default function AdminBappTable({
  rows,
  hrefBase = '/admin/bapp/',
  dateLabel = 'Tanggal',
}: AdminBappTableProps) {
  if (rows.length === 0) {
    return null;
  }

  return (
    <div className="admin-table">
      <div className="admin-table__head">
        <span>Unit</span>

        <span>Customer</span>

        <span>Mekanik</span>

        <span>{dateLabel}</span>

        <span className="admin-table__status">
          Status
        </span>
      </div>

      {rows.map((row) => (
        <a
          key={row.id}
          href={hrefBase + row.id}
          className="admin-table__row"
        >
          <span className="admin-table__unit">
            {row.unit_model ?? '(belum diisi)'}

            {row.woNumber && (
              <small className="admin-table__wo">
                WO: {row.woNumber}
              </small>
            )}
          </span>

          <span>
            {row.nama_customer ??
              '(belum diisi)'}
          </span>

          <span className="admin-table__muted">
            {row.mekanikName}
          </span>

          <span className="admin-table__muted">
            {formatDate(
              row.workDate === undefined
                ? row.created_at
                : row.workDate
            )}
          </span>

          <span className="admin-table__status">
            <StatusBadge status={row.status} />
          </span>
        </a>
      ))}
    </div>
  );
}
