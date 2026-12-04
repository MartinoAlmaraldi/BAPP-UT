
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@/lib/supabase/client';
import { errorMessage } from '@/lib/errorMessage';

interface DeleteDraftButtonProps {
  id: string;
  kind: 'bapp' | 'mar';
}

export default function DeleteDraftButton({
  id,
  kind,
}: DeleteDraftButtonProps) {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const label = kind === 'mar' ? 'MAR' : 'BAPP';

  async function handleDelete() {
    if (loading || deleted) return;

    const confirmed = window.confirm(
      `Yakin ingin menghapus draft ${label} ini?\n\n` +
        'Draft yang dihapus tidak dapat dikembalikan.'
    );

    if (!confirmed) return;

    setLoading(true);
    setError(null);

    try {
      const supabase = createBrowserClient();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push('/login');
        return;
      }

      const { data, error: deleteError } = await supabase
        .from(kind)
        .delete()
        .eq('id', id)
        .eq('mekanik_id', user.id)
        .eq('status', 'draft')
        .select('id')
        .maybeSingle();

      if (deleteError) throw deleteError;

      if (!data) {
        throw new Error(
          'Dokumen tidak ditemukan atau tidak dapat dihapus.'
        );
      }

      setDeleted(true);
      router.refresh();
    } catch (err) {
      setError(
        errorMessage(err, 'Gagal menghapus draft.')
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bapp-card__delete-wrap">
      <button
        type="button"
        className="bapp-card__delete"
        aria-label={`Hapus draft ${label}`}
        title={`Hapus draft ${label}`}
        onClick={handleDelete}
        disabled={loading || deleted}
      >
        {loading ? (
          '...'
        ) : deleted ? (
          '✓'
        ) : (
          <TrashIcon />
        )}
      </button>

      {error && (
        <p className="bapp-card__delete-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function TrashIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 6h18" />
      <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
      <path d="M6 6l1 14a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-14" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}
