import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  ExternalLink,
  Hash,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  SmilePlus,
  Trash2,
} from 'lucide-react';
import { FIREBASE_PROJECT_ID } from '../services/firebaseClient';
import {
  ChatMessage,
  ChatSpace,
  GoogleChatApiError,
  addMessageReaction,
  createChatSpace,
  deleteSpaceMessage,
  listChatSpaces,
  listSpaceMessages,
  sendSpaceMessage,
} from '../services/googleChat';
import { GoogleSignInButton } from './GoogleSignInButton';

export interface GoogleChatSessionProps {
  user: User | null;
  token: string | null;
  isCheckingAuth: boolean;
  needsAuth: boolean;
  isLoggingIn: boolean;
  authNotice: string | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onAuthExpired: () => void;
}

type PendingConfirmation =
  | { kind: 'create_space'; displayName: string }
  | { kind: 'send_message'; spaceName: string; spaceLabel: string; text: string }
  | { kind: 'delete_message'; messageName: string; preview: string }
  | { kind: 'add_reaction'; messageName: string; emoji: string };

const CHAT_CONSOLE_URL = `https://console.cloud.google.com/apis/api/chat.googleapis.com/hangouts-chat?project=${FIREBASE_PROJECT_ID}`;

export const GoogleChatPanel: React.FC<GoogleChatSessionProps> = ({
  user,
  token,
  isCheckingAuth,
  needsAuth,
  isLoggingIn,
  authNotice,
  onSignIn,
  onSignOut,
  onAuthExpired,
}) => {
  const [spaces, setSpaces] = useState<ChatSpace[]>([]);
  const [selectedSpace, setSelectedSpace] = useState<ChatSpace | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingSpaces, setLoadingSpaces] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [apiError, setApiError] = useState<GoogleChatApiError | Error | null>(null);

  const [newSpaceName, setNewSpaceName] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);

  const loadSpaces = useCallback(async () => {
    if (!token) return;
    setLoadingSpaces(true);
    setApiError(null);
    try {
      const list = await listChatSpaces(token);
      setSpaces(list);
      setSelectedSpace((prev) => {
        if (prev && list.some((s) => s.name === prev.name)) return prev;
        return list[0] || null;
      });
    } catch (err) {
      if (err instanceof GoogleChatApiError && err.isUnauthorized401) {
        onAuthExpired();
      }
      setApiError(err instanceof Error ? err : new Error('Failed to load Google Chat spaces.'));
    } finally {
      setLoadingSpaces(false);
    }
  }, [token, onAuthExpired]);

  const loadMessages = useCallback(
    async (space: ChatSpace | null) => {
      if (!token || !space) {
        setMessages([]);
        return;
      }
      setLoadingMessages(true);
      setApiError(null);
      try {
        const list = await listSpaceMessages(token, space.name);
        setMessages(list);
      } catch (err) {
        if (err instanceof GoogleChatApiError && err.isUnauthorized401) {
          onAuthExpired();
        }
        setApiError(err instanceof Error ? err : new Error('Failed to load messages.'));
      } finally {
        setLoadingMessages(false);
      }
    },
    [token, onAuthExpired]
  );

  useEffect(() => {
    if (!needsAuth && token) {
      void loadSpaces();
    } else {
      setSpaces([]);
      setSelectedSpace(null);
      setMessages([]);
    }
  }, [needsAuth, token, loadSpaces]);

  useEffect(() => {
    if (!needsAuth && token && selectedSpace) {
      void loadMessages(selectedSpace);
    }
  }, [needsAuth, token, selectedSpace, loadMessages]);

  const executeConfirmedAction = async () => {
    if (!pendingConfirm || !token) return;
    const action = pendingConfirm;
    setPendingConfirm(null);
    setMutating(true);
    setApiError(null);
    try {
      if (action.kind === 'create_space') {
        const created = await createChatSpace(token, action.displayName);
        setNewSpaceName('');
        await loadSpaces();
        setSelectedSpace(created);
      } else if (action.kind === 'send_message') {
        await sendSpaceMessage(token, action.spaceName, action.text);
        setMessageInput('');
        await loadMessages(selectedSpace);
      } else if (action.kind === 'delete_message') {
        await deleteSpaceMessage(token, action.messageName);
        await loadMessages(selectedSpace);
      } else if (action.kind === 'add_reaction') {
        await addMessageReaction(token, action.messageName, action.emoji);
        await loadMessages(selectedSpace);
      }
    } catch (err) {
      if (err instanceof GoogleChatApiError && err.isUnauthorized401) {
        onAuthExpired();
      }
      setApiError(err instanceof Error ? err : new Error('Google Chat action failed.'));
    } finally {
      setMutating(false);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
        <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm font-medium text-slate-600">Checking Google Chat authorization...</p>
      </div>
    );
  }

  // Signed-out connect screen (no fake or seeded Workspace data)
  if (needsAuth || !token) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm max-w-2xl mx-auto">
        <div className="flex items-start gap-4 mb-5">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <MessageSquare className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-display font-bold text-xl text-slate-900">
              Connect Google Chat Workspace
            </h2>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
              Sign in with your Google Workspace account to view spaces, read class announcements,
              and send or manage Google Chat messages directly inside Navithya Nanasala.
            </p>
          </div>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-5 text-xs sm:text-sm text-amber-950 space-y-1.5">
          <p className="font-bold">Google Chat Prerequisites:</p>
          <p>
            1. Requires a <strong>Business or Enterprise Google Workspace account</strong> with
            Google Chat enabled (consumer <code>@gmail.com</code> accounts are not supported by
            the Google Chat API).
          </p>
          <p>
            2. Make sure the Google Chat App details are configured once in{' '}
            <a
              href={CHAT_CONSOLE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold underline inline-flex items-center gap-1"
            >
              Google Cloud Console · Chat API Configuration
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            .
          </p>
        </div>

        {authNotice && (
          <div className="mb-4 rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs sm:text-sm text-red-800 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{authNotice}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <GoogleSignInButton onClick={() => void onSignIn()} disabled={isLoggingIn} />
          {isLoggingIn && (
            <span className="text-xs font-medium text-slate-500">Opening Google sign-in...</span>
          )}
        </div>
      </div>
    );
  }

  const is404Error =
    apiError instanceof GoogleChatApiError
      ? apiError.isNotConfigured404
      : Boolean(apiError?.message?.toLowerCase().includes('google chat app not found'));

  return (
    <div className="space-y-4">
      {/* Connected Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm sm:text-base text-slate-900">
              Google Chat · {user?.email || 'Connected'}
            </h3>
            <p className="text-xs text-slate-500">
              Project: <span className="font-mono-num">{FIREBASE_PROJECT_ID}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadSpaces()}
            disabled={loadingSpaces}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingSpaces ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Disconnect
          </button>
        </div>
      </div>

      {/* Explicit 404 Chat App Not Configured Banner or API Error */}
      {apiError && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-900">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="space-y-2 flex-1">
              <div className="font-bold">
                {is404Error
                  ? 'Google Chat App Configuration Required (HTTP 404)'
                  : 'Google Chat API Error'}
              </div>
              <p className="text-xs sm:text-sm text-red-800">{apiError.message}</p>
              {is404Error && (
                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <a
                    href={CHAT_CONSOLE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-bold"
                  >
                    Configure Chat App in Google Cloud Console
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <span className="text-xs text-red-700">
                    Also ensure you are signed in with a Business/Enterprise Google Workspace
                    account.
                  </span>
                </div>
              )}
              <div className="pt-1 flex gap-2">
                <button
                  type="button"
                  onClick={() => void loadSpaces()}
                  className="px-3 py-1.5 rounded-lg border border-red-300 bg-white text-xs font-semibold text-red-800 hover:bg-red-100 cursor-pointer"
                >
                  Retry
                </button>
                <GoogleSignInButton
                  onClick={() => void onSignIn()}
                  disabled={isLoggingIn}
                  label="Re-authenticate with Google"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Spaces Sidebar + Message Thread */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Spaces Column */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm text-slate-900">Chat Spaces</h4>
            <span className="text-xs text-slate-500 font-mono-num">{spaces.length}</span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newSpaceName.trim()) return;
              setPendingConfirm({ kind: 'create_space', displayName: newSpaceName.trim() });
            }}
            className="flex gap-1.5"
          >
            <input
              type="text"
              placeholder="New space name..."
              value={newSpaceName}
              onChange={(e) => setNewSpaceName(e.target.value)}
              className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
            />
            <button
              type="submit"
              disabled={!newSpaceName.trim() || mutating}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              Create
            </button>
          </form>

          {loadingSpaces ? (
            <div className="space-y-2 py-2">
              <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
              <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
              <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
            </div>
          ) : spaces.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
              No Google Chat spaces found for this account. Create one above to get started.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-96 overflow-y-auto">
              {spaces.map((space) => {
                const active = selectedSpace?.name === space.name;
                return (
                  <button
                    key={space.name}
                    type="button"
                    onClick={() => setSelectedSpace(space)}
                    className={`w-full text-left px-3 py-2.5 rounded-lg border text-xs flex items-center gap-2 transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-50 border-amber-400 text-slate-950 font-bold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Hash className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span className="truncate">{space.displayName || space.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Messages Column */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-4 flex flex-col min-h-[420px]">
          <div className="pb-3 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h4 className="font-bold text-sm text-slate-900">
                {selectedSpace ? selectedSpace.displayName || selectedSpace.name : 'Select a Space'}
              </h4>
              {selectedSpace && (
                <p className="text-[11px] text-slate-500 font-mono-num">{selectedSpace.name}</p>
              )}
            </div>
            {selectedSpace && (
              <button
                type="button"
                onClick={() => void loadMessages(selectedSpace)}
                disabled={loadingMessages}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 text-xs text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${loadingMessages ? 'animate-spin' : ''}`} />
                Sync
              </button>
            )}
          </div>

          <div className="flex-1 py-4 space-y-2.5 overflow-y-auto max-h-[380px]">
            {!selectedSpace ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 py-14">
                Choose a space from the left to view live messages.
              </div>
            ) : loadingMessages ? (
              <div className="space-y-3">
                <div className="h-14 bg-slate-100 rounded-xl animate-pulse" />
                <div className="h-14 bg-slate-100 rounded-xl animate-pulse" />
                <div className="h-14 bg-slate-100 rounded-xl animate-pulse" />
              </div>
            ) : messages.length === 0 ? (
              <div className="text-center text-xs text-slate-500 py-14 border border-dashed border-slate-200 rounded-xl">
                No messages in this space yet.
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.name}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[11px] text-slate-500">
                      <span className="font-bold text-slate-800">
                        {msg.sender?.displayName || msg.sender?.name || 'Workspace Member'}
                      </span>
                      {msg.createTime && (
                        <span className="font-mono-num">
                          {new Date(msg.createTime).toLocaleString()}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-800 whitespace-pre-wrap break-words">
                      {msg.text || msg.formattedText || '(Attachment / Non-text message)'}
                    </p>
                    {msg.emojiReactionSummaries && msg.emojiReactionSummaries.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {msg.emojiReactionSummaries.map((rx, idx) => (
                          <span
                            key={`${msg.name}-rx-${idx}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-xs"
                          >
                            <span>{rx.emoji?.unicode || '👍'}</span>
                            <span className="font-mono-num text-[11px] text-slate-600">
                              {rx.reactionCount || 1}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="React 👍"
                      disabled={mutating}
                      onClick={() =>
                        setPendingConfirm({
                          kind: 'add_reaction',
                          messageName: msg.name,
                          emoji: '👍',
                        })
                      }
                      className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-amber-50 hover:text-amber-700 cursor-pointer"
                    >
                      <SmilePlus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Delete message"
                      disabled={mutating}
                      onClick={() =>
                        setPendingConfirm({
                          kind: 'delete_message',
                          messageName: msg.name,
                          preview: (msg.text || 'Message').slice(0, 120),
                        })
                      }
                      className="p-1.5 rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!selectedSpace || !messageInput.trim()) return;
              setPendingConfirm({
                kind: 'send_message',
                spaceName: selectedSpace.name,
                spaceLabel: selectedSpace.displayName || selectedSpace.name,
                text: messageInput.trim(),
              });
            }}
            className="pt-3 border-t border-slate-200 flex gap-2"
          >
            <input
              type="text"
              disabled={!selectedSpace || mutating}
              placeholder={
                selectedSpace ? 'Write a message to Google Chat...' : 'Select a space first...'
              }
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm disabled:bg-slate-100"
            />
            <button
              type="submit"
              disabled={!selectedSpace || !messageInput.trim() || mutating}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </form>
        </div>
      </div>

      {/* Mandatory Confirmation Modal before every Google Chat mutation/deletion */}
      {pendingConfirm && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4"
          onClick={() => setPendingConfirm(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-slate-900 mb-2">
              {pendingConfirm.kind === 'delete_message'
                ? 'Delete Google Chat Message?'
                : pendingConfirm.kind === 'create_space'
                ? 'Create New Google Chat Space?'
                : pendingConfirm.kind === 'add_reaction'
                ? 'Add Emoji Reaction?'
                : 'Send Message to Google Chat?'}
            </h3>
            <p className="text-sm text-slate-600 mb-4 leading-relaxed">
              {pendingConfirm.kind === 'create_space' && (
                <>
                  This will create a new Google Chat space named{' '}
                  <strong>"{pendingConfirm.displayName}"</strong> in your Workspace.
                </>
              )}
              {pendingConfirm.kind === 'send_message' && (
                <>
                  Send the following message to <strong>{pendingConfirm.spaceLabel}</strong>?
                  <span className="block mt-2 p-2.5 rounded-lg bg-slate-100 text-slate-800 text-xs">
                    {pendingConfirm.text}
                  </span>
                </>
              )}
              {pendingConfirm.kind === 'delete_message' && (
                <>
                  Permanently delete this Google Chat message? This action cannot be undone.
                  <span className="block mt-2 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-900 text-xs">
                    "{pendingConfirm.preview}"
                  </span>
                </>
              )}
              {pendingConfirm.kind === 'add_reaction' && (
                <>
                  Add reaction <strong>{pendingConfirm.emoji}</strong> to this Google Chat message?
                </>
              )}
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void executeConfirmedAction()}
                className={`px-4 py-2 rounded-lg text-sm font-bold cursor-pointer ${
                  pendingConfirm.kind === 'delete_message'
                    ? 'bg-red-600 hover:bg-red-700 text-white'
                    : 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                }`}
              >
                {pendingConfirm.kind === 'delete_message' ? 'Yes, Delete' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
