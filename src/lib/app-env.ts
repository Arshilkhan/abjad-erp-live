// Which environment this deployment is: "test" when VITE_APP_ENV=test.
// Set by .env.test.local (local dev) and by the Vercel Preview environment.
// Production leaves it unset. Safe to import from client and server code.

export function appEnv(): string | undefined {
  const fromBuild = import.meta.env?.["VITE_APP_ENV"] as string | undefined;
  if (fromBuild) return fromBuild;
  return typeof process !== "undefined" ? process.env["VITE_APP_ENV"] : undefined;
}

export function isTestEnv(): boolean {
  return appEnv() === "test";
}
