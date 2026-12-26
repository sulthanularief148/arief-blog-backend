// Publishes blog posts saved as JSON files to the blog API.
//
//   node scripts/publish-post.mjs --dry-run posts/ready/2026-12-11-my-post.json
//   node scripts/publish-post.mjs posts/ready/2026-12-11-my-post.json
//
// --dry-run only checks the files and prints a summary. Nothing is sent.
// A real run needs BLOG_ADMIN_USERNAME and BLOG_ADMIN_PASSWORD in the environment
// (GitHub Actions secrets). BLOG_API_URL is optional.
//
// Publishing a post also emails every newsletter subscriber (see addBlog in
// controllers/blogController.js), so a post whose slug is already live is skipped.

import fs from "node:fs";
import slugify from "slugify";

const API_URL = (process.env.BLOG_API_URL || "https://arief-blog-backend-phi.vercel.app").replace(/\/+$/, "");
const CATEGORIES = ["Technology", "Education", "Health", "Lifestyle", "Self-Improvement"];
const AUTHOR = "Sulthanul Arief M";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const files = args.filter((a) => a !== "--dry-run");

function makeSlug(title) {
  // Same call the server uses in addBlog, so the check below looks up the right post.
  return slugify(title, { lower: true, strict: true });
}

function isHttpsUrl(value) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

// The site (arief.pro) renders a small, safe part of Markdown inside each section:
// paragraphs (blank line), "- " bullets, "1. " numbered lists, "### " small headings,
// "> " quotes, **bold**, *italic*, `code` and [links](https://...).
// Anything else would show up as raw symbols on the page, so the check rejects it.
function unsupportedFormatting(text) {
  if (/```/.test(text)) return "code blocks (```) are not shown by the site";
  if (/^\s*\|.*\|\s*$/m.test(text)) return "tables are not shown by the site; use a list instead";
  if (/<\/?[a-z][^>]*>/i.test(text)) return "HTML tags are not allowed; use the supported Markdown instead";
  if (/^\s*#\s/m.test(text)) return 'use "### " for a small heading inside a section (the section title is already the main heading)';
  if (/^\s*#{5,}\s/m.test(text)) return 'use "### " for a small heading inside a section';
  if (/__[^_]+__/.test(text)) return "use **bold** instead of __bold__";
  if (/\[[^\]]+\]\((?!https:\/\/)[^)]*\)/.test(text)) return "links must start with https://";
  return null;
}

export function validatePost(post) {
  const errors = [];
  const isText = (v) => typeof v === "string" && v.trim().length > 0;

  if (!post || typeof post !== "object" || Array.isArray(post)) {
    return ["The file must hold one JSON object (one post)."];
  }
  if (!isText(post.title) || post.title.length > 255) errors.push("title: needs 1 to 255 characters.");
  if (!isText(post.description)) errors.push("description: is missing.");
  if (post.author !== AUTHOR) errors.push(`author: must be "${AUTHOR}".`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(post.date || "")) errors.push("date: must look like 2026-12-11.");
  if (!CATEGORIES.includes(post.category)) errors.push(`category: must be one of ${CATEGORIES.join(", ")}.`);

  if (!Array.isArray(post.images) || post.images.length === 0) {
    errors.push("images: needs at least one image URL (the first is the cover).");
  } else if (!post.images.every(isHttpsUrl)) {
    errors.push("images: every entry must be an https URL.");
  }

  if (!Array.isArray(post.content) || post.content.length < 3) {
    errors.push("content: needs an array of at least 3 sections.");
  } else {
    post.content.forEach((section, i) => {
      const where = `content[${i}]`;
      if (!isText(section?.subHeading)) errors.push(`${where}.subHeading: is missing.`);
      if (!isText(section?.description)) errors.push(`${where}.description: is missing.`);
      else {
        const problem = unsupportedFormatting(section.description);
        if (problem) errors.push(`${where}.description: ${problem}.`);
      }
      if (section?.image !== undefined && !isHttpsUrl(section.image)) errors.push(`${where}.image: must be an https URL.`);
    });
  }

  if (isText(post.title)) {
    const slug = makeSlug(post.title);
    if (!slug) errors.push("title: gives an empty slug.");
    if (slug.length > 200) errors.push("title: slug is longer than 200 characters.");
  }
  return errors;
}

function wordCount(post) {
  return post.content.reduce((n, s) => n + s.description.trim().split(/\s+/).length, 0);
}

async function isLive(slug) {
  const res = await fetch(`${API_URL}/api/blogs/slug/${encodeURIComponent(slug)}`);
  if (res.status === 404) return false;
  if (res.ok) return true;
  throw new Error(`Could not check whether "${slug}" is live (HTTP ${res.status}).`);
}

async function login() {
  const username = process.env.BLOG_ADMIN_USERNAME;
  const password = process.env.BLOG_ADMIN_PASSWORD;
  if (!username || !password) {
    throw new Error("BLOG_ADMIN_USERNAME and BLOG_ADMIN_PASSWORD must be set as repository secrets.");
  }
  const res = await fetch(`${API_URL}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.token) throw new Error(`Admin login failed (HTTP ${res.status}).`);
  return body.token;
}

async function publish(post, token) {
  const { title, description, author, date, images, content, category } = post;
  const res = await fetch(`${API_URL}/api/blogs`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ title, description, author, date, images, content, category }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Publish failed (HTTP ${res.status}): ${body.error || body.message || "no message"}`);
  return body;
}

async function main() {
  if (files.length === 0) {
    console.log("No post files given. Nothing to do.");
    return;
  }

  const posts = [];
  let failed = false;
  for (const file of files) {
    let post;
    try {
      post = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch (err) {
      console.error(`✗ ${file}: not valid JSON (${err.message})`);
      failed = true;
      continue;
    }
    const errors = validatePost(post);
    if (errors.length) {
      console.error(`✗ ${file}`);
      errors.forEach((e) => console.error(`    ${e}`));
      failed = true;
      continue;
    }
    const slug = makeSlug(post.title);
    console.log(`✓ ${file}\n    "${post.title}"\n    ${post.category} · ${post.date} · ${post.content.length} sections · ${wordCount(post)} words\n    https://arief.pro/blogs/slug/${slug}`);
    posts.push({ file, post, slug });
  }
  if (failed) process.exit(1);
  if (dryRun) {
    console.log("\nDry run: nothing was published.");
    return;
  }

  let token;
  for (const { file, post, slug } of posts) {
    if (await isLive(slug)) {
      console.log(`↷ ${file}: "${slug}" is already live, skipped (no second email).`);
      continue;
    }
    token ??= await login();
    const result = await publish(post, token);
    console.log(`🚀 Published ${file} → https://arief.pro/blogs/slug/${result.results?.[0]?.slug || slug}`);
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
