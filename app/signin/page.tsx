import Link from 'next/link';
import { signIn } from '@/auth';
import { authConfigured, safeReturnPath } from '@/lib/auth-policy';

export default async function SignIn({ searchParams }: {
  searchParams: Promise<{ return_to?: string; error?: string }>;
}) {
  const params = await searchParams;
  const returnTo = safeReturnPath(params.return_to ?? '/');
  const configured = authConfigured();
  return <main style={{ maxWidth: 560, margin: '10vh auto', padding: 24 }}>
    <h1>Sign in to Suhba</h1>
    <p>Browse sources freely. Sign in with GitHub to keep goals, evidence and notes in your private workspace.</p>
    {params.error && <p role="alert">Sign-in could not be completed. Please try again.</p>}
    {configured ? <form action={async () => {
      'use server';
      await signIn('github', { redirectTo: returnTo });
    }}><button className="button primary" type="submit">Continue with GitHub</button></form>
      : <p role="status">Private workspaces are not available yet. The site owner needs to configure GitHub sign-in and database storage. You can still browse all public sources.</p>}
    <p><Link href="/">Back to public sources</Link></p>
  </main>;
}
