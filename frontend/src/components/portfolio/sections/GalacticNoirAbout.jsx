import React from 'react';
import { EditableText } from '../../common/EditableText';
import { usePortfolio } from '../../../context/PortfolioContext';

export const GalacticNoirAbout = ({ data = {}, sectionId }) => {
  const { updateSectionField, isMobileViewport } = usePortfolio();
  const bio = Array.isArray(data.bio) ? data.bio : (data.bio ? [data.bio] : []);
  const stats = Array.isArray(data.stats) ? data.stats : [];
  return (
    <section id={sectionId} className={`relative ${isMobileViewport ? 'py-8 px-4' : 'py-20 px-6'} max-w-4xl mx-auto`}>
      <h2 className="text-3xl font-bold mb-8" style={{ color: 'var(--theme-text-primary)' }}>
        <EditableText value={data.heading || 'About'} onSave={value => updateSectionField(sectionId, 'heading', value)} />
      </h2>
      <div className="grid gap-5 md:grid-cols-2">
        {data.location && <div className="rounded-2xl border p-6" style={{ borderColor: 'var(--theme-border)', background: 'var(--theme-surface)' }}>
          <p className="text-xs uppercase tracking-widest mb-3">Location</p>
          <EditableText value={data.location} onSave={value => updateSectionField(sectionId, 'location', value)} />
        </div>}
        <div className="rounded-2xl border p-6 space-y-4" style={{ borderColor: 'var(--theme-border)', background: 'var(--theme-surface)' }}>
          {bio.map((paragraph, index) => <EditableText key={index} as="p" value={paragraph}
            onSave={value => updateSectionField(sectionId, Array.isArray(data.bio) ? `bio.${index}` : 'bio', value)} />)}
        </div>
      </div>
      {stats.length > 0 && <div className="grid grid-cols-2 gap-4 mt-5">
        {stats.map((stat, index) => <div key={index} className="rounded-xl border p-5" style={{ borderColor: 'var(--theme-border)' }}>
          <p className="text-2xl font-bold">{stat.value}</p><p>{stat.label}</p>
        </div>)}
      </div>}
    </section>
  );
};
