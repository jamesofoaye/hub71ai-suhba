import { auth } from '@/auth';
import { authConfigured } from './auth-policy';

export async function getSessionUser() {
  if (!authConfigured()) return null;
  const session = await auth();
  if (!session?.user?.id || !/^github:\d+$/.test(session.user.id)) return null;
  return {
    userId: session.user.id,
    displayName: session.user.name || 'Suhba member',
    email: session.user.email ?? '',
    fullName: session.user.name ?? null,
  };
}
