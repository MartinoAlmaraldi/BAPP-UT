
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@/lib/supabase/client';
import { errorMessage } from '@/lib/errorMessage';
import SignaturePad from '@/components/signature/SignaturePad';
import '@/styles/pages/flow.css';

interface MekanikSignFormProps {
  bappId: string;
  namaMekanik: string;
  defaultCatatan?: string;
}

export default function MekanikSignForm({
  bappId,
  namaMekanik,
  defaultCatatan = '',
}: MekanikSignFormProps) {
  const router = useRouter();
  const supabase = createBrowserClient();

  const [catatanMekanik, setCatatanMekanik] = useState(defaultCatatan);
  const [signature, setSignature] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSave() {
    if (loading) return;

    if (!signature) {
      setError('Tanda tangan dulu di kotak di atas.');
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push('/login');
        return;
      }

      // Pastikan dokumen milik mekanik dan masih draft.
      const { data: draft, error: draftError } = await supabase
        .from('bapp')
        .select('id')
        .eq('id', bappId)
        .eq('mekanik_id', user.id)
        .eq('status', 'draft')
        .maybeSingle();

      if (draftError) throw draftError;

      if (!draft) {
        throw new Error(
          'Dokumen tidak ditemukan atau sudah ditandatangani.'
        );
      }

      const blob = await (await fetch(signature)).blob();

      const filePath =
        user.id + '/bapp-' + bappId + '-mekanik.png';

      const { error: uploadError } = await supabase.storage
        .from('signatures')
        .upload(filePath, blob, {
          contentType: 'image/png',
          upsert: true,
        });

      if (uploadError) throw uploadError;

      const { data: saved, error: updateError } = await supabase
        .from('bapp')
        .update({
          catatan_mekanik: catatanMekanik.trim() || null,
          signature_mekanik_url: filePath,
          signed_mekanik_at: new Date().toISOString(),
          status: 'signed_mekanik',
        })
        .eq('id', bappId)
        .eq('mekanik_id', user.id)
        .eq('status', 'draft')
        .select('id')
        .maybeSingle();

      if (updateError) throw updateError;

      if (!saved) {
        throw new Error(
          'Draft tidak tersedia atau sudah ditandatangani.'
        );
      }

      router.push('/bapp/' + bappId + '/customer');
    } catch (err) {
      setError(
        errorMessage(
          err,
          'Gagal menyimpan tanda tangan, coba lagi.'
        )
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fform">
      <div className="fgroup">
        <label
          className="flabel flabel--muted"
          htmlFor="catatan_mekanik"
        >
          Catatan mekanik{' '}
          <span className="fopt">(opsional)</span>
        </label>

        <textarea
          id="catatan_mekanik"
          className="finput finput--area"
          value={catatanMekanik}
          onChange={(e) => setCatatanMekanik(e.target.value)}
          disabled={loading}
        />
      </div>

      <div className="fgroup">
        <label
          className="flabel flabel--muted"
          htmlFor="nama_mekanik"
        >
          Nama mekanik
        </label>

        <input
          id="nama_mekanik"
          type="text"
          className="finput"
          value={namaMekanik}
          readOnly
        />
      </div>

      <p className="flabel flabel--muted">
        Tanda tangan mekanik
      </p>

      <SignaturePad
        onChange={setSignature}
        disabled={loading}
      />

      {error && <p className="fmessage">{error}</p>}

      <div className="factions">
        <button
          type="button"
          className="fbtn fbtn--primary fbtn--block"
          onClick={handleSave}
          disabled={!signature || loading}
        >
          {loading
            ? 'Menyimpan...'
            : 'Simpan tanda tangan'}
        </button>
      </div>
    </div>
  );
}
