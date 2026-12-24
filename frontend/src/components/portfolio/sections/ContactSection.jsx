import React, { useState } from 'react';
import { Copy, Check, Send, MapPin } from 'lucide-react';
import { RiAddLine } from 'react-icons/ri';
import { EditableText } from '../../common/EditableText';
import { SocialLinksModal } from '../../common/SocialLinksModal';
import { getSocialIcon } from '../../common/BrandIcons';
import { usePortfolio } from '../../../context/PortfolioContext';
import { safePortfolioHref } from '../../../utils/portfolioSections';

export const ContactSection = ({ data, sectionId }) => {
  const { portfolio, updateSectionField, isMobileViewport, isEditMode } = usePortfolio();
  const { heading, subheading, text, email, location, buttonText, socials } = data || {};
  const [copied, setCopied] = useState(false);
  const [isSocialModalOpen, setIsSocialModalOpen] = useState(false);

  const heroSocialsRaw = portfolio?.sections?.find((s) => s.type === 'hero')?.data?.socials;
  const heroSocialsFallback = Array.isArray(heroSocialsRaw)
    ? heroSocialsRaw
    : heroSocialsRaw && typeof heroSocialsRaw === 'object'
    ? Object.entries(heroSocialsRaw)
        .filter(([, url]) => Boolean(String(url || '').trim()))
        .map(([platform, url]) => ({ platform, url: String(url).trim() }))
    : [];

  const effectiveSocials = Array.isArray(socials) && socials.length > 0 ? socials : heroSocialsFallback;

  const handleCopy = () => {
    if (!email) return;
    navigator.clipboard.writeText(email);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section id="contact" className={`${isMobileViewport ? 'py-10 px-4' : 'py-20 px-6 md:px-12'} max-w-4xl mx-auto`}>
      <div className={`relative rounded-2xl sm:rounded-3xl border overflow-hidden ${isMobileViewport ? 'p-6' : 'p-8 sm:p-12'} text-center`}
           style={{
             backgroundColor: 'var(--theme-surface)',
             borderColor: 'var(--theme-border)',
           }}>
        {/* Glow backdrop */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-72 h-36 blur-3xl opacity-20 pointer-events-none"
             style={{ backgroundColor: 'var(--theme-accent)' }} />

        {subheading && (
          <EditableText
            as="p"
            value={subheading}
            onSave={(val) => updateSectionField(sectionId, 'subheading', val)}
            singleLine
            className="text-xs uppercase tracking-widest font-bold mb-3 block"
            style={{ color: 'var(--theme-accent)' }}
          />
        )}

        <EditableText
          as="h2"
          value={heading || ''}
          onSave={(val) => updateSectionField(sectionId, 'heading', val)}
          singleLine
          className={`${isMobileViewport ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl md:text-5xl'} font-extrabold tracking-tight mb-4 block`}
          style={{ fontFamily: 'var(--theme-heading-font)', color: 'var(--theme-text-primary)' }}
        />

        <EditableText
          as="p"
          value={text}
          onSave={(val) => updateSectionField(sectionId, 'text', val)}
          className="text-base sm:text-lg max-w-xl mx-auto mb-8 leading-relaxed block"
          style={{ color: 'var(--theme-text-secondary)', fontFamily: 'var(--theme-body-font)' }}
        />

        {email && (
          <div className={`flex flex-col ${isMobileViewport ? 'w-full gap-2.5' : 'sm:flex-row items-center justify-center gap-3'}`}>
            <a href={`mailto:${email}`}
               className={`inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-bold text-sm transition-all duration-200 shadow-lg hover:scale-105 ${isMobileViewport ? 'w-full' : ''}`}
               style={{
                 backgroundColor: 'var(--theme-accent)',
                 color: '#ffffff'
               }}>
              <Send className="w-4 h-4" />
              <span>{buttonText || email}</span>
            </a>

            <button type="button" onClick={handleCopy}
                    className={`inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl text-sm font-medium border transition-all hover:bg-white/5 active:scale-95 ${isMobileViewport ? 'w-full' : ''}`}
                    style={{
                      borderColor: 'var(--theme-border)',
                      color: 'var(--theme-text-primary)',
                      backgroundColor: 'rgba(255, 255, 255, 0.02)'
                    }}>
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span className="font-mono text-xs">{email}</span>
            </button>
          </div>
        )}

        {location && (
          <div className="mt-8 flex items-center justify-center gap-1.5 text-xs"
               style={{ color: 'var(--theme-text-secondary)' }}>
            <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent)' }} />
            <EditableText
              value={location}
              onSave={(val) => updateSectionField(sectionId, 'location', val)}
              singleLine
            />
          </div>
        )}
        {(effectiveSocials.length > 0 || isEditMode) && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            {effectiveSocials.map((social, index) => {
              const href = safePortfolioHref(social?.url || social?.link);
              const label = social?.platform || social?.name || href;
              return (
                href && (
                  <a
                    key={index}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-medium transition-all hover:scale-105"
                    style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.03)',
                      borderColor: 'var(--theme-border)',
                      color: 'var(--theme-text-primary)',
                    }}
                    title={label}
                  >
                    {getSocialIcon(social?.platform || social?.name, 'w-4 h-4')}
                    <span className="capitalize">{label}</span>
                  </a>
                )
              );
            })}

            {isEditMode && (
              <button
                type="button"
                onClick={() => setIsSocialModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-dashed text-xs font-medium transition-all hover:border-indigo-400 hover:text-indigo-400 cursor-pointer"
                style={{
                  borderColor: 'var(--theme-border)',
                  color: 'var(--theme-text-secondary)',
                  backgroundColor: 'rgba(255, 255, 255, 0.02)',
                }}
              >
                <RiAddLine className="w-3.5 h-3.5" />
                <span>{effectiveSocials.length > 0 ? 'Modifier les contacts' : 'Ajouter un contact'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      <SocialLinksModal
        isOpen={isSocialModalOpen}
        onClose={() => setIsSocialModalOpen(false)}
        socials={effectiveSocials}
        onSave={(newSocials) => updateSectionField(sectionId, 'socials', newSocials)}
      />
    </section>
  );
};
