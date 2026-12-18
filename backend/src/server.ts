// Starts the FastSerial backend: a status page, the Applink receivers, and "Not found" for everything else.
// It only listens on this computer (127.0.0.1); Caddy, the front door, passes internet traffic to it.
import express, { type Express } from "express";
import { networkInterfaces } from "node:os";
import { config } from "./config.js";
import { applinkCallbacks } from "./applink/callbacks.js";
import { startPlusStopper } from "./booking/memberships.js";
import { sendDueReminders } from "./booking/reminders.js";
import { askForReviews } from "./booking/reviews.js";
import { bookingRoutes } from "./booking/router.js";
import { note } from "./booking/http.js";
import { bangladeshTime } from "./log.js";

// Builds the small page shown at the server's main address, so anyone can check the server is up.
function statusPage(): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>FastSerial server</title></head>
<body style="font-family: system-ui, sans-serif; display: grid; place-items: center; min-height: 90vh; margin: 0; text-align: center;">
  <div>
    <p style="font-size: 3rem; margin: 0;">✅</p>
    <h1 style="margin: 0.5rem 0;">FastSerial server is running</h1>
    <p style="color: #555;">${bangladeshTime()}</p>
  </div>
</body>
</html>`;
}

// Puts together the web app: which address does what.
export function createApp(): Express {
  const app = express();
  app.set("trust proxy", "loopback"); // Caddy runs on the same server and tells us the visitor's real address.
  app.disable("x-powered-by");

  app.get("/", (_req, res) => {
    res.type("html").send(statusPage());
  });
  app.use("/api/applink/:secret", applinkCallbacks);
  app.use("/api/booking", bookingRoutes);
  app.use((_req, res) => {
    res.status(404).type("text").send("Not found");
  });

  return app;
}

// Starts listening for requests and prints a line when ready, then starts the hourly FastSerial Plus check
// (stops memberships whose days are up) and the evening SMS.
function start(): void {
  createApp().listen(config.port, config.listenAddress, () => {
    console.log(`FastSerial backend listening on ${config.listenAddress}:${config.port}`);
    if (config.listenAddress === "0.0.0.0") printPhoneAddresses();
  });
  startPlusStopper();
  startEveningSms();
}

// Looks every minute whether evening SMS are due: reminders at 6 PM, questions for a review at 10 PM
// (Bangladesh time). One look at a time.
function startEveningSms(): void {
  let busy = false;
  setInterval(() => {
    if (busy) return;
    busy = true;
    sendDueReminders()
      .then(() => askForReviews())
      .catch((error: unknown) => note(`Evening SMS problem: ${error instanceof Error ? error.message : String(error)}`))
      .finally(() => {
        busy = false;
      });
  }, 60_000).unref();
}

// For the practice demo over a phone hotspot: prints the address to open on the phone,
// e.g. "http://172.20.10.2:3000" (this Mac's address on each network it's connected to).
function printPhoneAddresses(): void {
  const addresses = Object.values(networkInterfaces())
    .flat()
    .filter((entry) => entry && entry.family === "IPv4" && !entry.internal)
    .map((entry) => entry!.address);
  console.log(`Practice mode on the network (${config.applinkMode} Applink). On the phone, open:`);
  for (const address of addresses) console.log(`   http://${address}:3000`);
}

start();
