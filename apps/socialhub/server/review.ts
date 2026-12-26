import {adapterFor} from './providers/index.ts';
import type {Platform} from '../shared/schema.ts';

export interface ReviewFinding {
  code: string;
  severity: 'block' | 'warn';
  message: string;
  platform?: string;
}

export interface ReviewResult {
  verdict: 'approve' | 'review' | 'block';
  findings: ReviewFinding[];
}

const HYPE = ['guaranteed', '100% free', 'get rich', 'free money', 'no risk', 'act now'];
const REQUIRES_MEDIA: Platform[] = ['Instagram', 'YouTube', 'TikTok', 'Pinterest'];

/**
 * Deterministic preflight reviewer. No model, no guessing: the same post always gets
 * the same verdict, and every finding names a rule the operator can check.
 *  - block: something that cannot publish (empty, too long for the platform, media missing)
 *  - warn:  something a human should look at before it goes out
 *  - approve: nothing to flag; `autoApprove` on publish only proceeds on this verdict.
 */
export function reviewPost(input: {caption: string; mediaId?: string | null; platforms: Platform[]; targets?: Record<string, Record<string, string>>; hasTitle?: boolean}): ReviewResult {
  const findings: ReviewFinding[] = [];
  const caption = (input.caption ?? '').trim();
  const hasMedia = Boolean(input.mediaId);

  if (!caption && !hasMedia) findings.push({code: 'empty', severity: 'block', message: 'A post needs text or media'});

  for (const platform of input.platforms) {
    const adapter = adapterFor(platform);
    if (caption.length > adapter.limits.maxChars) {
      findings.push({code: 'too_long', severity: 'block', platform, message: `${caption.length} characters; ${platform} allows ${adapter.limits.maxChars}`});
    }
    if (REQUIRES_MEDIA.includes(platform) && !hasMedia) {
      findings.push({code: 'media_required', severity: 'block', platform, message: `${platform} needs an image or video`});
    }
    const targetProblem = adapter.validateTarget?.(input.targets?.[platform] ?? {});
    if (targetProblem) findings.push({code: 'target_missing', severity: 'block', platform, message: targetProblem});
  }

  if (caption.length > 20) {
    const letters = caption.replace(/[^A-Za-z]/g, '');
    const upper = caption.replace(/[^A-Z]/g, '').length;
    if (letters.length > 10 && upper / letters.length > 0.7) findings.push({code: 'all_caps', severity: 'warn', message: 'Mostly capital letters reads as shouting'});
  }
  const hashtags = caption.match(/#[\p{L}\p{N}_]+/gu) ?? [];
  if (hashtags.length > 5) findings.push({code: 'too_many_hashtags', severity: 'warn', message: `${hashtags.length} hashtags; more than 5 reads as spam`});
  if (/https?:\/\//i.test(caption)) findings.push({code: 'link_in_caption', severity: 'warn', message: 'A link in the caption; some platforms suppress reach'});
  const lower = caption.toLowerCase();
  const hype = HYPE.find((word) => lower.includes(word));
  if (hype) findings.push({code: 'hype_claim', severity: 'warn', message: `Contains a claim worth checking: "${hype}"`});
  if (!caption && hasMedia && !input.hasTitle) findings.push({code: 'no_title', severity: 'warn', message: 'Media-only post without a title'});

  const verdict: ReviewResult['verdict'] = findings.some((f) => f.severity === 'block') ? 'block' : findings.length ? 'review' : 'approve';
  return {verdict, findings};
}
