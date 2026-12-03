import React from 'react';
import { EditableText } from '../../common/EditableText';
import { usePortfolio } from '../../../context/PortfolioContext';

export const GalacticNoirProjects = ({ data = {}, sectionId }) => {
  const { isMobileViewport, isEditMode } = usePortfolio();

  const projectList = (Array.isArray(data?.projects))
    ? data.projects
    : (Array.isArray(data?.items) ? data.items : []);
  if (projectList.length === 0 && !isEditMode) return null;

  return (
    <section className={`relative ${isMobileViewport ? 'py-8 px-4' : 'py-20 md:py-28 px-6'} overflow-hidden max-w-full`} id={sectionId}>
      <div className="w-full max-w-4xl mx-auto" style={{ opacity: "1", transform: "none" }}>
        <div className={`mb-8 sm:mb-10 ${isMobileViewport ? 'text-center' : ''}`}>
          <h2 style={{ fontFamily: "Comfortaa, cursive", fontWeight: "700", color: "var(--text-primary)", fontSize: isMobileViewport ? "clamp(1.75rem, 6vw, 2.25rem)" : "clamp(2rem, 5vw, 3rem)" }}>
            <EditableText value={data?.heading || ''} as="h2" />
          </h2>
        </div>

        <div className={`grid ${isMobileViewport ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3'} gap-4 w-full`}>
          {projectList.map((project, idx) => (
            <div
              key={project?.id || idx}
              className="proj-card rounded-2xl p-5 flex flex-col gap-3 w-full max-w-full break-words"
              style={{ background: "var(--bg-card)", border: "1px solid #00d9ff18" }}
            >
              <div className="w-8 h-0.5 rounded-full" style={{ background: "#00d9ff" }}></div>
              <h3 className="text-[var(--text-primary)] font-semibold text-lg" style={{ fontFamily: "DM Sans, sans-serif" }}>
                <EditableText value={project?.title || project?.name || ''} as="h3" />
              </h3>
              <p className="text-[var(--text-secondary)] text-sm leading-relaxed flex-1" style={{ fontFamily: "DM Sans, sans-serif" }}>
                {project?.description || project?.desc || ''}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {((Array.isArray(project?.tags) && project.tags.length > 0) ? project.tags : (Array.isArray(project?.technologies) ? project.technologies : [])).map((tag, tIdx) => (
                  <span
                    key={tIdx}
                    className="text-xs px-2 py-0.5 rounded-full"
                    style={{ background: "#00d9ff08", color: "#00d9ff90", border: "1px solid #00d9ff18", fontFamily: "DM Mono, monospace" }}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};
