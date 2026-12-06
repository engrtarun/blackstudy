/**
 * Dedicated Cloudflare Cron Trigger Worker for BlackStudy (#32).
 *
 * Deployed alongside the main OpenNext Worker so `opennextjs-cloudflare build`
 * keeps `.open-next/worker.js` untouched while weekly maintenance runs reliably.
 */
const worker = {
  async scheduled(_controller, env, ctx) {
    const secret = env.CRON_SECRET;
    if (!secret) {
      console.error("CRON_SECRET binding missing on cron-scheduler worker");
      return;
    }

    const baseUrl = (env.TARGET_BASE_URL || "https://blackstudy.pages.dev").replace(/\/+$/, "");
    const task = fetch(`${baseUrl}/api/internal/cron`, {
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
      console.log("BlackStudy weekly cron summary:", text);
    });

    ctx.waitUntil(task);
  },
};

export default worker;
