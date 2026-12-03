import { z } from 'zod';

const text = z.string();
const strings = z.array(text);
const dataSchemas = {
  hero: z.object({ name: text.optional(), title: text.optional(), tagline: text.optional(), avatar: text.optional() }).passthrough(),
  about: z.object({ bio: z.union([text, strings]).optional(), stats: z.array(z.object({ value: text, label: text }).passthrough()).optional() }).passthrough(),
  projects: z.object({ projects: z.array(z.object({ title: text, description: text.optional(), tags: strings.optional() }).passthrough()) }).passthrough(),
  skills: z.object({ categories: z.array(z.object({ name: text, skills: strings }).passthrough()) }).passthrough(),
  experience: z.object({ items: z.array(z.object({ role: text, company: text.optional(), period: text.optional(), description: text.optional() }).passthrough()) }).passthrough(),
  contact: z.object({ email: text.optional() }).passthrough(),
};

export const portfolioSchema = z.object({
  meta: z.object({ title: text, slug: text, description: text.optional() }).passthrough(),
  theme: z.object({ id: text, palette: z.record(text) }).passthrough(),
  sections: z.array(z.object({
    id: text.min(1), type: z.enum(['hero', 'about', 'projects', 'skills', 'experience', 'contact']),
    variant: text.min(1), visible: z.boolean(), data: z.record(z.unknown()),
  }).passthrough()).max(50),
}).passthrough().superRefine((portfolio, ctx) => {
  const ids = new Set<string>();
  portfolio.sections.forEach((section, index) => {
    if (ids.has(section.id)) ctx.addIssue({ code: 'custom', path: ['sections', index, 'id'], message: 'Duplicate section ID' });
    ids.add(section.id);
    const result = dataSchemas[section.type].safeParse(section.data);
    if (!result.success) ctx.addIssue({ code: 'custom', path: ['sections', index, 'data'], message: 'Invalid section data' });
  });
});

export type PortfolioDocument = z.infer<typeof portfolioSchema>;
