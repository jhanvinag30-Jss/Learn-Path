// Single entry point for every AI feature. Routes call these functions and never touch a vendor.
// Provider selection: AI_PROVIDER=anthropic|sample (default: anthropic if ANTHROPIC_API_KEY is set, else sample).
// If a real provider fails, we transparently fall back to the sample provider so the app keeps working.
import { mockProvider } from './mockProvider.js';
import { anthropicProvider } from './anthropicProvider.js';
import { normalizeRoadmap, normalizeQuiz } from './normalize.js';

const providers = { sample: mockProvider, mock: mockProvider, anthropic: anthropicProvider };

export function activeProvider() {
  const wanted = (process.env.AI_PROVIDER || '').toLowerCase();
  if (wanted && providers[wanted]) {
    if (wanted === 'anthropic' && !process.env.ANTHROPIC_API_KEY) return mockProvider;
    return providers[wanted];
  }
  return process.env.ANTHROPIC_API_KEY ? anthropicProvider : mockProvider;
}

export const aiStatus = () => {
  const p = activeProvider();
  return { provider: p.name, label: p.label, live: p.name !== 'sample' };
};

async function withFallback(fn, fallbackFn) {
  const p = activeProvider();
  try {
    return { result: await fn(p), provider: p.name };
  } catch (err) {
    if (p === mockProvider) throw err;
    console.warn(`[ai] ${p.name} failed (${err.message}); falling back to sample provider`);
    return { result: await fallbackFn(mockProvider), provider: 'sample (fallback)' };
  }
}

export async function generateRoadmap(input) {
  const meta = { skillLevel: ['beginner', 'intermediate', 'advanced'].includes(input.skillLevel) ? input.skillLevel : 'beginner', weeklyHours: input.weeklyHours };
  const { result, provider } = await withFallback(
    async (p) => normalizeRoadmap(await p.generatePath(input), meta),
    async (p) => normalizeRoadmap(await p.generatePath(input), meta),
  );
  return { roadmap: result, provider };
}

export async function generateQuiz(ctx) {
  const { result } = await withFallback(
    async (p) => normalizeQuiz(await p.generateQuiz(ctx)),
    async (p) => normalizeQuiz(await p.generateQuiz(ctx)),
  );
  return result;
}

export async function askTutor(ctx) {
  const { result } = await withFallback((p) => p.tutor(ctx), (p) => p.tutor(ctx));
  return result;
}
