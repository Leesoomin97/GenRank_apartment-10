import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getConfiguredSiteUrl } from "@/lib/shared/siteUrl";

export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  const siteUrl = getConfiguredSiteUrl();
  return {
    rules: { userAgent: "*", allow: "/" },
    ...(siteUrl ? { sitemap: new URL("/sitemap.xml", siteUrl).toString() } : {}),
  };
}
