'use client';
import { useState } from 'react';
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
  return (
    <header className="site-header">
      <div className="wrap">
        <Logo />
        <nav className="nav" aria-label="Main">
          {LINKS.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
        </nav>
        {loggedIn
          ? <a href="/account" className="btn btn-lime btn-sm">My account</a>
          : <>
              <a href="/staff" className="hide-sm" style={{ fontWeight: 600, textDecoration: 'none', color: 'var(--ink-2)', fontSize: 15 }}>Staff login</a>
              <a href="/login" className="hide-sm" style={{ fontWeight: 600, textDecoration: 'none', color: 'var(--ink-2)', fontSize: 15 }}>Log in</a>
              <a href="/signup" className="btn btn-lime btn-sm">Start free trial</a>
            </>}
        <button type="button" className="menu-btn" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#17171C" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>
      <nav className={'mobile-nav' + (open ? ' open' : '')} aria-label="Mobile">
        {LINKS.map(([href, label]) => <a key={href} href={href} onClick={() => setOpen(false)}>{label}</a>)}
        <a href="/staff">Staff login</a>
        {!loggedIn && <a href="/login">Owner log in</a>}
      </nav>
    </header>
  );
}
