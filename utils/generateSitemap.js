import pool from "../config/db.js";

const SITE = "https://arief.pro";

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const day = (v) => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
};

const firstImage = (raw) => {
  try {
    const list = typeof raw === "string" ? JSON.parse(raw) : raw;
    return Array.isArray(list) && typeof list[0] === "string" && list[0].startsWith("https://") ? list[0] : null;
  } catch {
    return null;
  }
};

// Lists the blog page and every post on arief.pro for search engines.
// The table's columns are updated_at and created_at (the old code asked for
// "updatedAt", which does not exist, so this address always failed).
export default async function generateBlogSitemap(req, res) {
  try {
    const [blogs] = await pool.query(
      "SELECT slug, date, created_at, updated_at, images FROM blogs ORDER BY date DESC"
    );

    const newest = blogs.map((b) => day(b.updated_at) || day(b.date)).filter(Boolean).sort().pop();
    const entries = [
      `  <url>\n    <loc>${SITE}/blogs</loc>${newest ? `\n    <lastmod>${newest}</lastmod>` : ""}\n    <priority>0.9</priority>\n  </url>`,
      ...blogs
        .filter((b) => b.slug)
        .map((b) => {
          const lastmod = day(b.updated_at) || day(b.date) || day(b.created_at);
          const image = firstImage(b.images);
          return (
            `  <url>\n    <loc>${SITE}/blogs/slug/${esc(b.slug)}</loc>` +
            (lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : "") +
            `\n    <priority>0.8</priority>` +
            (image ? `\n    <image:image>\n      <image:loc>${esc(image)}</image:loc>\n    </image:image>` : "") +
            `\n  </url>`
          );
        }),
    ];

    const sitemap =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
      `${entries.join("\n")}\n</urlset>\n`;

    res.header("Content-Type", "application/xml; charset=utf-8");
    res.header("Cache-Control", "public, max-age=3600");
    res.send(sitemap);
  } catch (error) {
    console.error("❌ Error generating blog sitemap:", error);
    res.status(500).send("Failed to generate blog sitemap");
  }
}
