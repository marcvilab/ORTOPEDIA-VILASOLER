import fs from 'node:fs/promises';
import path from 'node:path';
import {
  CategorySchema,
  ClinicalServiceSchema,
  LOCALES,
  ProductSchema,
  SyncManifestSchema,
} from '../src/lib/catalog/schema';

async function main() {
  const root = process.cwd();
  const generatedDir = path.join(root, 'data', 'generated');

  const catalogRaw = JSON.parse(await fs.readFile(path.join(generatedDir, 'catalog.json'), 'utf8'));
  const categoriesRaw = JSON.parse(await fs.readFile(path.join(generatedDir, 'categories.json'), 'utf8'));
  const servicesRaw = JSON.parse(await fs.readFile(path.join(generatedDir, 'services.json'), 'utf8'));
  const manifestRaw = JSON.parse(await fs.readFile(path.join(generatedDir, 'manifest.json'), 'utf8'));

  const products = ProductSchema.array().parse(catalogRaw);
  const categories = CategorySchema.array().parse(categoriesRaw);
  const services = ClinicalServiceSchema.array().parse(servicesRaw);
  const manifest = SyncManifestSchema.parse(manifestRaw);

  const errors: string[] = [];

  // Check slug uniqueness per locale
  for (const locale of LOCALES) {
    const seen = new Set<string>();
    for (const p of products) {
      const slug = p.slugs[locale];
      if (!slug) {
        errors.push(`Product ${p.id} missing slug for ${locale}`);
      } else if (seen.has(slug)) {
        errors.push(`Duplicate product slug "${slug}" for ${locale}`);
      }
      seen.add(slug);
    }
  }

  // Check images: no hotlinks, files exist locally, alt non-empty
  for (const p of products) {
    for (const img of p.images) {
      if (img.url.includes('ortopediasoler.cat')) {
        errors.push(`Hotlink detected in product ${p.id}: ${img.url}`);
      }
      if (img.url.startsWith('/')) {
        const diskPath = path.join(root, 'public', img.url);
        try {
          await fs.access(diskPath);
        } catch {
          errors.push(`Missing local image for product ${p.id}: ${diskPath}`);
        }
      }
      for (const locale of LOCALES) {
        if (!img.alt[locale]?.trim()) {
          errors.push(`Missing alt text (${locale}) for image ${img.id}`);
        }
      }
    }
  }

  if (errors.length > 0) {
    console.error('Data validation failed:\n' + errors.join('\n'));
    process.exit(1);
  }

  console.log(
    `Validation PASSED: ${products.length} products, ${categories.length} categories, ${services.length} services (run ${manifest.runId}).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
