'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

type Loader = { start: (text: string) => void; stop: () => void; pageText: (href?: string) => string };
declare global { interface Window { EDLoader?: Loader } }

// Shown by Next.js while a page is loading (app/loading.tsx). It uses the same bill loading screen as the
// restaurant screens, and stops the moment the page is ready (when this component goes away).
export default function PageLoader() {
  const path = usePathname() || '/';
  useEffect(() => {
    let on = true, tries = 0;
    const go = () => {
      if (!on) return;
      if (window.EDLoader) window.EDLoader.start(window.EDLoader.pageText(path));
      else if (tries++ < 40) setTimeout(go, 50);
    };
    go();
    return () => { on = false; window.EDLoader?.stop(); };
  }, [path]);
  return null;
}
