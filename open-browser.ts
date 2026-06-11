import { spawn } from "node:child_process";

export function openInBrowser(filePath: string): void {
  const platform = process.platform;

  if (platform === "win32") {
    spawn("cmd", ["/c", "start", "", filePath], { detached: true, stdio: "ignore" }).unref();
    return;
  }

  if (platform === "darwin") {
    spawn("open", [filePath], { detached: true, stdio: "ignore" }).unref();
    return;
  }

  spawn("xdg-open", [filePath], { detached: true, stdio: "ignore" }).unref();
}
