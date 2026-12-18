// Settings for the backend. They come from the .env file (or the environment),
// never from the code, so secrets like the callback secret word stay off GitHub.
import { existsSync } from "node:fs";

// Loads the .env file into the environment, if one exists in the backend folder.
function loadSettingsFile(): void {
  if (existsSync(".env")) {
    process.loadEnvFile(".env");
  }
}

// Reads a setting that must be filled in, and stops the server with a clear message if it isn't.
function requireSetting(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing setting ${name}. Add it to the .env file (see .env.example).`);
  }
  return value;
}

// Reads an optional setting, giving back undefined when it's empty.
function optionalSetting(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

// Reads the port number and checks it is a real port.
function readPort(): number {
  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT must be a number between 1 and 65535, got "${process.env.PORT}".`);
  }
  return port;
}

// Reads the callback secret word and checks it is long enough to be hard to guess.
function readCallbackSecret(): string {
  const secret = requireSetting("APPLINK_CALLBACK_SECRET");
  if (secret.length < 8) {
    throw new Error("APPLINK_CALLBACK_SECRET must be at least 8 characters long.");
  }
  return secret;
}

export type ApplinkMode = "practice" | "real";

// Reads which Applink we talk to: "practice" (the fake Applink on this computer: no real SMS,
// no real money) or "real" (the real Applink). There's no default, so it's never picked by accident.
function readApplinkMode(): ApplinkMode {
  const mode = requireSetting("APPLINK_MODE").toLowerCase();
  if (mode !== "practice" && mode !== "real") {
    throw new Error(`APPLINK_MODE must be "practice" or "real", got "${mode}".`);
  }
  return mode;
}

// Gives the address of the Applink we talk to: the real one, or the practice one on this computer.
function readApplinkBaseUrl(mode: ApplinkMode): string {
  if (mode === "real") return "https://api.applink.com.bd";
  const port = Number(process.env.APPLINK_PRACTICE_PORT ?? 8089);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`APPLINK_PRACTICE_PORT must be a port number, got "${process.env.APPLINK_PRACTICE_PORT}".`);
  }
  return `http://127.0.0.1:${port}`;
}

// Gives the app ID and API key sent with every Applink request.
// In practice mode a made-up key is sent, so our real key never leaves for the practice Applink.
function readApplinkCredentials(mode: ApplinkMode): { applicationId: string; password: string } {
  if (mode === "practice") {
    return { applicationId: optionalSetting("APPLINK_APP_ID") ?? "APP_PRACTICE", password: "practice-key" };
  }
  return { applicationId: requireSetting("APPLINK_APP_ID"), password: requireSetting("APPLINK_API_KEY") };
}

// Reads the website addresses allowed to call our booking addresses from a browser,
// e.g. "http://localhost:3000,https://fastserial.vercel.app". Defaults to the Mac's test website.
function readWebsiteOrigins(): string[] {
  const list = optionalSetting("WEBSITE_ORIGINS") ?? "http://localhost:3000";
  return list
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

export type PricingMode = "testing" | "launch";

// Reads which prices the two offers use (Part 2, 8 Dec): "testing" (the default) = what Applink really charges
// today (৳1/day subscription, ৳2 per payment; shown in brackets on the pay buttons; Plus stops after 1 day),
// or "launch" = the planned prices only (৳10 per payment, Plus stops after 30 days, no brackets).
function readPricingMode(): PricingMode {
  const mode = (optionalSetting("PRICING") ?? "testing").toLowerCase();
  if (mode !== "testing" && mode !== "launch") throw new Error(`PRICING must be "testing" or "launch", got "${mode}".`);
  return mode;
}

// Reads an on/off setting, e.g. PREBOOK_ONLY=off.
function readOnOff(name: string, fallback: boolean): boolean {
  const value = optionalSetting(name)?.toLowerCase();
  if (value === undefined) return fallback;
  if (value === "on" || value === "off") return value === "on";
  throw new Error(`${name} must be "on" or "off", got "${value}".`);
}

// Reads where the server listens: "127.0.0.1" (only this computer, the normal case) or "0.0.0.0" (also
// phones on the same network, for the practice demo over a phone hotspot: "npm run start:hotspot").
// The real server (APPLINK_MODE=real) may only listen on 127.0.0.1, behind Caddy.
function readListenAddress(mode: ApplinkMode): string {
  const address = optionalSetting("LISTEN_ADDRESS") ?? "127.0.0.1";
  if (address !== "127.0.0.1" && address !== "0.0.0.0") {
    throw new Error(`LISTEN_ADDRESS must be 127.0.0.1 or 0.0.0.0, got "${address}".`);
  }
  if (address === "0.0.0.0" && mode === "real") {
    throw new Error("LISTEN_ADDRESS=0.0.0.0 is only allowed in practice mode. The real server listens on 127.0.0.1 behind Caddy.");
  }
  return address;
}

loadSettingsFile();

const applinkMode = readApplinkMode();

export const config = {
  port: readPort(),
  callbackSecret: readCallbackSecret(),
  applinkAppId: optionalSetting("APPLINK_APP_ID"),
  callbackLogFile: optionalSetting("CALLBACK_LOG_FILE") ?? "logs/applink-callbacks.log",
  applinkMode,
  applinkBaseUrl: readApplinkBaseUrl(applinkMode),
  // Never log or send these anywhere except to Applink.
  applinkCredentials: readApplinkCredentials(applinkMode),
  // The database. The secret key can read and change everything: server only, never logged.
  supabaseUrl: requireSetting("SUPABASE_URL"),
  supabaseSecretKey: requireSetting("SUPABASE_SECRET_KEY"),
  websiteOrigins: readWebsiteOrigins(),
  listenAddress: readListenAddress(applinkMode),
  // The two offers (Part 2): which prices, and whether "pre-book only" is offered (the user's choice: on).
  pricing: readPricingMode(),
  prebookOn: readOnOff("PREBOOK_ONLY", true),
};
