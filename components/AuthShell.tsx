import Logo from './Logo';

export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth">
      <div className="auth-side">
        <Logo />
        <div>
          <h1>Your restaurant online in 10 minutes.</h1>
          <ol className="auth-steps">
            <li><b>1</b>Create your account</li>
            <li><b>2</b>Add your menu and photos</li>
            <li><b>3</b>Print the QR codes and take orders</li>
          </ol>
        </div>
        <p style={{ margin: 0, color: '#a39c93', fontSize: 14 }}>14 days free with all Growth features · No card needed · Plans from ₹999/month</p>
      </div>
      <main className="auth-main">{children}</main>
    </div>
  );
}
