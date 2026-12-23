import { readdirSync, statSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { execSync } from "node:child_process";

const SRC_DIR = "content/legal";
const OUT_DIR = "public/legal";

mkdirSync(OUT_DIR, { recursive: true });

// Si le dossier source n'existe pas, on ne fait rien (pas d'erreur).
if (!existsSync(SRC_DIR)) {
  console.log(`[legal] source folder not found: ${SRC_DIR}`);
  process.exit(0);
}

const files = readdirSync(SRC_DIR).filter((f) => f.endsWith(".md"));

if (files.length === 0) {
  console.log(`[legal] no markdown files in ${SRC_DIR}`);
  process.exit(0);
}

let generated = 0;

for (const file of files) {
  const src = join(SRC_DIR, file);
  const out = join(OUT_DIR, file.replace(/\.md$/, ".pdf"));

  let needsBuild = true;
  try {
    const srcTime = statSync(src).mtimeMs;
    const outTime = statSync(out).mtimeMs;
    needsBuild = srcTime > outTime;
  } catch {
    needsBuild = true;
  }

  if (!needsBuild) {
    console.log(`[legal] up-to-date: ${file}`);
    continue;
  }

  console.log(`[legal] building: ${file}`);
  execSync(`bunx md-to-pdf "${src}"`, { stdio: "inherit" });
  generated++;
}

console.log(`[legal] ${generated} PDF regenerated, ${files.length - generated} skipped.`);
