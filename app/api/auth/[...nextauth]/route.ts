import type { NextRequest } from 'next/server';
import { handlers } from '@/auth';
import { authConfigured } from '@/lib/auth-policy';

function unavailable() {
  return Response.json({ error: 'Sign-in is not configured. Contact the site owner.' }, { status: 503 });
}
export const GET = (req: NextRequest) => authConfigured() ? handlers.GET(req) : unavailable();
export const POST = (req: NextRequest) => authConfigured() ? handlers.POST(req) : unavailable();
