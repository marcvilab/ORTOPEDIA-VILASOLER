import crypto from 'node:crypto';
import { revalidatePath, revalidateTag } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

const RevalidateBodySchema = z.object({
  tags: z.array(z.string().min(1)).default(['catalog']),
  paths: z.array(z.string().min(1)).default([]),
});

function verifyBearerSecret(authHeader: string | null, expected: string | undefined): boolean {
  if (!authHeader || !expected) return false;
  const prefix = 'Bearer ';
  if (!authHeader.startsWith(prefix)) return false;
  const provided = Buffer.from(authHeader.slice(prefix.length));
  const target = Buffer.from(expected);
  if (provided.length !== target.length) return false;
  return crypto.timingSafeEqual(provided, target);
}

export async function POST(request: NextRequest) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!verifyBearerSecret(request.headers.get('authorization'), secret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = RevalidateBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  for (const tag of parsed.data.tags) {
    revalidateTag(tag, 'max');
  }
  for (const path of parsed.data.paths) {
    revalidatePath(path);
  }

  return NextResponse.json({
    revalidated: true,
    tags: parsed.data.tags,
    paths: parsed.data.paths,
  });
}
