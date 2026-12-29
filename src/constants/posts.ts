/** Post categories. Same keys as POST_CATEGORIES in backend/src/validation.js. */
export type PostCategory = 'gbv' | 'kidnapping' | 'alert' | 'safety_tip';

/** `label` is on a post and in the form; `filter` is on the chips above the feed. */
export const POST_CATEGORIES: { value: PostCategory; label: string; filter: string }[] = [
  { value: 'gbv', label: 'Gender-based violence', filter: 'Gender-based violence' },
  { value: 'kidnapping', label: 'Kidnapping', filter: 'Kidnapping' },
  { value: 'alert', label: 'Alert', filter: 'Alerts' },
  { value: 'safety_tip', label: 'Safety tip', filter: 'Safety tips' },
];

export function categoryLabel(category: PostCategory) {
  return POST_CATEGORIES.find((entry) => entry.value === category)?.label ?? 'Post';
}

/** Same limits as the backend. */
export const POST_TITLE_MAX = 100;
export const POST_TEXT_MAX = 1000;
/** Photos and videos in one post. */
export const MEDIA_MAX = 4;
export const VIDEO_SECONDS_MAX = 30;
