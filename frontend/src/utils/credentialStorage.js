import { stripPortfolioSecrets } from '../../../shared/portfolioSecurity';

export function clearLegacyCredentials(storage) {
  if (!storage) return;
  storage.removeItem('gh_export_pat');
  storage.removeItem('gh_export_token');
  const draft = storage.getItem('portfolify_draft_portfolio');
  if (draft) {
    try { storage.setItem('portfolify_draft_portfolio', JSON.stringify(stripPortfolioSecrets(JSON.parse(draft)))); }
    catch { storage.removeItem('portfolify_draft_portfolio'); }
  }
}
