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
  signInAlerts: true, // email me when my account signs in on a new phone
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
  // Only admins can change these (Admin profile > Notification preferences).
  adminNotifications: {
    newReports: true, // a user reports a post
    repeatedReports: true, // a post reaches 3 reports
    kidnappingAlerts: true, // a new kidnapping alert is posted
    teamActions: true, // another admin removes a post or deactivates a user
    monthlyReport: true,
    deliveryMethod: 'push_and_email', // 'push_and_email' | 'push' | 'email'
    dailySummary: false, // one email at 08:00
  },
};

export const DELIVERY_METHODS = ['push_and_email', 'push', 'email'];

const NOTIFICATION_SWITCHES = Object.keys(DEFAULT_SETTINGS.notifications).filter((key) => key !== 'quietHours');
const ADMIN_SWITCHES = Object.keys(DEFAULT_SETTINGS.adminNotifications).filter((key) => key !== 'deliveryMethod');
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
    adminNotifications: {
      ...DEFAULT_SETTINGS.adminNotifications,
      ...stored.adminNotifications,
      ...change.adminNotifications,
    },
  };
}

/** Accepts only known settings with the right type; anything else is a 400. */
export function validateSettingsUpdate(body, { isAdmin = false } = {}) {
  const invalid = (message) => new HttpError(400, 'VALIDATION', message);
  const change = {};

  for (const key of Object.keys(body)) {
    if (!['whoCanMessage', 'showAreaOnProfile', 'signInAlerts', 'notifications', 'adminNotifications'].includes(key)) {
      throw invalid(`Unknown setting "${key}".`);
    }
  }
  if (body.signInAlerts !== undefined) {
    if (typeof body.signInAlerts !== 'boolean') throw invalid('"signInAlerts" must be true or false.');
    change.signInAlerts = body.signInAlerts;
  }
  if (body.adminNotifications !== undefined) {
    if (!isAdmin) throw new HttpError(403, 'ADMIN_ONLY', 'Only administrators can do this.');
    const a = body.adminNotifications;
    if (typeof a !== 'object' || a === null) throw invalid('"adminNotifications" must be an object.');
    change.adminNotifications = {};
    for (const key of Object.keys(a)) {
      if (key === 'deliveryMethod') {
        if (!DELIVERY_METHODS.includes(a[key])) throw invalid('Choose how notifications are sent.');
      } else if (!ADMIN_SWITCHES.includes(key)) {
        throw invalid(`Unknown notification setting "${key}".`);
      } else if (typeof a[key] !== 'boolean') {
        throw invalid(`"${key}" must be true or false.`);
      }
      change.adminNotifications[key] = a[key];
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
