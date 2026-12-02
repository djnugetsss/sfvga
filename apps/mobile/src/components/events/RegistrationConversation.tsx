import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { listenForConversationWakeup } from '@/utils/conversationWakeup';
import { Text, View } from 'react-native';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import type { RegistrationMessage } from '@sfvga/shared-types';
import { getFirestoreDb } from '@/services/firebase';
import { functionsClient } from '@/services/functionsClient';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { toDate, formatRelative } from '@/utils/dateFormat';
import Button from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useTheme } from '@/providers/ThemeProvider';
import { paymentRequestId } from '@/utils/payment';

export function RegistrationConversation({
  eventId,
  registrationId,
  showIntro = true,
  onNewMessage,
}: {
  eventId: string;
  registrationId: string;
  showIntro?: boolean;
  onNewMessage?: (initial: boolean) => void;
}) {
  const { typography, colors, spacing } = useTheme();
  const [messages, setMessages] = useState<RegistrationMessage[]>([]);
  const latestMessageId = messages[messages.length - 1]?.id;
  const lastDisplayedMessage = useRef<string>();
  useEffect(() => {
    if (!latestMessageId || lastDisplayedMessage.current === latestMessageId) return;
    const initial = lastDisplayedMessage.current === undefined;
    lastDisplayedMessage.current = latestMessageId;
    onNewMessage?.(initial);
  }, [latestMessageId, onNewMessage]);
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showEarlier, setShowEarlier] = useState(false);
  const [loading, setLoading] = useState(true);
  const [outgoing, setOutgoing] = useState<{
    body: string;
    requestId: string;
    sent: boolean;
  } | null>(null);
  const lastReadMessage = useRef<string>();
  const pending = useRef<{ body: string; requestId: string }>();
  useEffect(() => {
    // Warm the authenticated message endpoint while the member reads the thread.
    void functionsClient
      .call('registrations_sendMessage', {
        prepare: true,
        senderRole: 'member',
        eventId,
        registrationId,
      })
      .catch(() => undefined);
  }, [eventId, registrationId]);
  const retryMessages = useRef<() => void>();
  useFocusEffect(useCallback(() => {
    let active = true;
    let generation = 0;
    let stop: (() => void) | undefined;
    const connect = () => {
      stop?.();
      const version = ++generation;
      stop = onSnapshot(
        query(
          collection(
            getFirestoreDb(),
            'events',
            eventId,
            'registrations',
            registrationId,
            'messages',
          ),
          orderBy('createdAt'),
        ),
        (snap) => {
          if (!active || version !== generation || (snap.empty && snap.metadata.fromCache)) return;
          setLoading(false);
          setError('');
          setMessages(snap.docs.map((d) => ({ ...d.data(), id: d.id }) as RegistrationMessage));
          setOutgoing((current) =>
            current && snap.docs.some((doc) => doc.id === current.requestId) ? null : current,
          );
          const latest = snap.docs[snap.docs.length - 1];
          const readKey = latest ? `${eventId}/${registrationId}/${latest.id}` : '';
          if (latest && latest.data().senderRole !== 'member' && lastReadMessage.current !== readKey) {
            lastReadMessage.current = readKey;
            void functionsClient
              .call('registrations_markMessagesRead', {
                eventId,
                registrationId,
                requestId: paymentRequestId(),
                lastMessageId: latest.id,
              })
              .catch(() => {
                if (lastReadMessage.current === readKey) lastReadMessage.current = undefined;
                if (active && version === generation) setError('Could not mark messages as read. Retry to reconnect.');
              });
          }
        },
        (e) => {
          if (!active || version !== generation) return;
          setLoading(false);
          setError(e.message);
        },
      );
    };
    retryMessages.current = connect;
    connect();
    const stopWakeup = listenForConversationWakeup(eventId, registrationId, connect);
    return () => { active = false; generation++; retryMessages.current = undefined; stopWakeup(); stop?.(); };
  }, [eventId, registrationId]));
  async function send() {
    if (!body.trim() || busy) return;
    if (pending.current?.body !== body.trim())
      pending.current = { body: body.trim(), requestId: paymentRequestId() };
    const draft = pending.current;
    setBusy(true);
    setError('');
    setOutgoing({ ...draft, sent: false });
    try {
      await functionsClient.call('registrations_sendMessage', {
        senderRole: 'member',
        eventId,
        registrationId,
        ...draft,
      });
      setBody('');
      setOutgoing((current) =>
        current?.requestId === draft.requestId ? { ...current, sent: true } : current,
      );
      pending.current = undefined;
    } catch (e) {
      setOutgoing(null);
      setError(e instanceof Error ? e.message : 'Could not send. Please retry.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card style={{ gap: spacing.md, marginTop: showIntro ? spacing.sm : 0 }}>
      {showIntro ? (
        <>
          <Text style={[typography.headingMedium, { color: colors.textPrimary }]}>
            Message an organizer
          </Text>
          <Text style={[typography.bodyMedium, { color: colors.textSecondary }]}>
            Private messages about your registration.
          </Text>
        </>
      ) : null}
      {loading ? (
        <View accessibilityLabel="Loading messages" style={{ gap: spacing.sm }}>
          <Skeleton height={64} width="76%" />
          <Skeleton height={64} width="68%" style={{ alignSelf: 'flex-end' }} />
        </View>
      ) : !messages.length && !outgoing ? (
        <Text style={[typography.bodyMedium, { color: colors.textSecondary }]}>
          Have a question about your registration? Send a message below.
        </Text>
      ) : null}
      {messages.length > 8 ? (
        <Button
          title={
            showEarlier ? 'Show recent messages' : `Show ${messages.length - 8} earlier messages`
          }
          variant="text"
          onPress={() => setShowEarlier(!showEarlier)}
        />
      ) : null}
      {(showEarlier ? messages : messages.slice(-8)).map((message) => (
        <View
          key={message.id}
          style={{
            padding: spacing.md,
            gap: spacing.xs,
            maxWidth: message.senderRole === 'system' ? '100%' : '86%',
            alignSelf:
              message.senderRole === 'system'
                ? 'center'
                : message.senderRole === 'member'
                  ? 'flex-end'
                  : 'flex-start',
            borderRadius: 16,
            borderBottomRightRadius: message.senderRole === 'member' ? 4 : 16,
            borderBottomLeftRadius: message.senderRole === 'organizer' ? 4 : 16,
            backgroundColor:
              message.senderRole === 'member' ? colors.accentSoft : colors.surfaceMuted,
          }}
        >
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {message.senderRole === 'member'
              ? 'You'
              : message.senderRole === 'system'
                ? 'Registration update'
                : 'SFVGA organizer'}
          </Text>
          <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>{message.body}</Text>
          {toDate(message.createdAt) ? (
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              {formatRelative(toDate(message.createdAt)!)}
            </Text>
          ) : null}
        </View>
      ))}
      {outgoing && !messages.some((message) => message.id === outgoing.requestId) ? (
        <View
          style={{
            alignSelf: 'flex-end',
            maxWidth: '86%',
            backgroundColor: colors.accentSoft,
            borderRadius: 16,
            borderBottomRightRadius: 4,
            padding: spacing.md,
            gap: spacing.xs,
          }}
        >
          <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>
            {outgoing.body}
          </Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {outgoing.sent ? 'Sent' : 'Sending…'}
          </Text>
        </View>
      ) : null}
      <Input
        label="Your message"
        placeholder="How can we help?"
        value={body}
        onChangeText={setBody}
        multiline
        maxLength={2000}
        editable={!busy}
        style={{ minHeight: 80 }}
      />
      <View style={{ alignSelf: 'flex-end', minWidth: 112 }}>
        <Button
          title="Send message"
          onPress={() => void send()}
          loading={busy}
          disabled={!body.trim()}
        />
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={{ color: colors.error }}>
          {error}
        </Text>
      ) : null}
      {error ? <Button title="Retry messages" variant="secondary" onPress={() => retryMessages.current?.()} /> : null}
    </Card>
  );
}
