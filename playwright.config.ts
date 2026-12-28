import { defineConfig } from "@playwright/test";

if (!process.env.DATABASE_URL) process.loadEnvFile();

const baseURL = `http://localhost:${process.env.PORT ?? 3000}`;

export default defineConfig({
  testDir: "e2e",
  use: { baseURL },
  // Tes admin mengubah daftar lowongan, jadi jalan setelah tes yang menghitung isinya
  projects: [
    { name: "umum", testIgnore: "admin.spec.ts" },
    { name: "admin", testMatch: "admin.spec.ts", dependencies: ["umum"] },
  ],
  webServer: {
    command: "npm run dev",
    url: baseURL,
    reuseExistingServer: true,
  },
});
