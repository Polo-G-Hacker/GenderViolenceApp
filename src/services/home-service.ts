/**
 * The numbers of the admin Home tab (backend/src/services/home-service.js).
 */
import { getJson } from '@/services/api-client';

/** A name and how many times it appears, e.g. { name: 'Douala', count: 4 } */
export type NameCount = { name: string; count: number };

/** A reported post or private chat waiting for an admin */
export type ReviewItem = {
  id: string;
  kind: 'post' | 'chat';
  title: string;
  reason: string;
  reportCount: number;
  /** ISO date */
  createdAt: string;
};

export type HomeOverview = {
  /** Published in the last 7 days */
  newPosts: number;
  /** The last 7 days, oldest first. date: "2026-12-29" */
  postsPerDay: { date: string; count: number }[];
  activeAreas: NameCount[];
  pendingReports: number;
  needsReview: ReviewItem[];
  /** null until the alerts feature exists */
  activeAlerts: number | null;
};

export type HomeReport = {
  postsByCategory: NameCount[];
  activeAreas: NameCount[];
  reports: number;
  removedPosts: number;
};

export function getHomeOverview(): Promise<HomeOverview> {
  return getJson<HomeOverview>('/admin/home', { auth: true });
}

/** month: "2026-12". city: null = all areas */
export function getHomeReport(month: string, city: string | null): Promise<HomeReport> {
  const area = city === null ? '' : `&city=${encodeURIComponent(city)}`;
  return getJson<HomeReport>(`/admin/home/report?month=${month}${area}`, { auth: true });
}