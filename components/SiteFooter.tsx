import Logo from './Logo';
import { site } from '@/lib/site';

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap top">
        <div>
          <Logo />
          <p style={{ margin: '12px 0 0', fontSize: 14 }}>{site.tagline}</p>
        </div>
        <nav aria-label="Footer">
          <a href="/#pricing">Pricing</a>
          <a href="/demo">Live demo</a>
          <a href="/#contact">Contact</a>
          <a href="/terms">Terms</a>
          <a href="/privacy">Privacy notice</a>
          <a href="/privacy#grievance">Grievance Officer</a>
          <a href="/refund">Refund policy</a>
        </nav>
      </div>
      <div className="wrap copy">© {new Date().getFullYear()} {site.company}. All rights reserved.</div>
    </footer>
  );
}
