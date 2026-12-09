'use client';
import { useState } from 'react';

export default function ContactForm() {
  const [state, setState] = useState<{ busy: boolean; msg: string; ok: boolean }>({ busy: false, msg: '', ok: false });
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState({ busy: true, msg: '', ok: false });
    try {
      const r = await fetch('/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...Object.fromEntries(f), consent: f.get('consent') === 'on' }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Could not send. Please try again.');
      (e.target as HTMLFormElement).reset();
      setState({ busy: false, msg: 'Thank you! We will call you soon.', ok: true });
    } catch (err) {
      setState({ busy: false, msg: (err as Error).message, ok: false });
    }
  }
  return (
    <form className="form" onSubmit={submit} style={{ flex: '1 1 460px' }}>
      <label className="field">Your name<input name="name" required maxLength={80} autoComplete="name" /></label>
      <label className="field">Phone<input name="phone" type="tel" required maxLength={20} autoComplete="tel" /></label>
      <label className="field">Restaurant name<input name="restaurant" maxLength={80} /></label>
      <label className="field">City<input name="city" maxLength={60} /></label>
      <label className="field full">Message (optional)<textarea name="message" rows={3} maxLength={600} /></label>
      <label className="check full"><input type="checkbox" name="consent" required /><span>I agree that Envedine may call or WhatsApp me about this request. See the <a href="/privacy" target="_blank">Privacy notice</a>.</span></label>
      <button className="btn btn-dark full" disabled={state.busy}>{state.busy ? 'Sending…' : 'Request a call back'}</button>
      <p className={'msg full ' + (state.ok ? 'ok' : 'err')} role="status" style={{ margin: 0 }}>{state.msg}</p>
    </form>
  );
}
