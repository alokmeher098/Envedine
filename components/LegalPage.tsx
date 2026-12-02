import SiteHeader from './SiteHeader';
import SiteFooter from './SiteFooter';

export default function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="wrap section legal">
        <h1>{title}</h1>
        <p className="muted">Last updated: {updated}</p>
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
