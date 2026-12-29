import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { ProductImage } from '../../src/lib/catalog/schema';
import { normalizeSourceUrl } from '../../src/lib/security/sanitize';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

function isSupportedImageMagic(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  // WebP (RIFF....WEBP)
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return true;
  }
  return false;
}

export async function downloadAndOptimizeImages(
  productId: string,
  imageUrls: string[],
  altCa: string,
  altEs: string,
  altEn: string,
  altFr: string
): Promise<ProductImage[]> {
  const results: ProductImage[] = [];
  const seenHashes = new Set<string>();
  const outDir = path.join(process.cwd(), 'public', 'media', 'products', productId);
  await fs.mkdir(outDir, { recursive: true });

  const urls = imageUrls.slice(0, 4);
  const existingFiles = (await fs.readdir(outDir).catch(() => []))
    .filter((f) => f.endsWith('.webp'))
    .sort((a, b) => {
      const idxA = Number(a.match(/-(\d+)\.webp$/)?.[1] ?? 999);
      const idxB = Number(b.match(/-(\d+)\.webp$/)?.[1] ?? 999);
      return idxA - idxB;
    })
    .slice(0, 4);
  if (existingFiles.length > 0) {
    for (let i = 0; i < existingFiles.length; i++) {
      const filename = existingFiles[i]!;
      const absOut = path.join(outDir, filename);
      try {
        const buf = await fs.readFile(absOut);
        const meta = await sharp(buf).metadata();
        const blurBuf = await sharp(buf).resize({ width: 16 }).webp({ quality: 40 }).toBuffer();
        const blurDataURL = `data:image/webp;base64,${blurBuf.toString('base64')}`;
        const sha = crypto.createHash('sha256').update(buf).digest('hex');
        const storageKey = `media/products/${productId}/${filename}`;
        results.push({
          id: `${productId}-img-${i}`,
          sourceUrl: urls[i] ?? urls[0] ?? 'https://www.ortopediasoler.cat/',
          storageKey,
          url: `/${storageKey}`,
          sha256: sha,
          mimeType: 'image/webp',
          width: meta.width ?? 800,
          height: meta.height ?? 600,
          blurDataURL,
          alt: { ca: altCa, es: altEs, en: altEn, fr: altFr },
          isPrimary: results.length === 0,
        });
      } catch {
        // Ignore corrupt file
      }
    }
    if (results.length > 0) return results;
  }

  for (let i = 0; i < urls.length; i++) {
    const normUrl = normalizeSourceUrl(urls[i]!);
    if (!normUrl) continue;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      const res = await fetch(normUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'OrtopediaSolerCatalogSync/1.0 (+https://www.ortopediasoler.cat)',
        },
      });
      clearTimeout(timer);

      if (!res.ok) continue;
      const arrayBuf = await res.arrayBuffer();
      const buf = Buffer.from(arrayBuf);
      if (buf.length === 0 || buf.length > MAX_IMAGE_BYTES || !isSupportedImageMagic(buf)) {
        continue;
      }

      const rawSha = crypto.createHash('sha256').update(buf).digest('hex');
      if (seenHashes.has(rawSha)) continue;
      seenHashes.add(rawSha);

      const shortHash = rawSha.slice(0, 12);
      const filename = `${shortHash}-${i}.webp`;
      const absOut = path.join(outDir, filename);

      // Process with sharp: strip EXIF, resize max 1600px, convert to WebP
      const pipeline = sharp(buf)
        .rotate()
        .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82 });

      const { data: webpBuf, info } = await pipeline.toBuffer({ resolveWithObject: true });
      await fs.writeFile(absOut, webpBuf);

      // Tiny blur placeholder (16px wide)
      const blurBuf = await sharp(webpBuf)
        .resize({ width: 16 })
        .webp({ quality: 40 })
        .toBuffer();
      const blurDataURL = `data:image/webp;base64,${blurBuf.toString('base64')}`;

      const storageKey = `media/products/${productId}/${filename}`;
      results.push({
        id: `${productId}-img-${i}`,
        sourceUrl: normUrl,
        storageKey,
        url: `/${storageKey}`,
        sha256: rawSha,
        mimeType: 'image/webp',
        width: info.width,
        height: info.height,
        blurDataURL,
        alt: {
          ca: altCa,
          es: altEs,
          en: altEn,
          fr: altFr,
        },
        isPrimary: results.length === 0,
      });
    } catch {
      // Skip failed individual image without failing whole product
      continue;
    }
  }

  return results;
}
