import Link from 'next/link';
import { signOut } from '@/auth';
import { authConfigured } from '@/lib/auth-policy';

export const dynamic = 'force-dynamic';

export default function SignOut() {
  return <main style={{ maxWidth: 560, margin: '10vh auto', padding: 24 }}>
    <h1>Sign out of Suhba</h1>
    {authConfigured() && <form action={async () => {
      'use server';
      await signOut({ redirectTo: '/' });
    }}><button className="button" type="submit">Confirm sign out</button></form>}
    <p><Link href="/">Back to Suhba</Link></p>
  </main>;
}
