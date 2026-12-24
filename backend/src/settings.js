/**
 * Privacy and notification choices of a user, stored in users/{uid}.settings.
 * DEFAULT_SETTINGS is used for anything the user hasn't changed yet.
 * Teammates READ these when they build chat (whoCanMessage), profiles (showAreaOnProfile)
 * and push notifications (notifications.*).
 */
import { HttpError } from './errors.js';

export const DEFAULT_SETTINGS = {
  whoCanMessage: 'everyone', // 'everyone' | 'nobody'
  showAreaOnProfile: true,
  notifications: {
    areaAlerts: true, // kidnapping and urgent alerts in my area
    nearbyPosts: true,
    safetyTips: false,
    comments: true, // comments on my posts
    replies: true, // replies to my comments
    reportUpdates: true, // a moderator reviewed a post I reported
    messages: true, // new private messages
    messagePreview: false, // show message text on the lock screen
    quietHours: { enabled: true, from: '22:00', to: '06:00' },
  },
};

const NOTIFICATION_SWITCHES = Object.keys(DEFAULT_SETTINGS.notifications).filter((key) => key !== 'quietHours');
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Defaults, then what is stored, then the change: the full, current settings. */
export function mergeSettings(stored = {}, change = {}) {
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    ...change,
    notifications: {
      ...DEFAULT_SETTINGS.notifications,
      ...stored.notifications,
      ...change.notifications,
      quietHours: {
        ...DEFAULT_SETTINGS.notifications.quietHours,
        ...stored.notifications?.quietHours,
        ...change.notifications?.quietHours,
      },
    },
  };
}

/** Accepts only known settings with the right type; anything else is a 400. */
export function validateSettingsUpdate(body) {
  const invalid = (message) => new HttpError(400, 'VALIDATION', message);
  const change = {};

  for (const key of Object.keys(body)) {
    if (!['whoCanMessage', 'showAreaOnProfile', 'notifications'].includes(key)) {
      throw invalid(`Unknown setting "${key}".`);
    }
  }
  if (body.whoCanMessage !== undefined) {
    if (!['everyone', 'nobody'].includes(body.whoCanMessage)) throw invalid('Choose who can message you.');
    change.whoCanMessage = body.whoCanMessage;
  }
  if (body.showAreaOnProfile !== undefined) {
    if (typeof body.showAreaOnProfile !== 'boolean') throw invalid('"showAreaOnProfile" must be true or false.');
    change.showAreaOnProfile = body.showAreaOnProfile;
  }
  if (body.notifications !== undefined) {
    const n = body.notifications;
    if (typeof n !== 'object' || n === null) throw invalid('"notifications" must be an object.');
    change.notifications = {};
    for (const key of Object.keys(n)) {
      if (key === 'quietHours') continue;
      if (!NOTIFICATION_SWITCHES.includes(key)) throw invalid(`Unknown notification setting "${key}".`);
      if (typeof n[key] !== 'boolean') throw invalid(`"${key}" must be true or false.`);
      change.notifications[key] = n[key];
    }
    if (n.quietHours !== undefined) {
      const q = n.quietHours;
      const quietHours = {};
      if (q.enabled !== undefined) {
        if (typeof q.enabled !== 'boolean') throw invalid('Quiet hours must be on or off.');
        quietHours.enabled = q.enabled;
      }
      for (const key of ['from', 'to']) {
        if (q[key] !== undefined) {
          if (typeof q[key] !== 'string' || !TIME.test(q[key])) throw invalid('Quiet hours use times like 22:00.');
          quietHours[key] = q[key];
        }
      }
      change.notifications.quietHours = quietHours;
    }
  }
  if (Object.keys(change).length === 0) throw invalid('Nothing to change.');
  return change;
}
