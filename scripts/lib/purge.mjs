/**
 * Purge just-pushed paths from the jsDelivr edge so the CDN matches GitHub
 * within seconds instead of the documented 12-hour branch cache. Without this
 * a reader's browser and the repository can disagree for half a day — the
 * inconsistency this whole pipeline exists to prevent.
 *
 * Purge is a freshness nicety, never a correctness gate: the bytes are already
 * on GitHub (and verified, where verification applies) when this runs. A
 * failed or throttled purge therefore logs a warning and lets the run end
 * green — the CDN catches up on its own expiry; content is never retracted
 * because a cache call misbehaved.
 *
 * Rate limits are per-account and undocumented in the README; purging only
 * the paths that actually changed keeps an idle sync at zero purge calls and
 * a typical sync at one or two.
 */

/** One jsDelivr purge call; never throws. Returns true when confirmed purged. */
async function purgeOne(owner, repo, path) {
  const url = `https://purge.jsdelivr.net/gh/${owner}/${repo}@main/${path}`;
  try {
    const response = await fetch(url);
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      console.warn(`purge ${path}: HTTP ${response.status} (CDN expires it naturally)`);
      return false;
    }
    const entry = body?.paths ? Object.values(body.paths)[0] : null;
    if (entry?.throttled) {
      console.warn(`purge ${path}: throttled (CDN keeps the old copy until its own expiry)`);
      return false;
    }
    console.log(`purged ${path}`);
    return true;
  } catch (error) {
    console.warn(`purge ${path} failed: ${error.message} (CDN expires it naturally)`);
    return false;
  }
}

/**
 * @param {string} repo  repository name under the blackstudy org
 * @param {string[]} paths  paths inside the repo, e.g. "subjects/dbms.json"
 */
export async function purgeChanged(repo, paths) {
  const unique = [...new Set(paths.filter((p) => typeof p === "string" && p.length > 0))];
  if (unique.length === 0) return;
  let purged = 0;
  for (const path of unique) {
    if (await purgeOne("blackstudy", repo, path)) purged += 1;
  }
  console.log(`purge ${repo}: ${purged}/${unique.length} confirmed`);
}
