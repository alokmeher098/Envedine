import SiteHeader from '@/components/SiteHeader';
import StaffLogin from '@/components/StaffLogin';

export const metadata = { title: 'Staff login' };

export default function StaffPage() {
  return (
    <>
      <SiteHeader />
      <main className="wrap section" style={{ maxWidth: 560 }}><StaffLogin /></main>
    </>
  );
}
