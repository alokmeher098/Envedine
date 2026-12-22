import { redirect } from 'next/navigation';
import AppHeader from '@/components/AppHeader';
import { canSend } from '@/lib/otp';
import TwoFactorClient from '@/components/TwoFactorClient';
import PasswordClient from '@/components/PasswordClient';
import { currentAccount } from '@/lib/auth';
import { one } from '@/lib/db';

export const metadata = { title: 'Security' };
export const dynamic = 'force-dynamic';

export default async function Security() {
  const me = await currentAccount();
  if (!me) redirect('/login');
  const r = await one<{ twofa_method: '' | 'email' | 'sms' }>('select twofa_method from accounts where id = $1', [me.id]);
  return (
    <>
      <AppHeader name={me.name} />
      <main className="wrap section" style={{ display: 'grid', gap: 18 }}>
        <div><a href="/account">← Account</a><h1 className="h2" style={{ margin: '8px 0 0' }}>Security</h1></div>
        <TwoFactorClient method={r?.twofa_method || ''} email={me.email} phone={me.phone} sms={canSend('sms')} />
        <PasswordClient />
      </main>
    </>
  );
}
