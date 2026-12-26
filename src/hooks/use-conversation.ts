import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { refreshUnreadMessages } from '@/hooks/use-unread-messages';
import { ApiError } from '@/services/api-client';
import {
  getConversation,
  listOlderMessages,
  markConversationRead,
  sendMessage,
  startConversation,
  type Conversation,
  type Message,
} from '@/services/chat-service';

/** New messages are asked for this often while the conversation is open. */
const CHECK_EVERY_MS = 4_000;

/** Open an existing conversation with its `id`, or the one with the author of a post with `postId`. */
export function useConversation({ id, postId }: { id?: string; postId?: string }) {
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [error, setError] = useState<string>();
  const [loadingOlder, setLoadingOlder] = useState(false);

  const openId = useRef(id);
  const known = useRef<number | undefined>(undefined); // messageCount of what is on screen
  const checking = useRef(false);
  const olderBusy = useRef(false);

  const check = useCallback(async () => {
    if (checking.current) return;
    checking.current = true;
    try {
      if (!openId.current) openId.current = (await startConversation(postId ?? '')).id;
      const answer = await getConversation(openId.current, known.current);
      setError(undefined);
      if ('unchanged' in answer) return;
      known.current = answer.messageCount;
      setConversation((before) => merge(before, answer));
      if (answer.unreadCount > 0) {
        await markConversationRead(answer.id);
        refreshUnreadMessages();
      }
    } catch (problem) {
      const isGone = problem instanceof ApiError && problem.status === 404;
      if (isGone) setConversation(null); // blocked, or the account was deleted
      // A short loss of connection while chatting is not worth a message: the next check tries again.
      if (isGone || known.current === undefined) setError(messageOf(problem));
    } finally {
      checking.current = false;
    }
  }, [postId]);

  useFocusEffect(
    useCallback(() => {
      check();
      const timer = setInterval(() => {
        if (AppState.currentState === 'active' && known.current !== undefined) check();
      }, CHECK_EVERY_MS);
      return () => clearInterval(timer);
    }, [check]),
  );

  /** Throws if the message could not be sent. */
  const send = useCallback(async (text: string) => {
    if (!openId.current) return;
    const message = await sendMessage(openId.current, text);
    setConversation((before) => before && { ...before, messages: union([message], before.messages) });
  }, []);

  const oldest = conversation?.messages.at(-1);
  const hasOlder = !!conversation?.hasOlder;

  const loadOlder = useCallback(async () => {
    if (!openId.current || !oldest || !hasOlder || olderBusy.current) return;
    olderBusy.current = true;
    setLoadingOlder(true);
    try {
      const page = await listOlderMessages(openId.current, oldest.id);
      setConversation(
        (before) => before && { ...before, messages: union(before.messages, page.messages), hasOlder: page.hasOlder },
      );
    } catch {
      // Scrolling up again tries again.
    } finally {
      olderBusy.current = false;
      setLoadingOlder(false);
    }
  }, [oldest, hasOlder]);

  return { conversation, error, loadingOlder, retry: check, send, loadOlder };
}

/** Adds the latest page to what is on screen, and keeps the earlier messages that were already loaded. */
function merge(before: Conversation | null, latest: Conversation): Conversation {
  if (!before) return latest;
  const shown = new Set(before.messages.map((message) => message.id));
  // After a long pause there can be a hole between the two: start again from the latest page.
  const connected = !latest.hasOlder || latest.messages.some((message) => shown.has(message.id));
  if (!connected) return latest;
  return { ...latest, messages: union(latest.messages, before.messages), hasOlder: before.hasOlder };
}

/** Both lists together, newest first, each message once. */
function union(a: Message[], b: Message[]) {
  const all = new Map([...b, ...a].map((message) => [message.id, message]));
  return [...all.values()].sort((x, y) => (x.createdAt < y.createdAt ? 1 : x.createdAt > y.createdAt ? -1 : 0));
}

function messageOf(problem: unknown) {
  return problem instanceof ApiError ? problem.message : 'Something went wrong. Please try again.';
}
