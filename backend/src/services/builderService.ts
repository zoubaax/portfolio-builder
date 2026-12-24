import OpenAI from 'openai';
import * as patchModule from 'fast-json-patch';
import { builderContext } from '../../../shared/portfolioSecurity.js';
import { portfolioSchema } from '../schemas/portfolio.js';
import { SecurityError } from '../utils/securityConfig.js';
import { BUILDER_INSTRUCTIONS } from './builderPrompt.js';
import { prepareBuilderSource } from './builderSource.js';

const jsonpatch: typeof patchModule = (patchModule as any).default || patchModule;
type Client = { client: OpenAI; model: string } | null;
const invalidOutput = () => new SecurityError('INVALID_AI_OUTPUT', 'The builder returned an invalid update. Your portfolio was not changed.', 502);

export function parseBuilderJson(text: string): unknown {
  try { return JSON.parse(text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')); }
  catch { throw invalidOutput(); }
}

export function stripHeavyBase64(value: any): any {
  if (typeof value === 'string' && value.startsWith('data:image/')) return '[ASSET_OMITTED]';
  if (Array.isArray(value)) return value.map(stripHeavyBase64);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, stripHeavyBase64(item)]));
  return value;
}

export function validateBuilderDocument(value: unknown) {
  const clean = builderContext(value);
  const result = portfolioSchema.safeParse(clean);
  if (!result.success || JSON.stringify(clean).includes('[ASSET_OMITTED]') || JSON.stringify(clean).includes('[TRUNCATED')) throw invalidOutput();
  return clean as typeof result.data;
}

export async function editPortfolio(ai: Client, current: any, prompt: string, onChunk: (text: string) => void, sectionId?: string) {
  if (!ai) throw new SecurityError('AI_CONFIGURATION_REQUIRED', 'Configure an AI provider before using the builder.');
  const source = validateBuilderDocument(prepareBuilderSource(current));
  if (sectionId && !source.sections?.some((section: any) => section.id === sectionId)) throw invalidOutput();
  const stream = await ai.client.chat.completions.create({
    model: ai.model, temperature: 0, stream: true,
    messages: [
      { role: 'system', content: `${BUILDER_INSTRUCTIONS}\nReturn an RFC 6902 JSON Patch array. Use add for missing properties. Return [] if no change is needed. Patch paths are rooted at the whole document. Use sectionPaths to find the actual section array index. A project array item path has the form /sections/{sectionIndex}/data/projects/{projectIndex}; never repeat projects in that path.${sectionId ? '\nOnly edit the section identified by targetSectionId; preserve its ID and every other section and document field.' : ''}` },
      { role: 'user', content: JSON.stringify({ portfolio: stripHeavyBase64(source), sectionPaths: source.sections.map((section, index) => ({ id: section.id, type: section.type, path: `/sections/${index}/data` })), targetSectionId: sectionId, request: prompt }) },
    ],
  });
  let text = '';
  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta?.content || '';
    text += delta;
    if (delta) onChunk(delta);
  }
  const operations = parseBuilderJson(text);
  if (!Array.isArray(operations)) throw invalidOutput();
  let next;
  try {
    // Validate and apply atomically to a clone: one bad operation rejects the entire edit.
    next = jsonpatch.applyPatch(structuredClone(source), operations, true, false, true).newDocument;
  } catch { throw invalidOutput(); }
  const result = validateBuilderDocument(next);
  if (sectionId) {
    const withoutTarget = (document: any) => ({ ...document, sections: document.sections.map((section: any) => section.id === sectionId ? { id: sectionId } : section) });
    if (JSON.stringify(withoutTarget(source)) !== JSON.stringify(withoutTarget(result))) throw invalidOutput();
  }
  return result;
}

export async function generatePortfolio(ai: Client, description: string) {
  if (!ai) throw new SecurityError('AI_CONFIGURATION_REQUIRED', 'Configure an AI provider before using the builder.');
  const response = await ai.client.chat.completions.create({
    model: ai.model, temperature: 0,
    messages: [
      { role: 'system', content: `${BUILDER_INSTRUCTIONS}\nReturn one complete portfolio document, not JSON Patch. Use hero.variant "split-portrait" so the photo slot is always visible (unless the user explicitly requested a different variant). Always include non-empty primaryCta ("View Projects") and secondaryCta ("Contact Me") button labels. Always include ALL 6 sections in order: hero, about, projects, skills, experience, and contact (with clear section headings and empty "" or [] for any unprovided personal facts). For a new portfolio, no image or asset exists unless supplied: leave avatar and project image empty or omit them. Never output [ASSET_OMITTED]. Keep supplied names and project titles exactly as written, even when other visible text uses a requested language.` },
      { role: 'user', content: description },
    ],
  });
  return validateBuilderDocument(parseBuilderJson(response.choices[0]?.message?.content || ''));
}
