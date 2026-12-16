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

export function getMetaPixelUrl(pixelId) {
  return pixelId
    ? `https://business.facebook.com/events_manager2/list/dataset/${pixelId}`
    : 'https://business.facebook.com/events_manager2';
}
