import { execSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const apiDir = path.join(root, 'src', 'app', 'api');
const proxyFile = path.join(root, 'src', 'proxy.ts');
const hiddenDir = path.join(root, '.pages-tmp-hidden');
const hiddenApi = path.join(hiddenDir, 'api');
const hiddenProxy = path.join(hiddenDir, 'proxy.ts');

async function exists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  await fs.mkdir(hiddenDir, { recursive: true });
  let movedApi = false;
  let movedProxy = false;

  try {
    if (await exists(apiDir)) {
      await fs.rename(apiDir, hiddenApi);
      movedApi = true;
    }
    if (await exists(proxyFile)) {
      await fs.rename(proxyFile, hiddenProxy);
      movedProxy = true;
    }

    const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '/ORTOPEDIA-VILASOLER';
    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL ?? 'https://marcvilab.github.io/ORTOPEDIA-VILASOLER';

    execSync('npx next build', {
      stdio: 'inherit',
      env: {
        ...process.env,
        GITHUB_PAGES: 'true',
        NEXT_PUBLIC_STATIC_EXPORT: 'true',
        NEXT_PUBLIC_BASE_PATH: basePath,
        NEXT_PUBLIC_SITE_URL: siteUrl,
      },
    });

    await fs.writeFile(path.join(root, 'out', '.nojekyll'), '', 'utf8');
  } finally {
    if (movedApi && (await exists(hiddenApi))) {
      await fs.rename(hiddenApi, apiDir);
    }
    if (movedProxy && (await exists(hiddenProxy))) {
      await fs.rename(hiddenProxy, proxyFile);
    }
    await fs.rm(hiddenDir, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
