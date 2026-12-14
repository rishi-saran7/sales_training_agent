"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { ArrowLeft, Loader2, MessageSquare, Plus, Send } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { ChatBubble } from "@/components/call/ChatBubble";
import { RoleBadge } from "@/components/data/RoleBadge";
import { EmptyState } from "@/components/feedback/EmptyState";
import { AppShell } from "@/components/layout/AppShell";
import { RouteGate } from "@/components/layout/RouteGate";
import type { GateSession } from "@/components/layout/RouteGate";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import type { Contact, Conversation, Message } from "@/lib/types";
import { cn } from "@/lib/utils";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:3001";

function sameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

/** Short time for list rows: time today, "Yesterday", otherwise a short date. */
function shortTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  if (sameDay(d, now)) return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return "Yesterday";
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

function dayLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (sameDay(d, now)) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return "Yesterday";
  return d.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
}

function MessagesContent({ session }: { session: GateSession }) {
  // The route gate only renders this for an authenticated user.
  const { authToken, userId, authEmail: userEmail, role, organizationName } = session;
  const isAdmin = role === "admin";

  const [loading, setLoading] = useState(true);
  const loadedOnce = useRef(false);

  // Contacts & conversations
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);

  // Active chat
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messageInput, setMessageInput] = useState("");
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  // Id of the conversation currently shown, so late responses for a previous one are dropped.
  const activeIdRef = useRef<string | null>(null);

  // New conversation panel
  const [showNewChat, setShowNewChat] = useState(false);

  // Below 1024px: list and chat are separate panes (list visible when true).
  const [showSidebar, setShowSidebar] = useState(true);

  // Load conversations + contacts
  const loadConversations = useCallback(async () => {
    if (!authToken) return;
    try {
      const res = await fetch(`${API_BASE}/api/conversations`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setConversations(data.conversations || []);
      }
    } catch {
      // ignore
    }
  }, [authToken]);

  const loadContacts = useCallback(async () => {
    if (!authToken) return;
    try {
      const res = await fetch(`${API_BASE}/api/messages/contacts`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setContacts(data.contacts || []);
      }
    } catch {
      // ignore
    }
  }, [authToken]);

  useEffect(() => {
    if (!authToken) return;
    // Only the first load shows the skeleton; token refreshes keep the open chat mounted.
    if (!loadedOnce.current) setLoading(true);
    Promise.all([loadConversations(), loadContacts()]).finally(() => {
      loadedOnce.current = true;
      setLoading(false);
    });
  }, [authToken, loadConversations, loadContacts]);

  // Switching conversations: drop the previous thread immediately and show a skeleton until the new one arrives.
  useEffect(() => {
    activeIdRef.current = activeConversation?.id ?? null;
    setMessages([]);
    setMessagesLoading(activeConversation !== null);
  }, [activeConversation?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load messages for active conversation
  const loadMessages = useCallback(async () => {
    if (!authToken || !activeConversation) return;
    const convId = activeConversation.id;
    try {
      const res = await fetch(`${API_BASE}/api/conversations/${convId}/messages`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (activeIdRef.current !== convId) return;
        setMessages(data.messages || []);
      }
    } catch {
      // ignore
    } finally {
      if (activeIdRef.current === convId) setMessagesLoading(false);
    }
  }, [authToken, activeConversation]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  // Mark messages as read when opening a conversation
  useEffect(() => {
    if (!authToken || !activeConversation) return;

    async function markRead() {
      try {
        await fetch(`${API_BASE}/api/conversations/${activeConversation!.id}/read-all`, {
          method: "POST",
          headers: { Authorization: `Bearer ${authToken}` },
        });
        // Refresh conversation list to update unread counts
        loadConversations();
      } catch {
        // ignore
      }
    }

    markRead();
  }, [authToken, activeConversation, loadConversations]);

  // Realtime subscription for new messages
  useEffect(() => {
    if (!activeConversation) return;

    const channel = supabase
      .channel(`messages:${activeConversation.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${activeConversation.id}`,
        },
        (payload) => {
          const newMsg = payload.new as Message;
          setMessages((prev) => {
            // Avoid duplicates
            if (prev.some((m) => m.id === newMsg.id)) return prev;
            return [...prev, newMsg];
          });
          // Mark as read if the msg is from the other person
          if (newMsg.sender_id !== userId) {
            fetch(`${API_BASE}/api/messages/${newMsg.id}/read`, {
              method: "PATCH",
              headers: { Authorization: `Bearer ${authToken}` },
            }).catch(() => {});
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeConversation, userId, authToken]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Poll conversations every 10s to update unread counts
  useEffect(() => {
    if (!authToken) return;
    const interval = setInterval(loadConversations, 10000);
    return () => clearInterval(interval);
  }, [authToken, loadConversations]);

  // Auto-grow the composer (and reset it after sending).
  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [messageInput, activeConversation]);

  async function sendMessage() {
    if (!messageInput.trim() || !activeConversation || sending) return;
    const convId = activeConversation.id;
    setSending(true);
    try {
      const res = await fetch(`${API_BASE}/api/conversations/${convId}/messages`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${authToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ content: messageInput.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        if (activeIdRef.current === convId) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === data.message.id)) return prev;
            return [...prev, data.message];
          });
          setMessageInput("");
        }
        loadConversations(); // refresh last message
      }
    } catch {
      // ignore
    } finally {
      setSending(false);
    }
  }

  async function startConversation(contactUserId: string) {
    try {
      const res = await fetch(`${API_BASE}/api/conversations`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${authToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ otherUserId: contactUserId }),
      });
      if (res.ok) {
        const data = await res.json();
        await loadConversations();
        // Find the conversation and activate it
        const conv = data.conversation;
        const emailMap = contacts.reduce((acc, c) => ({ ...acc, [c.user_id]: c.email }), {} as Record<string, string>);
        const otherId = conv.participant_1 === userId ? conv.participant_2 : conv.participant_1;
        setActiveConversation({
          ...conv,
          otherUserId: otherId,
          otherEmail: emailMap[otherId] || otherId,
          myEmail: userEmail,
          lastMessage: null,
          lastMessageAt: conv.updated_at,
          unreadCount: 0,
          participant_1_email: emailMap[conv.participant_1] || conv.participant_1,
          participant_2_email: emailMap[conv.participant_2] || conv.participant_2,
        });
        setShowNewChat(false);
        setShowSidebar(false);
      }
    } catch {
      // ignore
    }
  }

  function openConversation(conv: Conversation) {
    setActiveConversation(conv);
    setShowSidebar(false);
  }

  function displayNameOf(conv: Conversation): string {
    return isAdmin ? `${conv.participant_1_email} ↔ ${conv.participant_2_email}` : conv.otherEmail;
  }

  // Filter contacts that don't already have a conversation
  const existingOtherIds = new Set(conversations.map((c) => c.otherUserId));
  const newContacts = contacts.filter((c) => !existingOtherIds.has(c.user_id));

  const unreadTotal = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
  const listLoading = loading;

  // Below 1024px the chat replaces the list; from 1024px both are always visible.
  const mobileShowsChat = activeConversation !== null && !showSidebar;

  return (
    <AppShell
      role={role}
      email={userEmail}
      organizationName={organizationName}
      authToken={authToken}
      unreadMessages={unreadTotal}
      bleed
    >
      <div className="flex h-[calc(100dvh-3.5rem)] min-h-0 lg:h-dvh">
        {/* Conversation list */}
        <section
          aria-label="Conversations"
          className={cn(
            "min-h-0 w-full flex-col border-border bg-surface lg:flex lg:w-80 lg:shrink-0 lg:border-r",
            mobileShowsChat ? "hidden" : "flex"
          )}
        >
          <div className="flex min-h-14 items-center justify-between gap-2 border-b border-border px-4">
            <h1 className="font-grotesk text-xl font-bold text-foreground">Messages</h1>
            {newContacts.length > 0 && (
              <Button
                size="sm"
                variant={showNewChat ? "secondary" : "outline"}
                aria-expanded={showNewChat}
                onClick={() => setShowNewChat(!showNewChat)}
              >
                <Plus aria-hidden="true" />
                New
              </Button>
            )}
          </div>

          {/* New chat contact selector */}
          {showNewChat && (
            <div className="max-h-56 overflow-y-auto border-b border-border bg-inset p-2">
              <p className="px-2 pb-1 text-sm text-text-secondary">Select a contact:</p>
              {newContacts.map((c) => (
                <button
                  key={c.user_id}
                  type="button"
                  onClick={() => startConversation(c.user_id)}
                  className="flex min-h-11 w-full flex-col items-start justify-center rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-surface-2"
                >
                  <span className="max-w-full break-all text-base font-semibold text-foreground">{c.email}</span>
                  <span className="text-sm text-text-secondary">
                    {c.role}
                    {c.organizationName ? ` · ${c.organizationName}` : ""}
                  </span>
                </button>
              ))}
              {newContacts.length === 0 && (
                <p className="px-2 text-sm text-text-muted">No more contacts available.</p>
              )}
            </div>
          )}

          {/* Conversation list */}
          <ScrollArea className="min-h-0 flex-1">
            {listLoading ? (
              <div role="status" className="space-y-1 p-2">
                <span className="sr-only">Loading messages...</span>
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-3 p-2">
                    <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-2/3" />
                      <Skeleton className="h-3 w-full" />
                    </div>
                  </div>
                ))}
              </div>
            ) : conversations.length === 0 ? (
              <p className="p-6 text-center text-base text-text-secondary">No conversations yet.</p>
            ) : (
              <ul className="p-2">
                {conversations.map((conv) => {
                  const isActive = activeConversation?.id === conv.id;
                  const displayName = displayNameOf(conv);
                  return (
                    <li key={conv.id}>
                      <button
                        type="button"
                        onClick={() => openConversation(conv)}
                        aria-current={isActive ? "true" : undefined}
                        className={cn(
                          "flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors",
                          isActive ? "bg-nav-active" : "hover:bg-surface-2"
                        )}
                      >
                        <Avatar className="h-10 w-10 shrink-0">
                          <AvatarFallback className="bg-primary-soft font-semibold uppercase text-primary">
                            {(displayName.trim().charAt(0) || "?").toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span
                              className={cn(
                                "truncate text-base text-foreground",
                                conv.unreadCount > 0 ? "font-semibold" : "font-medium"
                              )}
                            >
                              {displayName}
                            </span>
                            <span className="shrink-0 text-xs text-text-muted">{shortTime(conv.lastMessageAt)}</span>
                          </span>
                          <span className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm text-text-secondary">
                              {conv.lastMessage || "No messages yet"}
                            </span>
                            {conv.unreadCount > 0 && (
                              <Badge className="shrink-0 px-2">
                                <span aria-hidden="true">{conv.unreadCount}</span>
                                <span className="sr-only">{conv.unreadCount} unread</span>
                              </Badge>
                            )}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </ScrollArea>
        </section>

        {/* Chat panel */}
        <section
          aria-label="Chat"
          className={cn("min-h-0 min-w-0 flex-1 flex-col bg-background lg:flex", mobileShowsChat ? "flex" : "hidden")}
        >
          {!activeConversation ? (
            <div className="flex flex-1 items-center justify-center p-6">
              <EmptyState
                icon={MessageSquare}
                title="Select a conversation"
                description="Pick a chat from the list or start a new one."
                className="border-0"
              />
            </div>
          ) : (
            <>
              {/* Chat header */}
              <div className="flex min-h-14 items-center gap-2 border-b border-border px-3">
                <Button
                  variant="ghost"
                  size="icon"
                  className="lg:hidden"
                  aria-label="Back to conversations"
                  onClick={() => {
                    setActiveConversation(null);
                    setShowSidebar(true);
                  }}
                >
                  <ArrowLeft aria-hidden="true" />
                </Button>
                <h2 className="min-w-0 truncate text-lg font-semibold text-foreground">
                  {displayNameOf(activeConversation)}
                </h2>
              </div>

              {/* Messages */}
              <ScrollArea className="min-h-0 flex-1">
                <div
                  className="flex min-h-full flex-col gap-3 px-4 py-4"
                  role="log"
                  aria-live="polite"
                  aria-label="Messages"
                >
                  {messagesLoading ? (
                    <div role="status" className="space-y-4">
                      <span className="sr-only">Loading conversation...</span>
                      <Skeleton className="h-12 w-2/3" />
                      <Skeleton className="ml-auto h-12 w-1/2" />
                      <Skeleton className="h-12 w-3/5" />
                    </div>
                  ) : messages.length === 0 ? (
                    <p className="m-auto text-center text-base text-text-secondary">No messages yet. Say hello! 👋</p>
                  ) : (
                    messages.map((msg, index) => {
                      const isMine = msg.sender_id === userId;
                      const prev = messages[index - 1];
                      const newDay = !prev || !sameDay(new Date(prev.created_at), new Date(msg.created_at));
                      const time = new Date(msg.created_at).toLocaleTimeString([], {
                        hour: "numeric",
                        minute: "2-digit",
                      });
                      return (
                        <div key={msg.id} className="flex flex-col gap-3">
                          {newDay && (
                            <div className="flex items-center gap-3 py-1" role="separator" aria-label={dayLabel(msg.created_at)}>
                              <span className="h-px flex-1 bg-border" />
                              <span className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                                {dayLabel(msg.created_at)}
                              </span>
                              <span className="h-px flex-1 bg-border" />
                            </div>
                          )}
                          <ChatBubble
                            side={isMine ? "you" : "them"}
                            label={
                              !isMine && (msg.sender_role || msg.sender_email) ? (
                                <>
                                  {msg.sender_role ? <RoleBadge role={msg.sender_role} /> : null}
                                  {msg.sender_email ? (
                                    <span className="truncate font-normal text-text-secondary">{msg.sender_email}</span>
                                  ) : null}
                                </>
                              ) : undefined
                            }
                            text={msg.content}
                            meta={isMine && msg.read ? `${time} · Read` : time}
                          />
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>
              </ScrollArea>

              {/* Message input */}
              <form
                className="flex items-end gap-2 border-t border-border bg-surface p-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage();
                }}
              >
                <Label htmlFor="message-input" className="sr-only">
                  Message
                </Label>
                <Textarea
                  id="message-input"
                  ref={composerRef}
                  rows={1}
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                  placeholder="Type a message..."
                  className="max-h-40 min-h-11 flex-1 resize-none py-2.5"
                />
                <Button type="submit" disabled={sending || !messageInput.trim()} aria-label="Send message">
                  {sending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
                  <span className="hidden sm:inline">Send</span>
                </Button>
              </form>
            </>
          )}
        </section>
      </div>
    </AppShell>
  );
}

/** Messages are open to every role. */
export default function MessagesPage() {
  return (
    <RouteGate allow={["admin", "trainer", "trainee"]} redirects={{}}>
      {(session) => <MessagesContent session={session} />}
    </RouteGate>
  );
}
