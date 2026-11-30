import type { Outcome } from '../data/scoring';
import { asset } from './asset';

export const outcomeImages: Record<Outcome, string> = {
  'Built to Scale': asset('/img/result/result0.webp'),
  'Fast but Fragile': asset('/img/result/result1.webp'),
  'Trusted Operator': asset('/img/result/result2.webp'),
  'Stuck in Neutral': asset('/img/result/result3.webp'),
};

// Kept so the decoded image stays in memory: the screen then shows it without decoding it mid-animation.
const preloaded = new Map<Outcome, HTMLImageElement>();

/**
 * The outcome is known as soon as the last question is answered: fetch and decode its image while the player
 * reads the feedback. Undoing that answer and picking another one preloads the new outcome the same way.
 */
export function preloadOutcomeImage(outcome: Outcome) {
  if (preloaded.has(outcome)) return;
  const image = new Image();
  image.src = outcomeImages[outcome];
  image.decode().catch(() => undefined);
  preloaded.set(outcome, image);
}
