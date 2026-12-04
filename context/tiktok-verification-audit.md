# TikTok URL Prefix Verification Audit

**Date:** 2026-12-05  
**Target File:** `public/tiktok3KBRFeICuZgBEEoivfalHAJ18uyWQD15.txt`  
**Expected URL:** `https://klipet.vercel.app/tiktok3KBRFeICuZgBEEoivfalHAJ18uyWQD15.txt`  
**Observed Status:** `HTTP/2 404` (`x-matched-path: /404`, `content-disposition: inline; filename="404"`)

---

## Exact Cause

**The live production deployment on `https://klipet.vercel.app` does not include commit `93aadaa`**, which is the commit that added `public/tiktok3KBRFeICuZgBEEoivfalHAJ18uyWQD15.txt`.

### Evidence
- `public/tiktok3KBRFeICuZgBEEoivfalHAJ18uyWQD15.txt` was added in commit `93aadaa` (`feat: add multi-step user onboarding flow and api endpoints`) on `main` (and `origin/main` is at `93aadaa`).
- Probing other routes introduced in the exact same commit (`93aadaa`) on the live domain also returns `HTTP/2 404` with the identical 404 response `etag`:
  - `https://klipet.vercel.app/api/onboarding/company` → `404` (`etag: "46ac2a7c8088b4e05f86a05b75c70dbf"`)
  - `https://klipet.vercel.app/onboarding/username` → `404` (`etag: "46ac2a7c8088b4e05f86a05b75c70dbf"`)
- Therefore, the issue is not Next.js static file serving, `proxy.ts`, `next.config.ts`, or `app/not-found.tsx`—the deployment currently serving `https://klipet.vercel.app` is from an older commit (or another branch), likely because the Vercel build for `93aadaa` failed or has not been promoted to production.

---

## Checklist Findings

1. **Next.js Project Root `public/` Directory:**
   - **Confirmed.** `public/tiktok3KBRFeICuZgBEEoivfalHAJ18uyWQD15.txt` (68 bytes) is present in `/home/girma/Desktop/klipet/public/` at the Next.js project root alongside `app/` and `next.config.ts`, and is tracked in Git (`git ls-files`).

2. **`next.config.ts`:**
   - **No blocking rules.** Contains `cacheComponents: true`, `partialPrefetching: true`, `images.remotePatterns`, and `turbopack` CSS loader rules. No `rewrites`, `redirects`, `basePath`, or `output` overrides.

3. **`middleware.ts` / `proxy.ts`:**
   - **No interception.** `middleware.ts`/`middleware.js` does not exist; Next.js 16 uses `proxy.ts` at the project root.
   - `proxy.ts` exports `config.matcher` scoped only to `["/", "/clips/:path*", "/wallet/:path*", "/profile/:path*", "/appeals/:path*", "/support/:path*", "/brand/:path*", "/admin/:path*", "/sign-in", "/sign-up", "/sign-up/brand"]`. It does not match `/tiktok3KBRFeICuZgBEEoivfalHAJ18uyWQD15.txt`.

4. **`vercel.json`:**
   - **Not present.** No `vercel.json` exists in the repository, so there are no custom Vercel rewrites or routing rules.

5. **Custom 404 Handling & Catch-All Routes:**
   - `app/not-found.tsx` and `app/report/[publicReportToken]/not-found.tsx` exist.
   - No catch-all routes (`[...slug]`) exist in `app/`.
   - The `404` response from `https://klipet.vercel.app/tiktok3KBRFeICuZgBEEoivfalHAJ18uyWQD15.txt` is simply Next.js/Vercel serving `app/not-found.tsx` because the file does not exist in the currently deployed build.

6. **GitHub Branch & Vercel Deployment:**
   - Local `main` and `origin/main` (`https://github.com/girmatesfaye/klipet.git`) are both at `93aadaa`.
   - No `.vercel/` directory is present locally, so Vercel project settings (production branch, root directory, and build logs) must be checked in the Vercel Dashboard.

---

## Next Steps
1. Open the **Vercel Dashboard** for the `klipet` project and check the **Deployments** tab for commit `93aadaa` (or the latest deployment).
2. If the build for `93aadaa` failed, inspect the build logs, fix the build error, and redeploy.
3. Verify in **Project Settings → Git** that the Production Branch is `main` and **Project Settings → General** that the Root Directory is `.` (project root).
