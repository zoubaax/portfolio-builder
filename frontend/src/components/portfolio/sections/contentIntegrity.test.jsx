import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { HeroSection } from './HeroSection';
import { AboutSection } from './AboutSection';
import { ProjectsSection } from './ProjectsSection';
import { SkillsSection } from './SkillsSection';
import { ExperienceSection } from './ExperienceSection';
import { createEmptySection } from '../../../utils/portfolioDefaults';

vi.mock('../../../context/PortfolioContext', () => ({ usePortfolio: () => ({
  isEditMode: false, isMobileViewport: false, updateSectionField: vi.fn(), setViewMode: vi.fn(),
  effectiveAvatar: 'https://example.test/viewer-avatar.jpg', githubUsername: 'viewer',
}) }));
afterEach(cleanup);

const components = { hero: HeroSection, about: AboutSection, projects: ProjectsSection, skills: SkillsSection, experience: ExperienceSection };
const variants = ['midnight-code', 'galactic-noir', 'modern-fullstack', 'devops-architect'];

describe('live template content integrity', () => {
  it.each(variants)('never fills empty fields with a sample résumé in %s', variant => {
    const { container } = render(<>{Object.entries(components).map(([type, Component]) =>
      <Component key={type} sectionId={`sec-${type}`} variant={variant} data={createEmptySection(type).data} />)}</>);
    expect(container.textContent).not.toMatch(/Tech Corp|Lead Engineer|Full.Stack Engineer|AI Developer Assistant|Cloud Platform Dashboard|Project Alpha|5\+|30\+|99\.9|MSc|BSc|University of Technology|React|TypeScript|Kubernetes|FULL.STACK|DEVOPS|OPEN TO WORK|AVAILABLE WORLDWIDE|100% Delivery|Specialized expertise/);
    expect(container.innerHTML).not.toMatch(/unsplash|viewer-avatar/);
  });

  it.each(variants)('keeps explicit empty canonical projects and experience empty in %s', variant => {
    const { container } = render(<>
      <ProjectsSection sectionId="p" variant={variant} data={{ projects: [], items: [{ title: 'Stale project' }] }} />
      <ExperienceSection sectionId="e" variant={variant} data={{ items: [], experience: [{ role: 'Stale job' }] }} />
    </>);
    expect(container.textContent).not.toMatch(/Stale project|Stale job/);
  });

  it.each(variants)('renders supplied names, student titles, projects and experience without replacing them in %s', variant => {
    const { container } = render(<>
      <HeroSection sectionId="h" variant={variant} data={{ name: 'María de la Cruz', title: 'Étudiante en design', avatar: 'https://example.test/own-photo.jpg' }} />
      <ProjectsSection sectionId="p" variant={variant} data={{ projects: [{ title: 'Ceramic vase', description: 'My clay sculpture', tags: [] }] }} />
      <ExperienceSection sectionId="e" variant={variant} data={{ items: [{ role: 'Volunteer', company: 'Local library', period: '2024', description: 'Catalogued books' }] }} />
    </>);
    expect(container.textContent).toContain('María de la Cruz');
    expect(container.textContent.toLocaleLowerCase()).toContain('étudiante en design');
    expect(container.textContent).toContain('Ceramic vase');
    expect(container.textContent).toContain('Volunteer');
    expect(container.textContent).toContain('Local library');
    expect(container.textContent).not.toMatch(/Senior|Architect|AI Systems/);
  });

  it('does not replace a user-selected photo with the signed-in viewer avatar', () => {
    const { container } = render(<HeroSection sectionId="h" data={{ name: 'Owner', avatar: 'https://images.unsplash.com/explicitly-selected' }} />);
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://images.unsplash.com/explicitly-selected');
  });

  it('can switch presentation variants without changing hook order', () => {
    const { rerender } = render(<ProjectsSection variant="card-grid" data={{ projects: [] }} sectionId="p" />);
    expect(() => rerender(<ProjectsSection variant="modern-fullstack" data={{ projects: [] }} sectionId="p" />)).not.toThrow();
    expect(() => rerender(<ProjectsSection variant="card-grid" data={{ projects: [] }} sectionId="p" />)).not.toThrow();
  });
});
