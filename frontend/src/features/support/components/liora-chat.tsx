'use client';

import { Button, PageHeader, Spinner } from '@learnova/ui';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { getApiErrorMessage } from '@/lib/api/client';
import {
  useDeleteSupportThread,
  useSendSupportMessage,
  useSupportThread,
} from '../hooks/use-support-queries';
import type { SupportMessage } from '../services/support-api';

export function LioraChat() {
  const t = useTranslations('dashboard.student.liora');
  const thread = useSupportThread();
  const send = useSendSupportMessage();
  const clearChat = useDeleteSupportThread();
  const [draft, setDraft] = useState('');
  const [optimistic, setOptimistic] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  const stored = thread.data?.messages ?? [];
  const showOptimistic =
    optimistic != null &&
    !stored.some((message) => message.role === 'user' && message.content === optimistic);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [stored.length, showOptimistic, send.isPending]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || send.isPending) return;
    setDraft('');
    setOptimistic(content);
    try {
      await send.mutateAsync(content);
      setOptimistic(null);
    } catch {
      setDraft(content);
      setOptimistic(null);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        description={t('description')}
        actions={
          stored.length > 0 ? (
            confirmClear ? (
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-caption text-muted-foreground max-w-xs">
                  {t('clearChatConfirm')}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  disabled={clearChat.isPending}
                  onClick={() => {
                    void clearChat
                      .mutateAsync()
                      .then(() => {
                        setConfirmClear(false);
                        setOptimistic(null);
                      })
                      .catch(() => undefined);
                  }}
                >
                  {t('clearChatYes')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setConfirmClear(false)}
                >
                  {t('clearChatCancel')}
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setConfirmClear(true)}
              >
                {t('clearChat')}
              </Button>
            )
          ) : null
        }
      />
      {clearChat.isError ? (
        <p className="text-danger text-sm">
          {getApiErrorMessage(clearChat.error, t('loadFailed'))}
        </p>
      ) : null}

      <div className="rounded-2xl border border-rose-200/70 bg-rose-50/80 px-4 py-3 text-sm leading-relaxed text-rose-950 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-50">
        {t('helpline')}
      </div>

      <section className="border-border/70 via-background to-background flex min-h-[32rem] flex-col overflow-hidden rounded-3xl border bg-gradient-to-b from-indigo-50/80 shadow-sm dark:from-indigo-400/10">
        <div ref={scroller} className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-6">
          {thread.isLoading ? (
            <div className="flex flex-1 items-center justify-center">
              <Spinner />
            </div>
          ) : thread.isError ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
              <p className="text-muted-foreground text-sm">{t('loadFailed')}</p>
              <Button type="button" variant="outline" onClick={() => void thread.refetch()}>
                {t('retry')}
              </Button>
            </div>
          ) : (
            <>
              <MessageBubble
                message={{
                  id: 'welcome',
                  role: 'assistant',
                  content: t('welcome'),
                  crisis: false,
                  createdAt: '',
                }}
              />
              {stored.map((message) => (
                <MessageBubble key={message.id} message={message} />
              ))}
              {showOptimistic ? (
                <MessageBubble
                  message={{
                    id: 'optimistic',
                    role: 'user',
                    content: optimistic ?? '',
                    crisis: false,
                    createdAt: '',
                  }}
                />
              ) : null}
              {send.isPending ? (
                <p className="text-caption text-muted-foreground">{t('sending')}</p>
              ) : null}
            </>
          )}
        </div>

        <form onSubmit={onSubmit} className="border-border/70 bg-background/80 border-t p-4">
          <p className="text-caption text-muted-foreground mb-3">{t('disclaimer')}</p>
          <div className="flex items-end gap-3">
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              rows={2}
              maxLength={2000}
              placeholder={t('placeholder')}
              className="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring min-h-16 flex-1 resize-none rounded-2xl border px-4 py-3 text-sm focus-visible:outline-none focus-visible:ring-2"
            />
            <Button
              type="submit"
              disabled={!draft.trim() || send.isPending}
              className="rounded-2xl"
            >
              {t('send')}
            </Button>
          </div>
          {send.isError ? (
            <p className="text-danger mt-2 text-sm">
              {getApiErrorMessage(send.error, t('loadFailed'))}
            </p>
          ) : null}
        </form>
      </section>
    </div>
  );
}

function MessageBubble({ message }: { message: SupportMessage }) {
  const mine = message.role === 'user';
  return (
    <div className={mine ? 'flex justify-end' : 'flex justify-start'}>
      <div
        className={
          mine
            ? 'bg-primary text-primary-foreground max-w-[80%] rounded-3xl rounded-br-md px-4 py-3 text-sm leading-relaxed'
            : 'border-border/70 bg-background/90 text-foreground max-w-[80%] rounded-3xl rounded-bl-md border px-4 py-3 text-sm leading-relaxed'
        }
      >
        <p className="whitespace-pre-wrap">{message.content}</p>
      </div>
    </div>
  );
}
