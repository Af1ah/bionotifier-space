import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createRequire } from "node:module";
import { test } from "node:test";

const require = createRequire(import.meta.url);

test("the production demo serves the public, owner, and member views without a backend", async () => {
  const server = spawn(process.execPath, [
    require.resolve("next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "--port", "0",
  ], {
    env: { ...process.env, NEXT_PUBLIC_DEMO_MODE: "true" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const exit = once(server, "exit");
  const started = new Promise((resolve, reject) => {
    let output = "";
    server.stdout.setEncoding("utf8").on("data", (chunk) => {
      output += chunk;
      const address = output.match(/Local:\s+(http:\/\/127\.0\.0\.1:\d+)/)?.[1];
      if (address && output.includes("Ready")) resolve(address);
    });
    exit.then(([code]) => reject(new Error(`Next.js exited before startup (${code}).\n${output}`)), reject);
  });
  const timeout = setTimeout(() => server.kill(), 25_000);

  try {
    const origin = await started;
    const check = (path, options) => fetch(origin + path, {
      redirect: "manual", signal: AbortSignal.timeout(5000), ...options,
    });
    for (const [path, expected] of [
      ["/book", "Book access"],
      ["/owner", "Pending approvals"],
      ["/app", "Live Crowd"],
    ]) {
      const response = await check(path);
      assert.equal(response.status, 200, path);
      assert.ok((await response.text()).includes(expected), `${path} should render ${expected}`);
    }

    const booking = await check("/api/bookings/public", { method: "POST" });
    assert.equal(booking.status, 404);
    assert.equal((await booking.json()).error, "Demo bookings are saved on this device.");
    const sync = await check("/api/devices/sync");
    assert.equal(sync.status, 404);
    assert.equal((await sync.json()).error, "Live device sync unavailable.");
  } finally {
    if (server.exitCode === null && server.signalCode === null) server.kill();
    try {
      await exit;
    } finally {
      clearTimeout(timeout);
    }
  }
});
