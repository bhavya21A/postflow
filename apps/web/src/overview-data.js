// Interpret the API's saved publishing records without inventing analytics.
export const isConnectedAccount = account => ['connected', 'active', 'ready'].includes(String(account?.status || '').toLowerCase());

const normalize = status => String(status || '').toLowerCase();
const inProgress = new Set(['queued', 'pending', 'processing', 'publishing', 'uploading']);

export function postOutcome(post) {
  const destinations = Array.isArray(post.platforms) ? post.platforms : [];
  const jobs = destinations.map(destination => normalize(destination.job?.status));
  if (jobs.some(Boolean)) {
    if (jobs.every(status => status === 'published')) return 'published';
    if (jobs.includes('published')) return 'partial';
    if (jobs.includes('failed')) return 'failed';
    if (jobs.some(status => inProgress.has(status))) return 'pending';
  }
  const status = normalize(post.status);
  if (status === 'published' || status === 'failed' || status === 'draft') return status;
  if (['partial', 'partially_published', 'partial_success'].includes(status)) return 'partial';
  return inProgress.has(status) ? 'pending' : 'unknown';
}

export function destinationOutcome(destination) {
  const status = normalize(destination.job?.status);
  if (status === 'published' || status === 'failed') return status;
  if (inProgress.has(status)) return 'pending';
  return 'unknown';
}

export function postDate(post) {
  const value = post.published_at || post.created_at;
  const date = value ? new Date(value) : null;
  return date && Number.isFinite(date.getTime()) ? date : null;
}

export function recentPosts(history) {
  return [...history].sort((a, b) => (postDate(b)?.getTime() || 0) - (postDate(a)?.getTime() || 0));
}

export function dateKey(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
}

// Calendar-day buckets in the viewer's local timezone; avoids DST/UTC shifts.
export function activityBuckets(history, days, now = new Date()) {
  const buckets = Array.from({ length: days }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1 - index));
    return { date, published: 0, attention: 0, pending: 0 };
  });
  const byDate = new Map(buckets.map(bucket => [dateKey(bucket.date), bucket]));
  for (const post of history) {
    const date = postDate(post);
    if (!date) continue;
    const bucket = byDate.get(dateKey(date));
    if (!bucket) continue;
    const outcome = postOutcome(post);
    if (outcome === 'published') bucket.published++;
    else if (outcome === 'partial' || outcome === 'failed') bucket.attention++;
    else if (outcome === 'pending') bucket.pending++;
  }
  return buckets;
}

export function hasDraftMetadata(draft) {
  return Boolean(draft && ['title', 'caption', 'instagramCaption', 'facebookCaption', 'uploadedMediaId', 'fileName']
    .some(key => typeof draft[key] === 'string' && draft[key].trim()));
}

export function validStorage(storage) {
  return Boolean(storage && typeof storage.used_bytes === 'number' && Number.isFinite(storage.used_bytes)
    && storage.used_bytes >= 0 && typeof storage.limit_bytes === 'number'
    && Number.isFinite(storage.limit_bytes) && storage.limit_bytes > 0);
}
