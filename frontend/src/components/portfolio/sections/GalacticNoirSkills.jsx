import React from 'react';
import { EditableText } from '../../common/EditableText';
import { usePortfolio } from '../../../context/PortfolioContext';
import { ImagePickerModal } from '../../common/ImagePickerModal';
import { SocialLinksModal } from '../../common/SocialLinksModal';

export const GalacticNoirSkills = ({ data = {}, sectionId }) => {
  const { isMobileViewport } = usePortfolio();

  const categories = (Array.isArray(data?.categories))
    ? data.categories
    : (Array.isArray(data?.skills) && data.skills.length > 0
        ? [{ name: "Technologies", skills: data.skills }]
        : []);

  return (
    <section className={`relative ${isMobileViewport ? 'py-8 px-4' : 'py-20 md:py-28 px-6'} overflow-hidden max-w-full`} id={sectionId}>
      <div className="w-full max-w-4xl mx-auto flex flex-col gap-6 sm:gap-8" style={{ opacity: "1", transform: "none" }}>
        <div className={`mb-4 sm:mb-8 ${isMobileViewport ? 'text-center' : ''}`}>
          <p className="text-[var(--text-muted)] text-xs tracking-[0.35em] uppercase mb-2" style={{ fontFamily: "DM Sans, sans-serif" }}>
            Skills · Workflow · Identity
          </p>
          <h2 style={{ fontFamily: "Comfortaa, cursive", fontWeight: "700", color: "var(--text-primary)", fontSize: isMobileViewport ? "clamp(1.75rem, 6vw, 2.25rem)" : "clamp(2rem, 5vw, 3rem)" }}>
            <EditableText value={data?.heading || 'Stack & Skills'} as="h2" />
          </h2>
        </div>

        <div>
          {/* Dynamic Categories Grid */}
          <div className={`grid ${isMobileViewport ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'} gap-4 mt-6`}>
            {categories.map((cat, cIdx) => (
              <div key={cat.id || cIdx} className="rounded-xl p-4" style={{ background: "rgba(255, 255, 255, 0.02)", border: "1px solid var(--border)" }}>
                <h4 className="text-xs font-bold tracking-widest uppercase mb-2.5" style={{ color: "var(--cyan, #00d9ff)", fontFamily: "DM Mono, monospace" }}>
                  {cat.name}
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {(cat.skills || []).map((skill, sIdx) => (
                    <span
                      key={sIdx}
                      className="text-xs px-2 py-0.5 rounded-full"
                      style={{ background: "rgba(0, 217, 255, 0.06)", color: "rgba(0, 217, 255, 0.9)", border: "1px solid rgba(0, 217, 255, 0.18)", fontFamily: "DM Mono, monospace" }}
                    >
                      {typeof skill === 'string' ? skill : (skill.name || '')}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </section>
  );
};
