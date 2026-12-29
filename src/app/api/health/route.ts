import { NextResponse } from 'next/server';
import { getSyncManifest } from '@/lib/catalog/repository';

export async function GET() {
  const manifest = await getSyncManifest();

  return NextResponse.json(
    {
      status: manifest ? 'ok' : 'degraded',
      lastSuccessfulSyncAt: manifest?.lastSuccessfulSyncAt ?? null,
      counts: manifest?.counts ?? null,
      schemaVersion: manifest?.schemaVersion ?? '1.0.0',
    },
    { status: 200 }
  );
}
