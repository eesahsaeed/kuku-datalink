import React, { useEffect, useRef, useState } from 'react';
import {
  MessageScroller,
  MessageScrollerViewport,
  MessageScrollerContent,
} from 'components/ui/message-scroller';
import { Message, MessageContent, MessageFooter, MessageGroup, MessageHeader } from 'components/ui/message';
import { Bubble, BubbleContent } from 'components/ui/bubble';
import { Marker, MarkerContent } from 'components/ui/marker';
import { Avatar, AvatarFallback } from 'components/ui/avatar';
import { Button } from 'components/ui/button';
import { Textarea } from 'components/ui/textarea';
import { getDateSeparatorLabel } from './ticketChatUtils';
import ThreeDotsTypingIndicator from './ThreeDotsTypingIndicator';

const TicketThread = ({
  threadMessages = [],
  unreadMarkerMessageId = null,
  typingText = '',
  emptyCopy = 'No messages yet.',
  composerPlaceholder = 'Write a message...',
  composerHelper = 'Press Enter to send. Use Shift + Enter for a new line.',
  viewportRef,
  composerRef,
  composerDisabled = false,
  loading = false,
  connectionState = 'connected',
  roomState = 'joined',
  onComposerTextChange,
  onSendMessage,
}) => {
  const [text, setText] = useState('');
  const contentRef = useRef(null);

  useEffect(() => {
    const viewport = viewportRef?.current;
    if (viewport) viewport.scrollTop = viewport.scrollHeight;
  }, [threadMessages.length, viewportRef]);

  const submit = () => {
    const messageText = text.trim();
    if (!messageText || composerDisabled) return;
    setText('');
    onComposerTextChange?.('');
    Promise.resolve(
      onSendMessage?.({ text: messageText, createdAt: new Date().toISOString() })
    ).then((sent) => {
      if (sent === false) {
        setText(messageText);
        onComposerTextChange?.(messageText);
      }
    });
  };

  const status = connectionState === 'error' || roomState === 'error'
    ? 'Live updates are unavailable. Reconnect or refresh to try again.'
    : connectionState !== 'connected' || roomState === 'joining'
      ? 'Reconnecting to live support…'
      : '';

  return (
    <div className="flex h-full min-h-0 flex-col">
      {status ? <div className="border-b px-3 py-2 text-sm text-muted-foreground" role="status">{status}</div> : null}
      <MessageScroller className="min-h-0 flex-1">
        <MessageScrollerViewport ref={viewportRef} className="kuku-scrollbar kuku-scrollbar-y">
          <MessageScrollerContent ref={contentRef} className="gap-4 p-3">
            {loading ? <div className="py-6 text-center text-sm text-muted-foreground" role="status">Loading messages…</div> : null}
            {!loading && threadMessages.length === 0 ? <div className="py-6 text-center text-sm text-muted-foreground">{emptyCopy}</div> : null}
            {!loading && threadMessages.length > 0 ? (
              <MessageGroup>
                {threadMessages.map((message, index) => {
                  const metadata = message.metadata?.custom || {};
                  const outgoing = metadata.senderType !== 'agent';
                  const sender = metadata.senderName || (outgoing ? 'You' : 'Support');
                  const timestamp = message.createdAt instanceof Date ? message.createdAt : new Date(message.createdAt);
                  const dateLabel = getDateSeparatorLabel(threadMessages, index);
                  const timeLabel = Number.isFinite(timestamp.getTime())
                    ? timestamp.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
                    : '';

                  return (
                    <React.Fragment key={message.id}>
                      {dateLabel ? <Marker variant="separator"><MarkerContent>{dateLabel}</MarkerContent></Marker> : null}
                      {unreadMarkerMessageId === message.id ? <Marker variant="separator"><MarkerContent>New messages</MarkerContent></Marker> : null}
                      <Message align={outgoing ? 'end' : 'start'} className={metadata.failed ? 'opacity-70' : ''}>
                        <Avatar className="mt-1"><AvatarFallback>{sender.slice(0, 1).toUpperCase()}</AvatarFallback></Avatar>
                        <MessageContent>
                          <MessageHeader>{sender}</MessageHeader>
                          <Bubble align={outgoing ? 'end' : 'start'} variant={outgoing ? 'default' : 'secondary'}>
                            <BubbleContent>{message.content?.map((part) => part.text || '').join('\n')}</BubbleContent>
                          </Bubble>
                          <MessageFooter>{timeLabel}{metadata.failed ? ' · Failed to send' : ''}</MessageFooter>
                        </MessageContent>
                      </Message>
                    </React.Fragment>
                  );
                })}
              </MessageGroup>
            ) : null}
          </MessageScrollerContent>
        </MessageScrollerViewport>
      </MessageScroller>
      <div className="chat-composer-shell border-t p-3">
        {typingText ? <ThreeDotsTypingIndicator label={typingText} /> : null}
        <div className="chat-composer-helper mb-2 text-xs text-muted-foreground">{composerHelper}</div>
        <div className="flex items-end gap-2">
          <Textarea
            ref={composerRef}
            className="min-h-10 max-h-36 resize-none bg-background text-foreground"
            rows={1}
            placeholder={composerPlaceholder}
            value={text}
            disabled={composerDisabled}
            onChange={(event) => {
              setText(event.target.value);
              onComposerTextChange?.(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
          />
          <Button type="button" onClick={submit} disabled={composerDisabled || !text.trim()} aria-label="Send message">
            <i className="tim-icons icon-send" aria-hidden="true" />
            <span>Send</span>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default TicketThread;
