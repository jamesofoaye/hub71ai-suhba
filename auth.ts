import NextAuth from 'next-auth';
import GitHub from 'next-auth/providers/github';
import { githubSubject } from '@/lib/auth-policy';

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [GitHub],
  session: { strategy: 'jwt' },
  pages: { signIn: '/signin' },
  callbacks: {
    jwt({ token, account }) {
      // Provider IDs, not emails or browser-supplied headers, own private records.
      if (account) token.sub = githubSubject(account.provider, account.providerAccountId);
      return token;
    },
    session({ session, token }) {
      session.user.id = token.sub ?? '';
      return session;
    },
  },
});
