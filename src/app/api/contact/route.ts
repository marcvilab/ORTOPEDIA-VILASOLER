import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

const ContactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  phone: z.string().trim().max(40).optional(),
  productInterest: z.string().trim().max(180).optional(),
  message: z.string().trim().min(5).max(2000),
  consent: z.literal(true),
  website: z.string().max(0).optional(), // honeypot
});

const rateMap = new Map<string, { count: number; resetAt: number }>();

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const now = Date.now();
  const bucket = rateMap.get(ip);

  if (bucket && bucket.resetAt > now) {
    if (bucket.count >= 5) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }
    bucket.count++;
  } else {
    rateMap.set(ip, { count: 1, resetAt: now + 60_000 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = ContactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed' }, { status: 400 });
  }

  // If Resend is configured, forward email; never log PII or health details
  const resendKey = process.env.RESEND_API_KEY;
  const toEmail = process.env.CONTACT_TO_EMAIL;
  if (resendKey && toEmail) {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'Web Ortopèdia Soler <noreply@ortopediasoler.cat>',
        to: [toEmail],
        subject: `Nova consulta web: ${parsed.data.productInterest || 'General'}`,
        text: `Nom: ${parsed.data.name}\nEmail: ${parsed.data.email}\nTelèfon: ${parsed.data.phone || '-'}\nProducte: ${parsed.data.productInterest || '-'}\n\nMissatge:\n${parsed.data.message}`,
      }),
    }).catch(() => {});
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
