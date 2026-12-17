import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

export interface RunGameQaOptions {
  gameDir: string;
  mode?: 'screenshot' | 'smoke' | 'web-mobile';
  peacefulMode?: boolean;
  timeoutMs?: number;
  saveScreenshotPath?: string;
}

export interface ViewportQaSummary {
  viewport: { width: number; height: number };
  hasCanvas: boolean;
  canvasSize: { width: number; height: number } | null;
  horizontalOverflow: boolean;
  pageErrors: string[];
  consoleErrors: string[];
  failedRequests: string[];
}

export interface LocalGameQaResult {
  passed: boolean;
  mode: 'screenshot' | 'smoke' | 'web-mobile';
  peacefulMode: boolean;
  desktop: ViewportQaSummary;
  mobile?: ViewportQaSummary;
  screenshotBase64?: string;
  savedScreenshotPath?: string;
  durationMs: number;
  notes: string[];
}

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.wasm': 'application/wasm',
};

function startStaticGameServer(gameDir: string): Promise<{ server: http.Server; url: string }> {
  const root = path.resolve(gameDir);
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const cleanPath = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
      const fullPath = path.resolve(root, cleanPath);

      if (!fullPath.startsWith(root) || !fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }

      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      fs.createReadStream(fullPath).pipe(res);
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Failed to bind local QA server'));
        return;
      }
      resolve({ server, url: `http://127.0.0.1:${addr.port}/` });
    });
  });
}

async function loadPlaywright(): Promise<{
  chromium: {
    launch: (opts: Record<string, unknown>) => Promise<{
      newContext: (opts: Record<string, unknown>) => Promise<{
        newPage: () => Promise<any>;
        close: () => Promise<void>;
      }>;
      close: () => Promise<void>;
    }>;
  };
}> {
  try {
    const modName = 'playwright';
    const pw = await import(modName);
    if (pw?.chromium) return pw;
    if (pw?.default?.chromium) return pw.default;
  } catch {
    // fall through to clear installation message
  }
  throw new Error(
    'Playwright is not installed in this environment. Install it once with `npm install -D playwright && npx playwright install chromium` to run local browser QA.'
  );
}

async function runViewportCheck(
  browser: Awaited<ReturnType<Awaited<ReturnType<typeof loadPlaywright>>['chromium']['launch']>>,
  url: string,
  viewport: { width: number; height: number },
  options: { isMobile: boolean; runInputSmoke: boolean; timeoutMs: number }
): Promise<{ summary: ViewportQaSummary; screenshotBuffer?: Buffer }> {
  const context = await browser.newContext({
    viewport,
    isMobile: options.isMobile,
    hasTouch: options.isMobile,
  });
  const page = await context.newPage();

  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  const failedRequests: string[] = [];

  page.on('pageerror', (err: Error) => pageErrors.push(err.message || String(err)));
  page.on('console', (msg: { type: () => string; text: () => string }) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('response', (res: { status: () => number; url: () => string }) => {
    if (res.status() >= 400 && !res.url().endsWith('/favicon.ico')) {
      failedRequests.push(`${res.status()} ${res.url()}`);
    }
  });

  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: options.timeoutMs });
    await page.waitForTimeout(1500);

    if (options.runInputSmoke) {
      // Attempt to click a visible Start/Play button if present
      const startBtn = page.locator(
        'button:has-text("Play"), button:has-text("Start"), #start-btn, [data-action="start"]'
      );
      if ((await startBtn.count()) > 0 && (await startBtn.first().isVisible())) {
        await startBtn.first().click({ timeout: 2000 }).catch(() => {});
        await page.waitForTimeout(800);
      }

      if (!options.isMobile) {
        await page.keyboard.press('Space').catch(() => {});
        await page.keyboard.down('ArrowRight').catch(() => {});
        await page.waitForTimeout(350);
        await page.keyboard.up('ArrowRight').catch(() => {});
        await page.waitForTimeout(250);
      }
    }

    const metrics = await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      const rect = canvas ? canvas.getBoundingClientRect() : null;
      return {
        hasCanvas: Boolean(canvas && rect && rect.width >= 100 && rect.height >= 100),
        canvasSize: rect ? { width: Math.round(rect.width), height: Math.round(rect.height) } : null,
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 4,
      };
    });

    const screenshotBuffer: Buffer = await page.screenshot({ type: 'jpeg', quality: 82 });

    return {
      summary: {
        viewport,
        hasCanvas: metrics.hasCanvas,
        canvasSize: metrics.canvasSize,
        horizontalOverflow: metrics.horizontalOverflow,
        pageErrors,
        consoleErrors,
        failedRequests,
      },
      screenshotBuffer,
    };
  } finally {
    await context.close();
  }
}

export async function runLocalGameQa(options: RunGameQaOptions): Promise<LocalGameQaResult> {
  const start = Date.now();
  const mode = options.mode || 'smoke';
  const peacefulMode = Boolean(options.peacefulMode);
  const timeoutMs = options.timeoutMs ?? 25_000;
  const notes: string[] = [];

  const pw = await loadPlaywright();
  const { server, url } = await startStaticGameServer(options.gameDir);

  let browser;
  try {
    const launchArgs = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'];
    try {
      browser = await pw.chromium.launch({
        headless: true,
        args: launchArgs,
      });
    } catch (primaryErr) {
      try {
        browser = await pw.chromium.launch({
          headless: true,
          channel: 'chrome',
          args: launchArgs,
        });
        notes.push('Launched system Chrome channel because Playwright Chromium binary was not installed.');
      } catch {
        throw primaryErr;
      }
    }

    const desktopViewport =
      mode === 'screenshot' ? { width: 960, height: 540 } : { width: 1280, height: 720 };
    const desktopRun = await runViewportCheck(browser, url, desktopViewport, {
      isMobile: false,
      runInputSmoke: mode !== 'screenshot',
      timeoutMs,
    });

    let mobileRun: Awaited<ReturnType<typeof runViewportCheck>> | undefined;
    if (mode === 'web-mobile') {
      mobileRun = await runViewportCheck(browser, url, { width: 390, height: 844 }, {
        isMobile: true,
        runInputSmoke: true,
        timeoutMs,
      });
    }

    let savedScreenshotPath: string | undefined;
    if (options.saveScreenshotPath && desktopRun.screenshotBuffer) {
      const outPath = path.resolve(options.saveScreenshotPath);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, desktopRun.screenshotBuffer);
      savedScreenshotPath = outPath;
    }

    if (peacefulMode) {
      notes.push('Peaceful/exploration mode active: defeat/Game Over checks relaxed.');
    }

    const desktopOk =
      desktopRun.summary.hasCanvas &&
      desktopRun.summary.pageErrors.length === 0 &&
      desktopRun.summary.failedRequests.length === 0;
    const mobileOk = mobileRun
      ? mobileRun.summary.hasCanvas &&
        mobileRun.summary.pageErrors.length === 0 &&
        !mobileRun.summary.horizontalOverflow
      : true;

    return {
      passed: desktopOk && mobileOk,
      mode,
      peacefulMode,
      desktop: desktopRun.summary,
      mobile: mobileRun?.summary,
      screenshotBase64: desktopRun.screenshotBuffer?.toString('base64'),
      savedScreenshotPath,
      durationMs: Date.now() - start,
      notes,
    };
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}
