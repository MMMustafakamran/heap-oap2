/** Page group "chat": per-page handlers (page id -> handler), finding data from assignment.json (quickstart.actions.ts). */
import { type PageActionHandler, type PageRecordConfig } from '../core/types';
import { runStandardAction, sendPrompt } from '../core/actions';
import { sleep } from '../core/overlays/cursor';
import { checkpoint, mark } from '../core/timeline';
import { FINDING_NOTES, writeFindingNote } from './quickstart.actions';
import { glideClick, glideTo } from '../core/glide-click';
import { type Page } from 'playwright';

async function withFinding(page: Page, config: PageRecordConfig, run: () => Promise<void>) {
  try {
    await run();
  } finally {
    await writeFindingNote(page, FINDING_NOTES[config.id], `finding-${config.id}.txt`);
  }
}

/** Agent Config: switch tone to enthusiastic, then ask. */
const runAgentConfig: PageActionHandler = async (page, config, root, ctx) =>
  withFinding(page, config, async () => {
    const tone = page.getByLabel('Tone');
    await tone.waitFor({ state: 'visible', timeout: 15000 });
    mark('action', 'tone enthusiastic');
    await tone.selectOption('enthusiastic');
    await sleep(1200);
    await runStandardAction(page, config, root, ctx);
  });

/** Slots: the doc's welcome-screen button sends the message through the chat. */
const runSlots: PageActionHandler = async (page, _config, _root, ctx) => {
  const btn = page.getByRole('button', { name: 'Show my open tickets' });
  await btn.waitFor({ state: 'visible', timeout: 15000 });
  await sleep(1500);
  mark('click', 'welcome-screen button');
  await glideClick(page, btn);
  const reply = page.locator('[data-testid="copilot-assistant-message"]').last();
  const ok = await reply.waitFor({ state: 'visible', timeout: 60000 }).then(() => true).catch(() => false);
  if (!ok) ctx.fail('The welcome-screen button sent nothing / no reply');
  else await glideTo(page, reply, 4000);
};

/** Headless UI: the doc's own <input aria-label="Message"> + Send, replies as <article data-role="assistant">. */
const runHeadless: PageActionHandler = async (page, config, _root, ctx) => {
  await sendPrompt(page, config.prompt, {
    inputSelector: 'input[aria-label="Message"]',
    submitSelector: 'button[type="submit"]',
    messageSelector: 'article[data-role="assistant"]',
    timeoutMs: 15000,
  });
  const ok = await page
    .waitForFunction(() => [...document.querySelectorAll('article[data-role="assistant"]')].some((a) => (a.textContent ?? '').trim().length > 2), null, { timeout: 60000 })
    .then(() => true)
    .catch(() => false);
  if (!ok) ctx.fail('No assistant reply rendered in the headless chat');
  else await glideTo(page, page.locator('article[data-role="assistant"]').last(), 3000);
};

/** Inspector: chat once, then open the Inspector launcher (cpk-web-inspector). */
const runInspector: PageActionHandler = async (page, config, root, ctx) => {
  await runStandardAction(page, config, root, ctx);
  const insp = page.locator('cpk-web-inspector').first();
  const there = (await insp.count()) > 0;
  void checkpoint('inspector', 'the Inspector launcher is on the page', async () => there);
  if (!there) return ctx.fail('No Inspector on the page in the Vue dev build');
  const box = await insp.boundingBox().catch(() => null);
  if (box) {
    mark('click', 'Inspector');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await sleep(5000);
  }
};

export const ACTIONS_CHAT: Record<string, PageActionHandler> = {
  slots: runSlots,
  'headless-ui': runHeadless,
  'agent-config': runAgentConfig,
  inspector: runInspector,
};
