import { getJson, postJson } from '@/services/api-client';

export type CommunityPost = {
  id: string; authorUid: string; authorName: string; city: string; neighbourhood: string;
  description: string; status: 'published' | 'removed'; reportCount: number; createdAt: string; updatedAt: string;
};

export async function getFeed(): Promise<CommunityPost[]> {
  return (await getJson<{ posts: CommunityPost[] }>('/posts', { auth: true })).posts;
}

export function createPost(description: string): Promise<{ post: CommunityPost }> {
  return postJson<{ post: CommunityPost }>('/posts', { description }, { auth: true });
}

export function reportPost(postId: string, reason: string): Promise<{ reported: boolean }> {
  return postJson<{ reported: boolean }>(`/posts/${encodeURIComponent(postId)}/reports`, { reason }, { auth: true });
}
