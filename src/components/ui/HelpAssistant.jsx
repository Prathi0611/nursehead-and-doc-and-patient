import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { askAssistant, fetchAssistantProviders } from '../../help/aiClient';
import { DISCLAIMER, GREETING, answerFor, topicsForRole } from '../../help/helpGuide';

/**
 * Portal help panel.
 * - Quick questions and the portal guide always work.
 * - When the server has an AI provider configured (Gemini or Grok), typed questions
 *   are answered by the AI. If the AI is unavailable, the panel falls back to the guide.
 */
function HelpAssistant({ open, onClose, role }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [providers, setProviders] = useState([]);
  const [serverState, setServerState] = useState('checking');
  const [provider, setProvider] = useState('');
  const [useAI, setUseAI] = useState(true);
  const [thinking, setThinking] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);
  const topics = topicsForRole(role);
  const aiOn = useAI && providers.length > 0;

  useEffect(() => {
    if (!open) return undefined;
    fetchAssistantProviders().then((list) => {
      if (list === null) {
        setServerState('offline');
        return;
      }
      setProviders(list);
      setServerState(list.length ? 'on' : 'off');
      if (list.length) setProvider((current) => current || list[0].id);
    });
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    inputRef.current?.focus({ preventScroll: true });
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, thinking]);

  if (!open) return null;

  const addTopic = (topic) => {
    setMessages((prev) => [
      ...prev,
      { from: 'user', text: topic.title },
      { from: 'assistant', title: topic.title, text: topic.answer },
    ]);
  };

  const guideAnswer = (question) => {
    const result = answerFor(question, role);
    return { title: result.title, text: result.answer };
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const question = input.trim();
    if (!question || thinking) return;
    setInput('');

    if (!aiOn) {
      const result = guideAnswer(question);
      setMessages((prev) => [...prev, { from: 'user', text: question }, { from: 'assistant', ...result }]);
      return;
    }

    const history = [...messages, { from: 'user', text: question }]
      .filter((m) => m.from === 'user' || m.from === 'assistant')
      .map((m) => ({ role: m.from, content: m.text }));

    setMessages((prev) => [...prev, { from: 'user', text: question }]);
    setThinking(true);
    try {
      const data = await askAssistant({ role, messages: history.slice(-8), provider });
      setMessages((prev) => [
        ...prev,
        { from: 'assistant', title: `${data.provider} assistant`, text: data.answer, ai: true },
      ]);
    } catch (error) {
      const result = guideAnswer(question);
      setMessages((prev) => [
        ...prev,
        {
          from: 'assistant',
          title: result.title || 'Portal guide',
          text: `The AI assistant is unavailable right now, so here is the portal guide.\n\n${result.text}`,
        },
      ]);
    } finally {
      setThinking(false);
    }
  };

  return createPortal(
    <aside
      role="complementary"
      aria-label="Portal help"
      className="fixed inset-y-0 right-0 z-50 flex w-full sm:w-[420px] flex-col bg-white dark:bg-[var(--hms-surface)] border-l border-slate-300 dark:border-[var(--hms-border)] screen-enter"
    >
      <header className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-[var(--hms-border)]">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Portal help</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{DISCLAIMER}</p>
          <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            {serverState === 'checking' && 'Checking the AI assistant…'}
            {serverState === 'on' && (aiOn ? `Answers by ${providers.find((p) => p.id === provider)?.label || 'AI'}` : 'Portal guide only (AI turned off)')}
            {serverState === 'off' && 'AI not set up yet. Add your key to the .env file and restart (see README).'}
            {serverState === 'offline' && 'AI needs the BlueChip Healthcare server. Run npm start, then reload.'}
          </p>
        </div>
        <button type="button" onClick={onClose} className="text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white cursor-pointer">
          Close
        </button>
      </header>

      {providers.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-5 py-2.5 border-b border-slate-200 dark:border-[var(--hms-border)] text-xs">
          <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-200">
            <input type="checkbox" checked={useAI} onChange={(e) => setUseAI(e.target.checked)} />
            Use AI for typed questions
          </label>
          {providers.length > 1 && (
            <select
              aria-label="AI provider"
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="ml-auto h-8 border border-slate-300 dark:border-[var(--hms-border)] bg-white dark:bg-[var(--hms-surface-alt)] px-2 text-xs"
            >
              {providers.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          )}
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
        <section>
          <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">{GREETING}</p>
        </section>

        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">Common questions</h3>
          <ul className="border-t border-slate-200 dark:border-[var(--hms-border)]">
            {topics.map((topic) => (
              <li key={topic.id} className="border-b border-slate-200 dark:border-[var(--hms-border)]">
                <button type="button" onClick={() => addTopic(topic)} className="w-full text-left py-2.5 text-sm text-cyan-700 dark:text-cyan-300 hover:underline cursor-pointer">
                  {topic.title}
                </button>
              </li>
            ))}
          </ul>
        </section>

        {messages.length > 0 && (
          <section className="space-y-4" aria-live="polite">
            {messages.map((message, index) =>
              message.from === 'user' ? (
                <p key={index} className="text-right text-sm font-medium text-slate-900 dark:text-white">{message.text}</p>
              ) : (
                <div key={index} className="border border-slate-200 dark:border-[var(--hms-border)] p-4">
                  {message.title && (
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{message.title}</p>
                  )}
                  <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-200">{message.text}</p>
                </div>
              )
            )}
            {thinking && <p className="text-sm text-slate-500 dark:text-slate-400">Thinking…</p>}
            <div ref={endRef} />
          </section>
        )}
      </div>

      <form onSubmit={handleSubmit} className="border-t border-slate-200 dark:border-[var(--hms-border)] p-4 flex gap-2">
        <label className="flex-1">
          <span className="sr-only">Type your question</span>
          <input
            ref={inputRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Type your question"
            className="w-full h-10 px-3 border border-slate-300 dark:border-[var(--hms-border)] bg-white dark:bg-[var(--hms-surface-alt)] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-600/40"
          />
        </label>
        <button type="submit" disabled={thinking} className="h-10 px-4 bg-cyan-700 text-white text-sm font-medium hover:bg-cyan-800 disabled:opacity-50 cursor-pointer">
          Ask
        </button>
      </form>
    </aside>,
    document.body
  );
}

export default HelpAssistant;
