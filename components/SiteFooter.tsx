import Logo from './Logo';
import { site } from '@/lib/site';

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap top">
        <div className="foot-brand">
          <Logo />
          <p>{site.tagline}</p>
        </div>
        <nav aria-label="Footer">
          <a href="/#pricing">Pricing</a>
          <a href="/demo">Live demo</a>
          <a href="/staff">Staff login</a>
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
