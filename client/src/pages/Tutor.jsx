import { useEffect, useRef, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AppShell, EmptyPaths } from '../components/Shell.jsx';
import Icon from '../components/Icon.jsx';
import { api } from '../lib/api.js';
import { usePaths } from '../lib/paths.jsx';
import { useToast } from '../lib/toast.jsx';
import { RichText } from '../lib/format.jsx';

const QUICK = [
  ['Explain this simply', 'Explain this simply'],
  ['Show an example', 'Show me an example'],
  ['Quiz me', 'Quiz me with a practice question'],
  ['I need a hint', 'I am stuck, can I have a hint?'],
];

export default function Tutor() {
  const { active, booted } = usePaths();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingChat, setLoadingChat] = useState(false);
  const endRef = useRef(null);
  const path = active?.path;
  const topics = path?.stages.flatMap((s) => s.topics) || [];
  const wanted = Number(params.get('topic')) || null;
  const topicId = topics.some((t) => t.id === wanted) ? wanted : (active?.progress.nextTopic?.id ?? topics[0]?.id ?? null);
  const topic = topics.find((t) => t.id === topicId);

  const loadChat = useCallback(async () => {
    if (!path || !topicId) return;
    setLoadingChat(true);
    try { setMessages((await api.get(`/paths/${path.id}/tutor?topicId=${topicId}`)).messages); } catch (e) { toast(e.message, 'error'); }
    setLoadingChat(false);
  }, [path?.id, topicId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { loadChat(); }, [loadChat]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }, [messages, sending]);

  if (!booted && !active) return <AppShell><div className="skeleton-page" aria-busy="true" /></AppShell>;
  if (!path) return <AppShell><EmptyPaths /></AppShell>;

  const send = async (msg) => {
    const content = (msg ?? text).trim();
    if (!content || sending) return;
    setText('');
    setSending(true);
    setMessages((m) => [...m, { id: `tmp-${Date.now()}`, role: 'user', content }]);
    try {
      const { reply } = await api.post(`/paths/${path.id}/tutor`, { topicId, message: content });
      setMessages((m) => [...m, { id: `r-${Date.now()}`, role: 'assistant', content: reply }]);
    } catch (e) {
      toast(e.message, 'error');
      setMessages((m) => m.slice(0, -1));
      setText(content);
    } finally { setSending(false); }
  };
  const clear = async () => {
    try { await api.del(`/paths/${path.id}/tutor?topicId=${topicId}`); setMessages([]); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <AppShell>
      <div className="page-head"><h1>AI Tutor</h1><p className="muted">Ask about any topic in {path.title}. The tutor explains simply, gives examples, and offers hints before answers.</p></div>
      <div className="tutor">
        <aside className="tutor-topics card" aria-label="Choose a topic">
          <h3>Topic</h3>
          <ul>
            {path.stages.map((s) => (
              <li key={s.id}>
                <span className="tt-stage">{s.name.replace(/^(Beginner|Intermediate|Advanced) · /, '')}</span>
                <ul>
                  {s.topics.map((t) => (
                    <li key={t.id}>
                      <button className={`tt-btn ${t.id === topicId ? 'on' : ''}`} aria-current={t.id === topicId ? 'true' : undefined} onClick={() => setParams({ topic: String(t.id) })}>
                        {t.completed ? <Icon name="check" size={14} strokeWidth={3} /> : <span className="tt-dot" />}
                        <span>{t.title}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </aside>
        <section className="chat card" aria-label={`Tutor chat about ${topic?.title}`}>
          <div className="chat-head">
            <div><strong>{topic?.title}</strong><span className="muted small"> · {path.skillLevel} level explanations</span></div>
            {messages.length > 0 && <button className="link-btn" onClick={clear}>Clear chat</button>}
          </div>
          <div className="chat-log" role="log" aria-live="polite" aria-busy={sending}>
            {messages.length === 0 && !loadingChat && (
              <div className="chat-empty">
                <Icon name="chat" size={30} />
                <h3>What would you like to understand?</h3>
                <p className="muted">I will keep it simple. Try one of these, or type your own question.</p>
              </div>
            )}
            {messages.map((m) => (
              <div key={m.id} className={`msg msg-${m.role}`}>
                <span className="msg-who">{m.role === 'user' ? 'You' : 'Tutor'}</span>
                <div className="msg-body"><RichText text={m.content} /></div>
              </div>
            ))}
            {sending && <div className="msg msg-assistant"><span className="msg-who">Tutor</span><div className="msg-body typing" aria-label="Tutor is typing"><i /><i /><i /></div></div>}
            <div ref={endRef} />
          </div>
          <div className="quick">
            {QUICK.map(([label, msg]) => <button key={label} className="chip" disabled={sending} onClick={() => send(msg)}>{label}</button>)}
          </div>
          <form className="chat-form" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <label className="sr-only" htmlFor="ask">Ask the tutor</label>
            <textarea id="ask" className="chat-input" rows={2} maxLength={1200} value={text} placeholder={`Ask about ${topic?.title}…`} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
            <button className="btn btn-primary" disabled={sending || !text.trim()}>Send</button>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
