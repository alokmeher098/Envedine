// Small drawings of each screen, shown on the account page tiles (pure CSS, no images).
const QR = [
  '1111111010111', '1000001001001', '1011101011101', '1011101000101', '1011101010101', '1000001001001', '1111111010111',
  '0000000110000', '1011011101101', '0110100010110', '1101011011011', '0010110100100', '1011001011101',
];

export default function ScreenPreview({ kind }: { kind: 'admin' | 'kitchen' | 'waiter' | 'manager' | 'cashier' | 'qr' }) {
  if (kind === 'admin') return (
    <div className="sp" aria-hidden="true">
      <div className="sp-laptop"><div className="sp-scr sp-admin">
        <div className="sp-side"><i /><i /><i /><i /></div>
        <div className="sp-body">
          <div className="sp-stats"><span><b>₹12.4k</b>Sales</span><span><b>38</b>Orders</span><span><b>4</b>Unpaid</span></div>
          <div className="sp-bars">{[40, 65, 50, 85, 70, 95, 60].map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}</div>
        </div>
      </div></div>
      <div className="sp-base" />
    </div>
  );
  if (kind === 'manager') return (
    <div className="sp" aria-hidden="true">
      <div className="sp-tablet"><div className="sp-scr sp-admin">
        <div className="sp-body">
          <div className="sp-stats"><span><b>38</b>Orders</span><span><b>6/12</b>Tables</span><span><b>2</b>Low stock</span></div>
          {[['New', 'n'], ['Cooking', 'c'], ['Ready', 'r']].map(([t, c]) => <div key={t} className="sp-row"><span className={'sp-h ' + c}>{t}</span><em className="w">{t.length}</em></div>)}
        </div>
      </div></div>
    </div>
  );
  if (kind === 'cashier') return (
    <div className="sp" aria-hidden="true">
      <div className="sp-phone"><div className="sp-scr sp-waiter">
        <div className="sp-top">Bills</div>
        {[['#12 · T4', '₹640'], ['#13 · T7', '₹1,120'], ['#14 · TA-2', '₹280']].map(([b, v]) => (
          <div key={b} className="sp-row"><span>{b}</span><em className="w">{v}</em></div>
        ))}
        <div className="sp-send">Mark paid · UPI</div>
      </div></div>
    </div>
  );
  if (kind === 'kitchen') return (
    <div className="sp" aria-hidden="true">
      <div className="sp-tablet"><div className="sp-scr sp-kitchen">
        {[['New', 'n', 'T4'], ['Cooking', 'c', 'T2'], ['Ready', 'r', 'T7']].map(([t, c, tb]) => (
          <div key={t} className="sp-col"><span className={'sp-h ' + c}>{t}</span>
            <div className="sp-ticket"><b>{tb}</b><i /><i /><i className="s" /></div>
            <div className="sp-ticket"><b>TA-3</b><i /><i className="s" /></div>
          </div>
        ))}
      </div></div>
    </div>
  );
  if (kind === 'waiter') return (
    <div className="sp" aria-hidden="true">
      <div className="sp-phone"><div className="sp-scr sp-waiter">
        <div className="sp-top">Table 5</div>
        <div className="sp-tabs"><i className="on" /><i /><i /></div>
        {['Paneer Tikka', 'Veg Biryani', 'Cold Coffee'].map((d) => (
          <div key={d} className="sp-row"><span>{d}</span><em>+</em></div>
        ))}
        <div className="sp-send">Send to kitchen</div>
      </div></div>
    </div>
  );
  return (
    <div className="sp" aria-hidden="true">
      <div className="sp-qrcard">
        <div className="sp-qr">{QR.join('').split('').map((b, i) => <i key={i} className={b === '1' ? 'on' : ''} />)}</div>
        <b>Table 5</b><span>Scan to order</span>
      </div>
    </div>
  );
}
