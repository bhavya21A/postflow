import { postOutcome, postDate, recentPosts } from './overview-data.js';

export const workspacePages = [
  { page: 'overview', title: 'Overview', keywords: 'dashboard activity statistics' },
  { page: 'create', title: 'Create post', keywords: 'upload publish video draft' },
  { page: 'library', title: 'Media library', keywords: 'videos files storage' },
  { page: 'history', title: 'Publishing history', keywords: 'posts results published failed' },
  { page: 'accounts', title: 'Connected channels', keywords: 'social accounts manage connections' },
  { page: 'channel-instagram', title: 'Instagram settings', keywords: 'reels accounts channels' },
  { page: 'channel-youtube', title: 'YouTube settings', keywords: 'shorts accounts channels' },
  { page: 'channel-facebook', title: 'Facebook settings', keywords: 'reels accounts channels' },
  { page: 'settings', title: 'Settings', keywords: 'preferences defaults account profile' },
  { page: 'terms', title: 'Terms & storage', keywords: 'policy storage usage R2' },
];

export const postTitle = post => post.platforms?.find(item => item.title?.trim())?.title || post.media?.filename || 'Video post';
const matches = (query, ...fields) => query.split(/\s+/).every(term => fields.join(' ').toLowerCase().includes(term));

export function workspaceSearch(query, media = [], history = []) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return { pages: workspacePages.slice(0, 5), media: [], posts: [] };
  return {
    pages: workspacePages.filter(item => matches(normalized, item.title, item.keywords)).slice(0,5),
    media: media.filter(item => matches(normalized,item.filename || '')).slice(0,5).map(item => ({ id:item.id, page:'library', title:item.filename || 'Video file' })),
    posts: recentPosts(history).filter(post => matches(normalized,postTitle(post),post.media?.filename || '', ...(post.platforms || []).map(item => item.platform || ''))).slice(0,5)
      .map(post => ({ id:post.id, page:'history', title:postTitle(post), status:postOutcome(post) })),
  };
}

export function publishingNotifications(history) {
  return recentPosts(history).filter(post => ['published','partial','failed','pending'].includes(postOutcome(post))).slice(0, 6).map(post => ({
    id: post.id, title: postTitle(post), status: postOutcome(post), date: postDate(post),
    destinations: [...new Set((post.platforms || []).map(item => item.platform).filter(Boolean))],
  }));
}
