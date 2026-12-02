import { redirect } from 'next/navigation';
import AuthShell from '@/components/AuthShell';
import AuthForm from '@/components/AuthForm';
import { currentAccount } from '@/lib/auth';

export const metadata = { title: 'Log in' };
export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  if (await currentAccount()) redirect('/account');
  return <AuthShell><AuthForm mode="login" /></AuthShell>;
}
