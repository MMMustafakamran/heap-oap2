/** Page group "genui": per-page handlers (page id -> handler), finding data from assignment.json (quickstart.actions.ts). */
import { type PageActionHandler } from '../core/types';
import { runStandardAction, sendPrompt } from '../core/actions';
import { FINDING_NOTES, writeFindingNote } from './quickstart.actions';

const withNote =
  (id: string): PageActionHandler =>
  async (page, config, root, ctx) => {
    try {
      await runStandardAction(page, config, root, ctx);
    } finally {
      await writeFindingNote(page, FINDING_NOTES[id], `finding-${config.id}.txt`);
    }
  };

/** Card-only replies (MCP app iframe, A2UI surface): the agent answers with a rendered card and no
 * text, so wait for the card instead of an assistant text message. */
const runCardReply: PageActionHandler = async (page, config, _root, ctx) => {
  await sendPrompt(page, config.prompt ?? '', { timeoutMs: 20_000 });
  const ok = await page
    .waitForFunction(
      () =>
        !!document.querySelector('iframe, [class*="a2ui" i], [data-a2ui], [class*="surface" i]') ||
        /Key Metrics|Revenue|Churn/i.test(document.body.innerText.split('Show me a small dashboard').pop() ?? '') ||
        /\d+\s*°/.test(document.body.innerText),
      null,
      { timeout: 90_000 },
    )
    .then(() => true)
    .catch(() => false);
  if (!ok) ctx.fail('No card rendered for the prompt');
  await page.waitForTimeout(8000);
};

export const ACTIONS_GENUI: Record<string, PageActionHandler> = {
  'tool-based': runCardReply,
  'mcp-apps': runCardReply,
  'state-rendering': withNote('state-rendering'),
};
