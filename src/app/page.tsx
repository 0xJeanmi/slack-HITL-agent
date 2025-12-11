'use client';

import { useState, useRef, useEffect } from 'react';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  status?: 'pending' | 'approved' | 'rejected';
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [pendingApproval, setPendingApproval] = useState(false);
  const [conversationId] = useState(() => crypto.randomUUID());
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Poll for approval status when pending
  useEffect(() => {
    if (!pendingApproval) return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/agent?conversationId=${conversationId}`);
        const data = await res.json();
        
        if (!data.pendingApproval && data.lastMessage) {
          // Approval resolved!
          setPendingApproval(false);
          
          // Update the last message or add new one
          setMessages(prev => {
            const lastMsg = prev[prev.length - 1];
            if (lastMsg?.status === 'pending') {
              // Add the resolution message
              return [...prev, {
                id: crypto.randomUUID(),
                role: 'assistant',
                content: data.lastMessage.content,
                status: data.lastMessage.status,
              }];
            }
            return prev;
          });
        }
      } catch (err) {
        console.error('Polling error:', err);
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [pendingApproval, conversationId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: input.trim(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage.content,
          conversationId,
        }),
      });

      const data = await res.json();

      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: data.response,
        status: data.status === 'pending_approval' ? 'pending' : undefined,
      };

      setMessages(prev => [...prev, assistantMessage]);

      if (data.status === 'pending_approval') {
        setPendingApproval(true);
      }
    } catch (error) {
      console.error('Error:', error);
      setMessages(prev => [...prev, {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: 'Sorry, something went wrong. Please try again.',
      }]);
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-2xl flex flex-col h-[85vh]">
        {/* Header */}
        <header className="text-center mb-6">
          <h1 className="text-3xl font-bold gradient-text mb-2">
            Support Agent
          </h1>
          <p className="text-[var(--text-secondary)] text-sm">
            AI-powered support with human approval when needed
          </p>
        </header>

        {/* Chat container */}
        <div className="flex-1 glass-card p-4 md:p-6 overflow-hidden flex flex-col">
          {/* Messages area */}
          <div className="flex-1 overflow-y-auto space-y-4 pr-2">
            {messages.length === 0 ? (
              <div className="h-full flex items-center justify-center">
                <div className="text-center">
                  <div className="text-5xl mb-4">💬</div>
                  <p className="text-[var(--text-muted)]">
                    Hi! How can I help you today?
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2 justify-center">
                    {['Request a refund', 'Cancel subscription', 'Account info'].map((suggestion) => (
                      <button
                        key={suggestion}
                        onClick={() => setInput(suggestion)}
                        className="text-xs px-3 py-1.5 rounded-full border border-[var(--border-subtle)] 
                                   text-[var(--text-secondary)] hover:border-[var(--accent-primary)] 
                                   hover:text-[var(--accent-secondary)] transition-colors"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((message) => (
                <div
                  key={message.id}
                  className={`message-enter flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                      message.role === 'user'
                        ? 'bg-[var(--accent-primary)] text-white'
                        : 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]'
                    }`}
                  >
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">
                      {message.content}
                    </p>
                    {message.status && (
                      <div className="mt-2 flex items-center gap-2">
                        <span className={`badge ${
                          message.status === 'pending' ? 'badge-pending' :
                          message.status === 'approved' ? 'badge-approved' :
                          'badge-rejected'
                        }`}>
                          {message.status === 'pending' && '⏳ Awaiting approval'}
                          {message.status === 'approved' && '✓ Approved'}
                          {message.status === 'rejected' && '✗ Rejected'}
                        </span>
                        {message.status === 'pending' && (
                          <span className="text-xs text-[var(--text-muted)] pulse">
                            Checking...
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}

            {/* Loading indicator */}
            {isLoading && (
              <div className="flex justify-start message-enter">
                <div className="bg-[var(--bg-tertiary)] rounded-2xl px-4 py-3 flex items-center gap-1">
                  <div className="typing-dot w-2 h-2 bg-[var(--text-muted)] rounded-full" />
                  <div className="typing-dot w-2 h-2 bg-[var(--text-muted)] rounded-full" />
                  <div className="typing-dot w-2 h-2 bg-[var(--text-muted)] rounded-full" />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input area */}
          <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={pendingApproval ? "Waiting for approval..." : "Type your message..."}
              disabled={isLoading || pendingApproval}
              className="flex-1 input-field rounded-xl px-4 py-3 text-sm 
                         text-[var(--text-primary)] placeholder:text-[var(--text-muted)]
                         disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim() || pendingApproval}
              className="btn-primary px-6 py-3 rounded-xl text-white font-medium text-sm
                         disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none
                         disabled:shadow-none"
            >
              {isLoading ? (
                <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                'Send'
              )}
            </button>
          </form>
        </div>

        {/* Footer */}
        <footer className="mt-4 text-center text-xs text-[var(--text-muted)]">
          <p>
            Built for the <span className="text-[var(--accent-secondary)]">Plaude Engineering Challenge</span>
            {' '}&bull;{' '}
            <a 
              href="https://github.com" 
              target="_blank" 
              rel="noopener noreferrer"
              className="hover:text-[var(--accent-primary)] transition-colors"
            >
              View on GitHub
            </a>
          </p>
        </footer>
      </div>
    </main>
  );
}
