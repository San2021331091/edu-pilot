'use client';

import { KeyboardEvent, useEffect, useRef, useState } from 'react';
import { Check, MessageCircle, Pencil, Send, Trash2, X } from 'lucide-react';
import { Socket } from 'socket.io-client';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, Button, Card, Textarea } from '@/components/ui';
import { useRoomMessagesQuery } from '@/store/api';
import { useAppSelector } from '@/store/hooks';
import { RoomMessage } from '@/types';
import { initials } from '@/lib/utils';

type Props = { roomId: string; socket: Socket | null; online: boolean };

export function RoomChatPanel({ roomId, socket, online }: Props) {
  const userId = useAppSelector((state) => state.auth.user?.id);
  const query = useRoomMessagesQuery(roomId);
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const appendMessage = (message: RoomMessage) =>
    setMessages((current) => {
      if (current.some((item) => item.id === message.id)) return current;
      return [...current, message].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    });

  useEffect(() => {
    const loaded = query.data;
    if (!loaded) return;
    setMessages((current) => {
      const merged = new Map([...loaded, ...current].map((message) => [message.id, message]));
      return [...merged.values()].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    });
  }, [query.data]);

  useEffect(() => {
    if (!socket) return;
    const onMessage = (message: RoomMessage) => { if (message.roomId === roomId) appendMessage(message); };
    const onUpdated = (message: RoomMessage) => { if (message.roomId === roomId) setMessages((current) => current.map((item) => (item.id === message.id ? message : item))); };
    const onDeleted = (event: { roomId: string; messageId: string }) => { if (event.roomId === roomId) setMessages((current) => current.filter((item) => item.id !== event.messageId)); };
    socket.on('room.message.created', onMessage);
    socket.on('room.message.updated', onUpdated);
    socket.on('room.message.deleted', onDeleted);
    return () => {
      socket.off('room.message.created', onMessage);
      socket.off('room.message.updated', onUpdated);
      socket.off('room.message.deleted', onDeleted);
    };
  }, [roomId, socket]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  const sendMessage = () => {
    const body = draft.trim();
    if (!body || !socket || !online || sending) return;
    setSending(true);
    socket.timeout(8000).emit('room.message.send', { roomId, body }, (timeoutError: Error | null, result?: { ok?: boolean; message?: RoomMessage; error?: string }) => {
      setSending(false);
      if (timeoutError || !result?.ok || !result.message) {
        toast.error(result?.error ?? 'Message could not be sent. Check your connection and try again.');
        return;
      }
      appendMessage(result.message);
      setDraft('');
    });
  };

  const saveEdit = (messageId: string) => {
    const body = editBody.trim();
    if (!body || !socket || !online) return;
    socket.timeout(8000).emit('room.message.edit', { roomId, messageId, body }, (timeoutError: Error | null, result?: { ok?: boolean; message?: RoomMessage; error?: string }) => {
      if (timeoutError || !result?.ok || !result.message) {
        toast.error(result?.error ?? 'Message could not be updated.');
        return;
      }
      setMessages((current) => current.map((item) => (item.id === messageId ? result.message! : item)));
      setEditingId(null);
      setEditBody('');
    });
  };

  const removeMessage = (messageId: string) => {
    if (!socket || !online || !window.confirm('Delete this message?')) return;
    socket.timeout(8000).emit('room.message.delete', { roomId, messageId }, (timeoutError: Error | null, result?: { ok?: boolean; error?: string }) => {
      if (timeoutError || !result?.ok) {
        toast.error(result?.error ?? 'Message could not be deleted.');
        return;
      }
      setMessages((current) => current.filter((item) => item.id !== messageId));
    });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  };

  return (
    <Card as="section" className="card-pad room-chat-panel" aria-label="Room text chat">
      <div className="section-row mt-0 mb-3">
        <div>
          <h2 className="section-heading flex items-center gap-2"><MessageCircle size={16} /> Room chat</h2>
          <p className="section-caption">Messages are saved so members can catch up later.</p>
        </div>
        <span className={`room-connection-pill${online ? ' is-online' : ''}`}>{online ? 'Live' : 'Offline'}</span>
      </div>

      <div className="room-chat-messages" aria-live="polite" aria-relevant="additions text">
        {query.isLoading && !messages.length ? <p className="section-caption">Loading room messages…</p> : null}
        {query.error && !messages.length ? <p className="section-caption">Could not load earlier messages. New messages will appear here while connected.</p> : null}
        {!query.isLoading && !query.error && !messages.length ? (
          <div className="room-chat-empty">
            <MessageCircle size={19} />
            <span>No messages yet. Say hello to the group.</span>
          </div>
        ) : null}
        {messages.map((message) => {
          const own = message.authorId === userId;
          return (
            <article className={`room-chat-message${own ? ' is-own' : ''}`} key={message.id}>
              {!own && (
                <Avatar className="size-7 text-[11px] room-chat-avatar" aria-hidden="true">
                  <AvatarFallback>{initials(message.author.name)}</AvatarFallback>
                </Avatar>
              )}
              <div className="room-chat-message-main">
                <div className="room-chat-meta">
                  <strong>{own ? 'You' : message.author.name}</strong>
                  <time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>
                </div>
                {editingId === message.id ? (
                  <div>
                    <Textarea rows={3} maxLength={2000} value={editBody} onChange={(event) => setEditBody(event.target.value)} aria-label="Edit message" />
                    <div className="mt-1.5 flex justify-end gap-1.5">
                      <Button size="sm" disabled={!editBody.trim() || !online} onClick={() => saveEdit(message.id)}><Check size={13} /> Save</Button>
                      <Button variant="outline" size="sm" onClick={() => { setEditingId(null); setEditBody(''); }}><X size={13} /> Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p>{message.body}</p>
                    {own && (
                      <div className="mt-1 flex justify-end gap-1">
                        <Button variant="ghost" size="sm" aria-label="Edit message" disabled={!online} onClick={() => { setEditingId(message.id); setEditBody(message.body); }}>
                          <Pencil size={12} />
                        </Button>
                        <Button variant="ghost" size="sm" aria-label="Delete message" disabled={!online} onClick={() => removeMessage(message.id)}>
                          <Trash2 size={12} />
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </article>
          );
        })}
        <div ref={endRef} />
      </div>

      <form className="room-chat-form" onSubmit={(event) => { event.preventDefault(); sendMessage(); }}>
        <Textarea
          aria-label="Write a message"
          rows={2}
          maxLength={2000}
          placeholder={online ? 'Message everyone in this room…' : 'Reconnect to send a message…'}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          disabled={!online || sending}
        />
        <div className="room-chat-form-footer">
          <span className="section-caption">Enter to send · Shift + Enter for a new line · {draft.length}/2000</span>
          <Button type="submit" size="sm" disabled={!draft.trim() || !online || sending}>
            <Send size={14} /> {sending ? 'Sending…' : 'Send'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
