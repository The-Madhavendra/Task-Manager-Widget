import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const nsisDir = path.join(rootDir, "src-tauri", "target", "release", "bundle", "nsis");

if (!fs.existsSync(nsisDir)) {
  process.exit(0);
}

const exeFiles = fs.readdirSync(nsisDir).filter((file) => file.toLowerCase().endsWith(".exe"));
if (exeFiles.length === 0) {
  process.exit(0);
}

for (const file of exeFiles) {
  const srcPath = path.join(nsisDir, file);
  const destPath = path.join(rootDir, file);

  const srcStat = fs.statSync(srcPath);
  const needsCopy =
    !fs.existsSync(destPath) ||
    srcStat.mtimeMs > fs.statSync(destPath).mtimeMs ||
    srcStat.size !== fs.statSync(destPath).size;

  if (needsCopy) {
    fs.copyFileSync(srcPath, destPath);
    console.log(`[copy-exe] Saved ${file} to project root: ${destPath}`);
  }
}
