import JoinForm from './JoinForm';
import ScreenPreview from './ScreenPreview';
import { ROLE_LABEL, ROLE_PAGE, type Membership, type Role } from '@/lib/team';

// Account page for staff (no restaurant of their own): their teams, their screens, and joining another team.
export default function StaffHome({ list }: { list: Membership[] }) {
  return (
    <>
      <h1 style={{ margin: 0 }}>Your teams</h1>
      {!list.length && <p className="muted">You are not in a restaurant team yet. Type the team code your owner gave you.</p>}
      <div className="cards">
        {list.map((m) => {
          const role = (m.panels?.[0] || '') as Role;
          const ok = m.status === 'active' && m.panels && m.active;
          const [page, label] = ROLE_PAGE[role] || ['', ''];
          return (
            <div key={m.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {ok && <ScreenPreview kind={page === 'kitchen.html' ? 'kitchen' : page === 'waiter.html' ? 'waiter' : 'admin'} />}
              <b style={{ fontSize: 18 }}>{m.name}</b>
              <span className="muted small">{m.city ? m.city + ' · ' : ''}{m.status === 'pending' ? 'Waiting for the owner to approve you' : !m.panels ? 'The owner removed you from this team' : !m.active ? 'Paused by the owner' : ROLE_LABEL[role] || role}</span>
              {ok && <a className="btn btn-lime btn-sm" href={`/r/${m.slug}/${page}`} target="_blank">Open {label}</a>}
            </div>
          );
        })}
      </div>
      <section className="card" style={{ maxWidth: 520 }}>
        <h2 style={{ fontSize: 20, margin: '0 0 10px' }}>Join a team</h2>
        <JoinForm loggedIn />
      </section>
    </>
  );
}
