/**
 * Loads the user's profile and settings, and saves one change at a time.
 * A switch moves at once; if saving fails, it goes back and `error` explains why.
 * Used by Privacy and security, Notifications, and the admin Two-factor and Notification preferences.
 */
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import {
  getMyProfile,
  updateMySettings,
  type Profile,
  type Settings,
  type SettingsChange,
} from '@/services/profile-service';

function applyChange(settings: Settings, change: SettingsChange): Settings {
  return {
    ...settings,
    ...change,
    notifications: {
      ...settings.notifications,
      ...change.notifications,
      quietHours: { ...settings.notifications.quietHours, ...change.notifications?.quietHours },
    },
    adminNotifications: { ...settings.adminNotifications, ...change.adminNotifications },
  };
}

export function useSettings() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState<string>();

  // Reload when the page is shown again, e.g. after "Change" area in Edit profile.
  useFocusEffect(
    useCallback(() => {
      getMyProfile()
        .then((next) => {
          setProfile(next);
          setSettings(next.settings);
          setError(undefined);
        })
        .catch(() => setError("We couldn't load your settings. Check your connection and try again."));
    }, []),
  );

  async function save(change: SettingsChange) {
    if (!settings) return;
    const before = settings;
    setSettings(applyChange(settings, change));
    setError(undefined);
    try {
      setSettings(await updateMySettings(change));
    } catch {
      setSettings(before);
      setError("We couldn't save this change. Check your connection and try again.");
    }
  }

  return { profile, setProfile, settings, save, error, setError };
}
