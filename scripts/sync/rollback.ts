import fs from 'node:fs/promises';
import path from 'node:path';

async function main() {
  const arg = process.argv.find((a) => a.startsWith('--snapshot='));
  const backupsDir = path.join(process.cwd(), 'data', 'backups');
  const generatedDir = path.join(process.cwd(), 'data', 'generated');

  const snapshots = (await fs.readdir(backupsDir)).sort();
  if (snapshots.length === 0) {
    console.error('No backups available to roll back to.');
    process.exit(1);
  }

  const target = arg ? arg.split('=')[1]! : snapshots[snapshots.length - 1]!;
  const sourceDir = path.join(backupsDir, target);

  try {
    await fs.access(sourceDir);
  } catch {
    console.error(`Snapshot "${target}" not found in data/backups/.`);
    process.exit(1);
  }

  await fs.mkdir(generatedDir, { recursive: true });
  for (const file of await fs.readdir(sourceDir)) {
    if (file.endsWith('.json')) {
      await fs.copyFile(path.join(sourceDir, file), path.join(generatedDir, file));
    }
  }

  console.log(`Rolled back data/generated/ to snapshot ${target}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
