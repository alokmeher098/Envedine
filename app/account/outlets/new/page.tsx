import { redirect } from 'next/navigation';
import AppHeader from '@/components/AppHeader';
import NewOutletClient from '@/components/NewOutletClient';
import { currentAccount } from '@/lib/auth';
import { ownedBy } from '@/lib/restaurant';
import { OUTLET_DISCOUNT } from '@/lib/plans';

export const metadata = { title: 'Add an outlet' };
export const dynamic = 'force-dynamic';

export default async function NewOutletPage() {
  const me = await currentAccount();
  if (!me) redirect('/login');
  const mine = await ownedBy(me.id);
  return (
    <>
      <AppHeader name={me.name} superadmin={me.is_superadmin} />
      <main className="wrap app-main">
        <a href="/account" style={{ fontWeight: 600 }}>← Back to account</a>
        <h1 style={{ fontSize: 'clamp(28px, 4vw, 36px)', margin: 0 }}>Add an outlet</h1>
        <p className="muted" style={{ margin: 0 }}>A new branch of your restaurant, managed from this same account.</p>
        <NewOutletClient outlets={mine.map((r) => ({ slug: r.slug, name: r.name }))} discount={OUTLET_DISCOUNT} />
      </main>
    </>
  );
}
