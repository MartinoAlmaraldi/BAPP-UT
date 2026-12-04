'use client';

import { useState } from 'react';
import { createBrowserClient } from '@/lib/supabase/client';
import { errorMessage } from '@/lib/errorMessage';

interface AdminDeleteDocumentButtonProps {
  id: string;
  kind: 'bapp' | 'mar';
}

export default function AdminDeleteDocumentButton({
  id,
  kind,
}: AdminDeleteDocumentButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const label = kind === 'mar' ? 'MAR' : 'BAPP';

  async function handleDelete() {
    if (loading) return;

    const confirmed = window.confirm(
      `Apakah Anda yakin ingin menghapus dokumen ${label} ini?\n\n` +
      'Dokumen akan dihapus dari daftar aktif dan ' +
      'tindakan ini akan dicatat dalam riwayat admin.'
    );

    if (!confirmed) return;

    setLoading(true);
    setError(null);

    try {
      const supabase = createBrowserClient();

      const { error: deleteError } = await supabase.rpc(
        'admin_delete_document',
        {
          p_document_type: kind,
          p_document_id: id,
        }
      );

      if (deleteError) throw deleteError;

      window.location.replace(
        kind === 'mar'
          ? '/admin/history?type=mar'
          : '/admin/history'
      );
    } catch (err) {
      setError(
        errorMessage(err, 'Gagal menghapus dokumen.')
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="ad-delete">
      <button
        type="button"
        className="ad-delete__button"
        onClick={handleDelete}
        disabled={loading}
      >
        <TrashIcon />

        {loading
          ? 'Menghapus...'
          : `Hapus dokumen ${label}`}
      </button>

      {error && (
        <p className="ad-delete__error" role="alert">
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