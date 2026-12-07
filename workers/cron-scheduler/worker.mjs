/**
 * Dedicated Cloudflare Cron Trigger Worker for BlackStudy (#32).
 *
 * Deployed alongside the main OpenNext Worker so `opennextjs-cloudflare build`
 * keeps `.open-next/worker.js` untouched while maintenance and scheduled
 * article publishing run reliably.
 *
 * Two schedules hit the same authenticated webhook with different tasks:
 * - every 5 minutes: flip due `scheduled` articles to `published`
 * - Sunday 03:00 UTC: link audit, IndexNow retry, discovery self-audit, telemetry prune
 */
const worker = {
  async scheduled(controller, env, ctx) {
    const secret = env.CRON_SECRET;
    if (!secret) {
      console.error("CRON_SECRET binding missing on cron-scheduler worker");
      return;
    }

    const baseUrl = (env.TARGET_BASE_URL || "https://blackstudy.pages.dev").replace(/\/+$/, "");
    const isPublishTick = controller.cron === "*/5 * * * *";
    const task = isPublishTick ? "publish" : "maintenance";
    const endpoint = `${baseUrl}/api/internal/cron?task=${task}`;
    const request = fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "User-Agent": "BlackStudyCronScheduler/1.0",
      },
    }).then(async (res) => {
      const text = await res.text();
      if (!res.ok) {
        throw new Error(`Cron webhook failed (${res.status}): ${text}`);
      }
      console.log(`BlackStudy cron (${task}) summary:`, text);
    });

    ctx.waitUntil(request);
  },
};

export default worker;
