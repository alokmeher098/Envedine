import Logo from './Logo';

export default function AppHeader({ name, superadmin = false }: { name: string; superadmin?: boolean }) {
  return (
    <header className="app-header">
      <div className="wrap">
        <Logo href="/account" />
        {superadmin && <a href="/superadmin" style={{ fontWeight: 600, fontSize: 14 }}>Super-admin</a>}
        <a href="/account/security" style={{ fontSize: 14 }}>Security</a>
        <a href="/account/privacy" style={{ fontSize: 14 }}>Privacy &amp; my data</a>
        <span className="muted small">{name}</span>
        <form action="/api/auth/logout" method="post"><button className="btn btn-line btn-sm">Log out</button></form>
      </div>
    </header>
  );
}
