import { NextRequest } from 'next/server';
import { handleApi } from '@/server/controllers/api';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ path: string[] }> };
export async function GET(req: NextRequest, ctx: Context) {
  return handleApi(req, (await ctx.params).path);
}
export async function POST(req: NextRequest, ctx: Context) {
  return handleApi(req, (await ctx.params).path);
}
