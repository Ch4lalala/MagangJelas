import type { MetadataRoute } from "next";
import { listOpenJobSlugs } from "@/db/jobs";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const slugs = await listOpenJobSlugs();
  return [
    "/",
    "/aturan-lowongan",
    "/privasi",
    ...slugs.map((slug) => `/lowongan/${slug}`),
  ].map((path) => ({ url: `${process.env.APP_URL}${path}` }));
}
