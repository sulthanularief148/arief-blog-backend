# Blog posts

New posts for [arief.pro/blogs](https://arief.pro/blogs) are added here as JSON files and published by the **Publish blog post** GitHub Action (`.github/workflows/publish-blog-post.yml`).

## Daily flow

1. A new post is added as `posts/ready/YYYY-MM-DD-short-name.json` in a pull request.
2. The Action checks the file on the pull request (fields, category, plain text). Nothing is published yet.
3. Read the post in the pull request. **Merging it into `main` publishes the post** on arief.pro, and the blog server emails every newsletter subscriber about it.
4. A post whose slug is already live is skipped, so a second merge or a re-run never sends a second email.

To publish one file again by hand (for example after a failed run), open **Actions → Publish blog post → Run workflow** and enter the file path.

## One-time setup

In GitHub, open the repo **Settings → Secrets and variables → Actions → New repository secret** and add:

| Secret | Value |
|---|---|
| `BLOG_ADMIN_USERNAME` | the same admin username as `ADMIN_USERNAME` on Vercel |
| `BLOG_ADMIN_PASSWORD` | the same admin password as `ADMIN_PASSWORD` on Vercel |

Optional variable (Variables tab): `BLOG_API_URL`, only if the API moves from `https://arief-blog-backend-phi.vercel.app`.

## Post file format

See `posts/example-post.json`. Fields:

- `title`: the slug (web address) is made from it.
- `description`: one or two sentences, shown on the blog card and in the email.
- `author`: always `Sulthanul Arief M`.
- `date`: `YYYY-MM-DD`.
- `category`: `Technology`, `Education`, `Health`, `Lifestyle` or `Self-Improvement`.
- `images`: list of https image URLs; the first is the cover.
- `content`: list of sections, each `{ "subHeading", "description", "image" }`. A description can use this small set of formatting, which arief.pro shows properly:
  - a blank line (`\n\n`) starts a new paragraph
  - lines starting with `- ` make a bullet list, `1. ` `2. ` a numbered list
  - `### ` makes a small heading inside the section
  - `> ` makes a quote (good for a Qur'an verse or hadith)
  - `**bold**`, `*italic*`, `` `code` `` and `[link text](https://...)`

  Code blocks, tables and HTML are rejected by the check, because the site can't show them.

Check a file locally without publishing:

```bash
node scripts/publish-post.mjs --dry-run posts/ready/2026-12-11-my-post.json
```
