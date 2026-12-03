import React from 'react';
import { EditableText } from '../../common/EditableText';
import { usePortfolio } from '../../../context/PortfolioContext';

export const ModernFullstackExperience = ({ data = {}, sectionId }) => {
  const { updateSectionField } = usePortfolio();
  const hasExp = Array.isArray(data?.experience) && data.experience.length > 0;
  const hasItems = Array.isArray(data?.items);
  const keyPath = hasItems ? 'items' : 'experience';
  const items = hasItems ? data.items : (hasExp ? data.experience : []);

  return (
    <section id={sectionId} className='modern-fullstack-experience py-16 px-6 max-w-5xl mx-auto space-y-8'>
      <h2 className='text-3xl md:text-4xl font-bold tracking-tight'>
        <EditableText value={data?.heading || 'Experience & Track Record'} onSave={(val) => updateSectionField(sectionId, 'heading', val)} />
      </h2>

      <div className='space-y-4'>
        {items.map((item, index) => (
          <div key={index} className='modern-fullstack-card bg-zinc-900/60 border border-zinc-800 p-6 rounded-2xl space-y-2 hover:border-zinc-700 transition-all'>
            <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-1'>
              <h3 className='text-xl font-bold text-white'>
                <EditableText value={item.role || item.title} onSave={(val) => updateSectionField(sectionId, `${keyPath}.${index}.${item.role ? 'role' : 'title'}`, val)} />
              </h3>
              <span className='text-xs font-semibold px-2.5 py-1 rounded bg-zinc-800 text-pink-400 border border-zinc-700/60 w-fit'>
                <EditableText value={item.period || item.duration || ''} onSave={(val) => updateSectionField(sectionId, `${keyPath}.${index}.${item.period ? 'period' : 'duration'}`, val)} />
              </span>
            </div>
            <p className='text-sm text-zinc-400 font-medium'>
              <EditableText value={item.company} onSave={(val) => updateSectionField(sectionId, `${keyPath}.${index}.company`, val)} />
            </p>
            <p className='text-sm text-zinc-300 leading-relaxed pt-1'>
              <EditableText value={item.description || item.desc} onSave={(val) => updateSectionField(sectionId, `${keyPath}.${index}.${item.description ? 'description' : 'desc'}`, val)} />
            </p>
          </div>
        ))}
      </div>
    </section>
  );
};