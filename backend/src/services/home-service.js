/**
 * Numbers for the admin Home tab. It only reads the database, it never changes anything.
 *   overview()      -> posts of the last 7 days, reports to review
 *   monthlyReport() -> the "Monthly report" window
 * Uses the `posts` and `reports` collections (see posts-service.js and reports-service.js in dev).
 * reporterUid never leaves this service.
 */
import { HttpError } from '../errors.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const CAMEROON = HOUR; // Cameroon is UTC+1 all year
const MAX_REPORTS = 1000;
const TOP_AREAS = 3;
const REVIEW_ITEMS = 5;

export function createHomeService({ db, now = () => new Date() }) {
  const posts = db.collection('posts');
  const reports = db.collection('reports');

  async function overview() {
    const days = lastSevenDays(now());
    const [recentPosts, openReports] = await Promise.all([
      publishedBetween(dayStart(days[0]), null),
      reports.where('status', '==', 'open').limit(MAX_REPORTS).get(),
    ]);
    return {
      newPosts: recentPosts.length,
      postsPerDay: days.map((date) => ({
        date,
        count: recentPosts.filter((post) => dayOf(post.createdAt) === date).length,
      })),
      activeAreas: topAreas(recentPosts),
      pendingReports: openReports.docs.length,
      needsReview: groupReports(openReports.docs).slice(0, REVIEW_ITEMS),
      activeAlerts: null, // null = this feature doesn't exist yet, so the app shows "–"
    };
  }

  /** month: "2026-12". city: a city name, or empty for all areas. */
  async function monthlyReport({ month, city }) {
    if (typeof month !== 'string' || !/^20\d\d-(0[1-9]|1[0-2])$/.test(month)) {
      throw new HttpError(400, 'INVALID_MONTH', 'Choose a valid month.');
    }
    const area = typeof city === 'string' ? plain(city) : '';
    const [year, number] = month.split('-').map(Number);
    const start = new Date(Date.UTC(year, number - 1, 1) - CAMEROON);
    const end = new Date(Date.UTC(year, number, 1) - CAMEROON);

    const [monthPosts, monthReports] = await Promise.all([
      postsBetween(start, end),
      reports.where('createdAt', '>=', start).where('createdAt', '<', end).get(),
    ]);
    const inArea = monthPosts.filter((post) => !area || plain(post.city) === area);
    const published = inArea.filter((post) => post.status === 'published');
    return {
      postsByCategory: countBy(published, (post) => post.category),
      activeAreas: topAreas(published),
      reports: area ? await countReportsIn(area, monthReports.docs) : monthReports.docs.length,
      removedPosts: inArea.filter((post) => post.status === 'removed').length,
    };
  }

  async function postsBetween(start, end) {
    let query = posts.where('createdAt', '>=', start);
    if (end) query = query.where('createdAt', '<', end);
    return (await query.get()).docs.map((doc) => doc.data());
  }

  async function publishedBetween(start, end) {
    return (await postsBetween(start, end)).filter((post) => post.status === 'published');
  }

  /** A report has no city, so we look at its post. Private chat reports have no city at all. */
  async function countReportsIn(area, docs) {
    const postIds = docs.map((doc) => doc.data().postId).filter(Boolean);
    const cities = new Map(
      await Promise.all(
        [...new Set(postIds)].map(async (id) => [id, plain((await posts.doc(id).get()).data()?.city)]),
      ),
    );
    return postIds.filter((id) => cities.get(id) === area).length;
  }

  return { overview, monthlyReport };
}

/** One line per reported post or chat, newest first. */
function groupReports(docs) {
  const groups = new Map();
  const newestFirst = docs
    .map((doc) => ({ id: doc.id, ...doc.data() }))
    .sort((a, b) => toDate(b.createdAt) - toDate(a.createdAt));
  for (const report of newestFirst) {
    const key = report.postId ?? report.id;
    const group = groups.get(key);
    if (group) {
      group.reportCount += 1;
      continue;
    }
    groups.set(key, {
      kind: report.postId ? 'post' : 'chat',
      title: report.postId ? (report.post?.title ?? '') : 'Private chat',
      reason: report.reason ?? '',
      reportCount: 1,
      createdAt: toDate(report.createdAt).toISOString(),
    });
  }
  // The number is the place in the list: a chat report's real id contains the reporter's uid
  return [...groups.values()].map((group, index) => ({ id: String(index + 1), ...group }));
}

function topAreas(list) {
  return countBy(list, (post) => post.city).slice(0, TOP_AREAS);
}

/** [{ name, count }], biggest first. "Yaoundé" and "yaounde" count as one. */
function countBy(list, nameOf) {
  const counts = new Map();
  for (const item of list) {
    const name = (nameOf(item) ?? '').trim();
    if (!name) continue;
    const line = counts.get(plain(name)) ?? { name, count: 0 };
    line.count += 1;
    counts.set(plain(name), line);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

const plain = (text) => (text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** The date in Cameroon, like "2026-12-29". */
const dayOf = (value) => new Date(toDate(value).getTime() + CAMEROON).toISOString().slice(0, 10);

/** Midnight in Cameroon on that date. */
const dayStart = (date) => new Date(Date.parse(`${date}T00:00:00Z`) - CAMEROON);

/** Today and the 6 days before, oldest first. */
const lastSevenDays = (today) => [6, 5, 4, 3, 2, 1, 0].map((ago) => dayOf(new Date(today.getTime() - ago * DAY)));

/** Firebase gives its own date type; tests give a normal Date. */
function toDate(value) {
  if (!value) return new Date(0);
  return value.toDate ? value.toDate() : new Date(value);
}