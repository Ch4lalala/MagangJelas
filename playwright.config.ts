import { defineConfig } from "@playwright/test";

if (!process.env.DATABASE_URL) process.loadEnvFile();

const baseURL = `http://localhost:${process.env.PORT ?? 3000}`;

const changesJobs = ["admin.spec.ts", "alerts.spec.ts"];

export default defineConfig({
  testDir: "e2e",
  use: {
    baseURL,
    // Tes tidak pernah mengirim ke PostHog, dan web harus tetap jalan tanpanya
    launchOptions: {
      args: ["--host-resolver-rules=MAP *.posthog.com ~NOTFOUND"],
    },
  },
  // Tes admin dan alert mengubah daftar lowongan, jadi jalan setelah tes yang menghitung isinya
  projects: [
    { name: "umum", testIgnore: changesJobs },
    { name: "admin", testMatch: changesJobs, dependencies: ["umum"] },
  ],
  webServer: {
    command: "npm run dev",
    url: baseURL,
    reuseExistingServer: true,
  },
});
