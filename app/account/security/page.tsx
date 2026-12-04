import { redirect } from 'next/navigation';
import AppHeader from '@/components/AppHeader';
import TwoFactorClient from '@/components/TwoFactorClient';
import { currentAccount } from '@/lib/auth';
import { one } from '@/lib/db';

export const metadata = { title: 'Security' };
export const dynamic = 'force-dynamic';

export default async function Security() {
  const me = await currentAccount();
  if (!me) redirect('/login');
  const r = await one<{ totp_enabled: boolean }>('select totp_enabled from accounts where id = $1', [me.id]);
  return (
    <>
      <AppHeader name={me.name} />
      <main className="wrap section" style={{ display: 'grid', gap: 18 }}>
        <div><a href="/account">← Account</a><h1 className="h2" style={{ margin: '8px 0 0' }}>Security</h1></div>
        <TwoFactorClient enabled={!!r?.totp_enabled} />
      </main>
    </>
  );
}
