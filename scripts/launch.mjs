import { spawn, exec } from "child_process";
import fs from "fs";
import path from "path";
import http from "http";

const PORT = process.env.PORT || "3000";
const URL = `http://localhost:${PORT}`;
const ROOT = process.cwd();
const hasBuild = fs.existsSync(path.join(ROOT, ".next", "BUILD_ID"));

const cmd = process.platform === "win32" ? "npx.cmd" : "npx";
const args = hasBuild ? ["next", "start", "-p", PORT] : ["next", "dev", "-p", PORT];

console.log(`Starting Daily Brief (${hasBuild ? "production" : "dev"}) on ${URL}...`);

const child = spawn(cmd, args, {
  cwd: ROOT,
  stdio: "inherit",
  shell: process.platform === "win32",
});

function openBrowser(targetUrl) {
  if (process.platform === "darwin") {
    exec(`open "${targetUrl}"`);
  } else if (process.platform === "win32") {
    exec(`cmd /c start "" "${targetUrl}"`);
  } else {
    exec(`xdg-open "${targetUrl}"`);
  }
}

function waitForServer(retries = 40) {
  http
    .get(URL, (res) => {
      res.resume();
      openBrowser(URL);
    })
    .on("error", () => {
      if (retries > 0) {
        setTimeout(() => waitForServer(retries - 1), 500);
      }
    });
}

waitForServer();

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
