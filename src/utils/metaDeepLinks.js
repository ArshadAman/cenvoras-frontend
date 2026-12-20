function cleanActId(adAccountId = '') {
  return String(adAccountId || '').replace(/^act_/, '');
}

export function getMetaCampaignUrl(adAccountId, campaignId) {
  const act = cleanActId(adAccountId);
  if (!act) return 'https://adsmanager.facebook.com';
  return campaignId
    ? `https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${act}&selected_campaign_ids=${campaignId}`
    : `https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${act}`;
}

export function getMetaAdSetUrl(adAccountId, adsetId) {
  const act = cleanActId(adAccountId);
  if (!act) return 'https://adsmanager.facebook.com';
  return `https://adsmanager.facebook.com/adsmanager/manage/adsets?act=${act}&selected_adset_ids=${adsetId}`;
}

export function getMetaAdUrl(adAccountId, adId) {
  const act = cleanActId(adAccountId);
  if (!act) return 'https://adsmanager.facebook.com';
  return `https://adsmanager.facebook.com/adsmanager/manage/ads?act=${act}&selected_ad_ids=${adId}`;
}

export function getMetaAudienceUrl(adAccountId, audienceId) {
  const act = cleanActId(adAccountId);
  if (!act) return 'https://adsmanager.facebook.com/adsmanager/audiences';
  return `https://adsmanager.facebook.com/adsmanager/audiences?act=${act}&audience_id=${audienceId}`;
}

export function getMetaLeadFormUrl(pageId) {
  return pageId
    ? `https://business.facebook.com/latest/instant_forms/forms?asset_id=${pageId}`
    : 'https://business.facebook.com/latest/instant_forms/forms';
}

export const META_LEAD_ADS_TOS_URL = 'https://www.facebook.com/ads/leadgen/tos';

export function isLeadAdsTosError(message = '') {
  const text = String(message || '').toLowerCase();
  return (
    text.includes('lead generation terms') ||
    text.includes('leadgen/tos') ||
    text.includes('lead ads until your facebook page accepts')
  );
}

export function getMetaPixelUrl(pixelId) {
  return pixelId
    ? `https://business.facebook.com/events_manager2/list/dataset/${pixelId}`
    : 'https://business.facebook.com/events_manager2';
}

export function getMetaBillingUrl(adAccountId) {
  const act = cleanActId(adAccountId);
  return act
    ? `https://adsmanager.facebook.com/adsmanager/manage/billing?act=${act}`
    : 'https://adsmanager.facebook.com/adsmanager/manage/billing';
}
