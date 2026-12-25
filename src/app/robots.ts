import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/login", "/legal/"],
        disallow: [
          "/home",
          "/search",
          "/profiles/",
          "/interests",
          "/shortlist",
          "/chats",
          "/notifications",
          "/me",
          "/family",
          "/safety",
          "/manage/",
          "/onboarding",
          "/admin",
          "/api/",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
