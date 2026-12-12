'use client';
import { useEffect, useRef, useState } from 'react';
import Logo from './Logo';

const LINKS = [
  ['/#how', 'How it works'],
  ['/#features', 'Features'],
  ['/#pricing', 'Pricing'],
  ['/#faq', 'FAQ'],
  ['/#contact', 'Contact'],
];

export default function SiteHeader({ loggedIn = false }: { loggedIn?: boolean }) {
  const [open, setOpen] = useState(false);
  const viaLink = useRef(false);
  // A menu link: close the menu and go there, without the back button undoing it.
  const go = (e: React.MouseEvent, href: string) => {
    viaLink.current = true;
    if (href.startsWith('/#') && location.pathname === '/') {
      e.preventDefault();
      history.replaceState(null, '', href);
      document.getElementById(href.slice(2))?.scrollIntoView({ behavior: 'smooth' });
    }
    setOpen(false);
  };
  // The floating menu closes with the phone's back button or the Escape key.
  useEffect(() => {
    if (!open) return;
    history.pushState({ edmenu: 1 }, '');
    const back = () => setOpen(false);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('popstate', back);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('popstate', back);
      window.removeEventListener('keydown', key);
      if (!viaLink.current && history.state && history.state.edmenu) history.back();
      viaLink.current = false;
    };
  }, [open]);
  return (
    <header className={'site-header' + (open ? ' menu-open' : '')}>
      <div className="wrap">
        <Logo />
        <nav className="nav" aria-label="Main">
          {LINKS.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
        </nav>
        {loggedIn
          ? <a href="/account" className="btn btn-lime btn-sm">My account</a>
          : <>
              <a href="/login" className="hide-sm" style={{ fontWeight: 600, textDecoration: 'none', color: 'var(--ink-2)', fontSize: 15 }}>Log in</a>
              <a href="/signup" className="btn btn-lime btn-sm">Start free trial</a>
            </>}
        <button type="button" className="menu-btn" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#17171C" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>
      {open && <div className="nav-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}
      <nav className={'mobile-nav' + (open ? ' open' : '')} aria-label="Mobile">
        {LINKS.map(([href, label]) => <a key={href} href={href} onClick={(e) => go(e, href)}>{label}</a>)}
        <a href="/staff" onClick={(e) => go(e, '/staff')}>Staff login</a>
        {!loggedIn && <a href="/login" onClick={(e) => go(e, '/login')}>Login</a>}
      </nav>
    </header>
  );
}
