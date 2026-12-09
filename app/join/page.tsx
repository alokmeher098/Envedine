import SiteHeader from '@/components/SiteHeader';
import JoinForm from '@/components/JoinForm';
import { currentAccount } from '@/lib/auth';

export const metadata = { title: 'Join a team' };
export const dynamic = 'force-dynamic';

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const me = await currentAccount();
  const code = String((await searchParams).code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  return (
    <>
      <SiteHeader loggedIn={!!me} />
      <main className="wrap section" style={{ maxWidth: 560 }}>
        <div className="card staff-card">
          <h1 style={{ fontSize: 28, margin: 0 }}>Join your restaurant&rsquo;s team</h1>
          <p className="muted" style={{ margin: '6px 0 18px' }}>
            For waiters, chefs, cashiers and managers. Type the team code from the owner. The owner approves you and gives you a role, then you open your screen with your own login. No shared PIN needed.
          </p>
          <JoinForm loggedIn={!!me} code={code} />
          {!me && <p className="muted small" style={{ margin: '14px 0 0' }}>Already have an Envedine login? <a href="/login">Log in</a> first, then join from your account page.</p>}
        </div>
      </main>
    </>
  );
}
