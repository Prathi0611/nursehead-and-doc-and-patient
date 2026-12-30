import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { askAssistant, fetchAssistantProviders } from '../../help/aiClient';

const WELCOME =
  'Hello, and welcome to BlueChip Healthcare. Ask me about registering, booking an appointment, our departments, or paying a bill.';

const DISCLAIMER =
  'General information only. For medical advice, speak to a doctor. In an emergency, call local emergency services now.';

const UNAVAILABLE =
  'The chat assistant is not available right now. You can register or sign in using the buttons at the top of this page, or contact the front desk.';

/**
 * Floating chat for visitors to the public website. Answers general questions with Groq
 * through the server. It never has access to patient records.
 */
function PublicChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([{ from: 'assistant', text: WELCOME }]);
  const [input, setInput] = useState('');
  const [status, setStatus] = useState('checking');
  const [provider, setProvider] = useState('');
  const [thinking, setThinking] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    fetchAssistantProviders().then((list) => {
      if (list === null) return setStatus('offline');
      if (!list.length) return setStatus('off');
      setProvider(list[0].label);
      setStatus('on');
    });
    inputRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, thinking]);

  const send = async (event) => {
    event.preventDefault();
    const question = input.trim();
    if (!question || thinking) return;
    setInput('');
    const history = [...messages, { from: 'user', text: question }]
      .filter((m) => m.from === 'user' || m.from === 'assistant')
      .slice(-8)
      .map((m) => ({ role: m.from, content: m.text }));

    setMessages((prev) => [...prev, { from: 'user', text: question }]);
    setThinking(true);
    try {
      const data = await askAssistant({ role: 'public', messages: history, provider: undefined });
      setMessages((prev) => [...prev, { from: 'assistant', text: data.answer }]);
    } catch (error) {
      const reason = error.detail ? `\n\nReason: ${error.detail}` : '';
      setMessages((prev) => [...prev, { from: 'assistant', text: `${UNAVAILABLE}${reason}` }]);
    } finally {
      setThinking(false);
    }
  };

  const panel = (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <section
          role="dialog"
          aria-label="Chat with BlueChip Healthcare"
          className="w-[calc(100vw-40px)] sm:w-[380px] h-[min(560px,75vh)] flex flex-col rounded-2xl bg-white dark:bg-[var(--hms-surface)] border border-slate-200 dark:border-[var(--hms-border)] shadow-xl overflow-hidden screen-enter"
        >
          <header className="px-5 py-4 border-b border-slate-200 dark:border-[var(--hms-border)] flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">BlueChip Healthcare assistant</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {status === 'checking' && 'Connecting…'}
                {status === 'on' && `Powered by ${provider}`}
                {status === 'off' && 'Chat is not set up yet'}
                {status === 'offline' && 'Chat is offline'}
              </p>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white cursor-pointer">
              Close
            </button>
          </header>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3" aria-live="polite">
            {messages.map((m, i) =>
              m.from === 'user' ? (
                <p key={i} className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-cyan-700 px-3.5 py-2 text-sm text-white">{m.text}</p>
              ) : (
                <p key={i} className="max-w-[90%] rounded-2xl rounded-bl-sm bg-slate-100 dark:bg-slate-800 px-3.5 py-2 text-sm whitespace-pre-line text-slate-800 dark:text-slate-100">{m.text}</p>
              )
            )}
            {thinking && <p className="text-xs text-slate-500 dark:text-slate-400">Typing…</p>}
            <div ref={endRef} />
          </div>

          <p className="px-5 pb-2 text-[11px] leading-snug text-slate-500 dark:text-slate-400">{DISCLAIMER}</p>

          <form onSubmit={send} className="border-t border-slate-200 dark:border-[var(--hms-border)] p-3 flex gap-2">
            <label className="flex-1">
              <span className="sr-only">Type your question</span>
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={1000}
                placeholder="Ask a question"
                disabled={status !== 'on'}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-[var(--hms-border)] bg-white dark:bg-[var(--hms-surface-alt)] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-600/40 disabled:opacity-60"
              />
            </label>
            <button type="submit" disabled={thinking || status !== 'on'} className="h-10 px-4 rounded-lg bg-cyan-700 text-white text-sm font-medium hover:bg-cyan-800 disabled:opacity-50 cursor-pointer">
              Send
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="h-12 px-5 rounded-full bg-cyan-700 text-white text-sm font-semibold shadow-lg hover:bg-cyan-800 cursor-pointer"
      >
        {open ? 'Hide chat' : 'Chat with us'}
      </button>
    </div>
  );

  return createPortal(panel, document.body);
}

export default PublicChatWidget;
