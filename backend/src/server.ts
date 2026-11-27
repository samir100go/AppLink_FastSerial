// Starts the FastSerial backend: a status page, the Applink receivers, and "Not found" for everything else.
// It only listens on this computer (127.0.0.1); Caddy, the front door, passes internet traffic to it.
import express, { type Express } from "express";
import { config } from "./config.js";
import { applinkCallbacks } from "./applink/callbacks.js";
import { bookingRoutes } from "./booking/router.js";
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

// Starts listening for requests and prints a line when ready.
function start(): void {
  createApp().listen(config.port, "127.0.0.1", () => {
    console.log(`FastSerial backend listening on 127.0.0.1:${config.port}`);
  });
}

start();
