import type { MetadataRoute } from "next";

// APP_URL baru ada saat aplikasinya berjalan, tidak saat build
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return {
    // Gabungan saringan hampir tidak ada habisnya, dan semua lowongan sudah ada di sitemap
    rules: { userAgent: "*", disallow: "/?" },
    sitemap: `${process.env.APP_URL}/sitemap.xml`,
  };
}
