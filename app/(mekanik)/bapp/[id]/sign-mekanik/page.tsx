
import { createServerClient } from '@/lib/supabase/server';
import { redirect, notFound } from 'next/navigation';
import FlowHeader from '@/components/flow/FlowHeader';
import BackGuard from '@/components/flow/BackGuard';
import FlowFooter from '@/components/flow/FlowFooter';
import MekanikSignForm from '@/components/form/MekanikSignForm';
import '@/styles/pages/flow.css';

export default async function SignMekanikPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: bapp } = await supabase
    .from('bapp')
    .select('id, status, catatan_mekanik')
    .eq('id', id)
    .eq('mekanik_id', user.id)
    .single();

  if (!bapp) notFound();

  if (bapp.status === 'signed_mekanik') {
    redirect('/bapp/' + id + '/customer');
  }

  if (bapp.status !== 'draft') {
    redirect('/bapp/' + id + '/result');
  }

  const { data: profile } = await supabase
    .from('users')
    .select('name')
    .eq('id', user.id)
    .single();

  return (
    <div className="app-shell">
      <BackGuard />

      <FlowHeader title="Tanda tangan mekanik" />

      <main className="flow">
        <div className="flow__inner">
          <MekanikSignForm
            bappId={id}
            namaMekanik={profile?.name ?? ''}
            defaultCatatan={bapp.catatan_mekanik ?? ''}
          />
        </div>

        <FlowFooter />
      </main>
    </div>
  );
}
