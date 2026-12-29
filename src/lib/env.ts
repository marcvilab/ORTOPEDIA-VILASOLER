import { z } from 'zod';

const EnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.string().url().default('https://www.ortopediasoler.cat'),
  NEXT_PUBLIC_ENABLE_INDEXING: z.enum(['true', 'false']).default('false'),
  NEXT_PUBLIC_ANALYTICS_MODE: z.enum(['none', 'cookieless', 'consented']).default('none'),
  REVALIDATE_SECRET: z.string().optional(),
  CONTACT_TO_EMAIL: z.string().email().optional(),
  RESEND_API_KEY: z.string().optional(),
});

export function getEnv() {
  return EnvSchema.parse({
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || 'https://www.ortopediasoler.cat',
    NEXT_PUBLIC_ENABLE_INDEXING: process.env.NEXT_PUBLIC_ENABLE_INDEXING || 'false',
    NEXT_PUBLIC_ANALYTICS_MODE: process.env.NEXT_PUBLIC_ANALYTICS_MODE || 'none',
    REVALIDATE_SECRET: process.env.REVALIDATE_SECRET,
    CONTACT_TO_EMAIL: process.env.CONTACT_TO_EMAIL,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
  });
}
