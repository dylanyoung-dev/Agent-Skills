import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { openInBrowser } from "./open-browser.js";

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const latestHtml = join(REPO_ROOT, "eval-results", "latest.html");

if (!existsSync(latestHtml)) {
  console.error("No report found. Run npm run eval first.");
  process.exit(1);
}

openInBrowser(latestHtml);
console.log(`Opened ${latestHtml}`);
