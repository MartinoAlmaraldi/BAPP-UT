
import StatusBadge from './StatusBadge';
import DeleteDraftButton from './DeleteDraftButton';
import '@/styles/components/bapp/bapp-card.css';

interface BappCardProps {
  bapp: {
    id: string;
    unit_model: string | null;
    nama_customer: string | null;
    status: string;
    created_at: string;
  };

  href?: string;
  by?: string;
  kind?: 'bapp' | 'mar';
  showKind?: boolean;
  allowDeleteDraft?: boolean;
}

export default function BappCard({
  bapp,
  href,
  by,
  kind = 'bapp',
  showKind = false,
  allowDeleteDraft = false,
}: BappCardProps) {
  const link =
    href ?? getHrefByStatus(bapp.id, bapp.status, kind);

  const tanggal = new Date(
    bapp.created_at
  ).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const card = (
    <a href={link} className="bapp-card">
      <div>
        <p className="bapp-card__title">
          {showKind && (
            <span className={'doc-tag doc-tag--' + kind}>
              {kind === 'mar' ? 'MAR' : 'BAPP'}
            </span>
          )}

          {bapp.unit_model ?? '(belum diisi)'} &bull;{' '}
          {bapp.nama_customer ?? '(belum diisi)'}
        </p>

        <p className="bapp-card__date">
          {by ? `${by} \u2022 ${tanggal}` : tanggal}
        </p>
      </div>

      <StatusBadge status={bapp.status} />
    </a>
  );

  if (!allowDeleteDraft || bapp.status !== 'draft') {
    return card;
  }

  return (
    <div className="bapp-card__with-actions">
      {card}

      <DeleteDraftButton
        id={bapp.id}
        kind={kind}
      />
    </div>
  );
}

function getHrefByStatus(
  id: string,
  status: string,
  kind: 'bapp' | 'mar'
): string {
  if (kind === 'mar') {
    if (status === 'draft') {
      return `/mar/${id}/detail`;
    }

    if (status === 'signed_mekanik') {
      return `/mar/${id}/customer`;
    }

    return `/mar/${id}/result`;
  }

  switch (status) {
    case 'draft':
      return `/bapp/${id}/jobdesc`;

    case 'signed_mekanik':
      return `/bapp/${id}/customer`;

    case 'completed':
    case 'reviewed':
      return `/bapp/${id}/result`;

    default:
      return `/bapp/${id}/preview`;
  }
}
