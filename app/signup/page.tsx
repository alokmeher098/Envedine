import { redirect } from 'next/navigation';
import AuthShell from '@/components/AuthShell';
import AuthForm from '@/components/AuthForm';
import { currentAccount } from '@/lib/auth';

export const metadata = { title: 'Start your free trial' };
export const dynamic = 'force-dynamic';

export default async function SignupPage() {
  if (await currentAccount()) redirect('/account');
  return <AuthShell><AuthForm mode="signup" /></AuthShell>;
}
