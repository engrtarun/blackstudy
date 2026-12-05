import { DurableObject } from "cloudflare:workers";

const PORT = 8080;
const READY_TIMEOUT_MS = 60_000;
const INACTIVITY_MS = 30 * 60_000;

/**
 * One long-lived container for the whole site. Cloudflare starts it on the
 * first download and stops it after the inactivity window, so idle hours cost
 * nothing.
 */
export class DownloaderContainer extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.starting = null;
    if (ctx.container?.running) {
      void ctx.blockConcurrencyWhile(() =>
        ctx.container.setInactivityTimeout(INACTIVITY_MS),
      );
    }
  }

  async ensureReady() {
    const container = this.ctx.container;
    if (!container) throw new Error("No container is configured");

    if (!container.running && !this.starting) {
      this.starting = (async () => {
        const image = container.images?.base;
        if (!image) throw new Error("Container image `base` is not configured");

        container.start({
          image,
          instance: this.env.CONTAINER_INSTANCE ?? "basic",
          env: {
            PORT: String(PORT),
            DOWNLOAD_SIGNING_SECRET: this.env.DOWNLOAD_SIGNING_SECRET ?? "",
            MAX_CONCURRENT: this.env.MAX_CONCURRENT ?? "1",
            MAX_HEIGHT: this.env.MAX_HEIGHT ?? "480",
          },
          enableInternet: true,
        });
        await container.setInactivityTimeout(INACTIVITY_MS);
        await this.waitForHealth(container);
      })().finally(() => {
        this.starting = null;
      });
    }

    if (this.starting) await this.starting;
  }

  async waitForHealth(container) {
    const port = container.getTcpPort(PORT);
    const deadline = Date.now() + READY_TIMEOUT_MS;
    let lastError = "container did not answer";
    while (Date.now() < deadline) {
      try {
        const response = await port.fetch("http://container/health");
        if (response.ok) return;
        lastError = `health ${response.status}`;
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    throw new Error(`Downloader container not ready: ${lastError}`);
  }

  async forward(request) {
    const url = new URL(request.url);
    const port = this.ctx.container.getTcpPort(PORT);
    return port.fetch(`http://container${url.pathname}${url.search}`, {
      method: request.method,
      headers: request.headers,
      body: request.body,
    });
  }

  async fetch(request) {
    await this.ensureReady();
    try {
      return await this.forward(request);
    } catch {
      // The container may have been recycled between requests. Retry once
      // after a fresh start instead of surfacing a 500 to the browser.
      this.starting = null;
      await this.ensureReady();
      return this.forward(request);
    }
  }
}

const worker = {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Health belongs to the Worker, not the container: probing must not boot
    // a container (and must not time out while it cold-starts).
    if (url.pathname === "/health") {
      return Response.json({ ok: true });
    }

    if (!url.pathname.startsWith("/download/")) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }

    const id = env.DOWNLOADER.idFromName("singleton");
    return env.DOWNLOADER.get(id).fetch(request);
  },
};

export default worker;
