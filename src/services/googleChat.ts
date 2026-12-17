export interface ChatSpace {
  name: string;
  displayName?: string;
  type?: string;
  spaceType?: string;
  singleUserBotDm?: boolean;
  spaceThreadingState?: string;
}

export interface ChatEmojiReactionSummary {
  emoji?: {
    unicode?: string;
  };
  reactionCount?: number;
}

export interface ChatMessage {
  name: string;
  text?: string;
  formattedText?: string;
  createTime?: string;
  sender?: {
    name?: string;
    displayName?: string;
    type?: string;
  };
  emojiReactionSummaries?: ChatEmojiReactionSummary[];
}

export class GoogleChatApiError extends Error {
  status: number;
  isNotConfigured404: boolean;
  isUnauthorized401: boolean;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'GoogleChatApiError';
    this.status = status;
    this.isNotConfigured404 =
      status === 404 || message.toLowerCase().includes('google chat app not found');
    this.isUnauthorized401 = status === 401;
  }
}

const CHAT_BASE = 'https://chat.googleapis.com/v1';

async function chatRequest<T>(
  token: string,
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${CHAT_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

  if (!res.ok) {
    let errMessage = `Google Chat API error (HTTP ${res.status})`;
    try {
      const payload = (await res.json()) as { error?: { message?: string } };
      if (payload?.error?.message) {
        errMessage = payload.error.message;
      }
    } catch {
      // Ignore parse failures
    }
    throw new GoogleChatApiError(res.status, errMessage);
  }

  if (res.status === 204) {
    return {} as T;
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : {}) as T;
}

export async function listChatSpaces(token: string): Promise<ChatSpace[]> {
  const data = await chatRequest<{ spaces?: ChatSpace[] }>(token, '/spaces?pageSize=50');
  return data.spaces || [];
}

export async function createChatSpace(
  token: string,
  displayName: string
): Promise<ChatSpace> {
  return chatRequest<ChatSpace>(token, '/spaces', {
    method: 'POST',
    body: JSON.stringify({
      spaceType: 'SPACE',
      displayName: displayName.trim(),
    }),
  });
}

export async function listSpaceMessages(
  token: string,
  spaceName: string
): Promise<ChatMessage[]> {
  const data = await chatRequest<{ messages?: ChatMessage[] }>(
    token,
    `/${spaceName}/messages?pageSize=50&orderBy=${encodeURIComponent('createTime desc')}`
  );
  return (data.messages || []).slice().reverse();
}

export async function sendSpaceMessage(
  token: string,
  spaceName: string,
  text: string
): Promise<ChatMessage> {
  return chatRequest<ChatMessage>(token, `/${spaceName}/messages`, {
    method: 'POST',
    body: JSON.stringify({ text: text.trim() }),
  });
}

export async function deleteSpaceMessage(
  token: string,
  messageName: string
): Promise<void> {
  await chatRequest<Record<string, never>>(token, `/${messageName}`, {
    method: 'DELETE',
  });
}

export async function addMessageReaction(
  token: string,
  messageName: string,
  unicode: string
): Promise<void> {
  await chatRequest<Record<string, unknown>>(token, `/${messageName}/reactions`, {
    method: 'POST',
    body: JSON.stringify({ emoji: { unicode } }),
  });
}
