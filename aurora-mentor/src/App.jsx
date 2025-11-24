import React, { useState, useEffect, useRef } from 'react';

// Available application modes.
const MODES = ['chat', 'study', 'learn', 'motivation', 'notes'];

/**
 * Main application component for Aurora. Handles navigation between modes,
 * sending and displaying chat messages, and storing notes in localStorage.
 */
const App = () => {
  const [mode, setMode] = useState('chat');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [notes, setNotes] = useState('');
  const notesRef = useRef(null);

  // Load saved notes on mount.
  useEffect(() => {
    const stored = localStorage.getItem('aurora-notes');
    if (stored) {
      setNotes(stored);
    }
  }, []);

  // Persist notes whenever they change.
  useEffect(() => {
    if (mode === 'notes') {
      localStorage.setItem('aurora-notes', notes);
      localStorage.setItem('aurora-notes-saved', new Date().toISOString());
    }
  }, [notes, mode]);

  /**
   * Send a message to the serverless chat endpoint. Handles local
   * message state, loading indicator and appends the assistant response.
   */
  const sendMessage = async () => {
    const trimmed = input.trim();
    if (!trimmed || loading || mode === 'notes') return;
    const newMessages = [...messages, { role: 'user', text: trimmed, mode }];
    setMessages(newMessages);
    setInput('');
    setLoading(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          messages: newMessages.map((m) => ({ role: m.role, content: m.text })),
        }),
      });
      const data = await res.json();
      setMessages((prev) => [...prev, { role: 'assistant', text: data.text, mode }]);
    } catch (err) {
      console.error(err);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'Oops! Something went wrong.', mode },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Submit on Enter, allow Shift+Enter for newline.
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const lastSaved = localStorage.getItem('aurora-notes-saved');

  return (
    <div className="app">
      {/* Navigation bar */}
      <nav className="navbar">
        {MODES.map((m) => (
          <button
            key={m}
            className={mode === m ? 'nav-button active' : 'nav-button'}
            onClick={() => setMode(m)}
          >
            {m.charAt(0).toUpperCase() + m.slice(1)}
          </button>
        ))}
      </nav>

      {/* Notes mode */}
      {mode === 'notes' ? (
        <div className="notes-container">
          <textarea
            ref={notesRef}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Write your notes here..."
          />
          <div className="notes-info">
            {lastSaved
              ? `Last saved: ${new Date(lastSaved).toLocaleString()}`
              : 'Not yet saved'}
          </div>
        </div>
      ) : (
        // Chat-like modes
        <div className="chat-container">
          <div className="messages">
            {messages.map((m, idx) => (
              <div key={idx} className={`message ${m.role}`}>
                <span className="mode-tag">{m.mode.toUpperCase()}</span>
                <span className="text">{m.text}</span>
              </div>
            ))}
            {loading && (
              <div className="message assistant">
                <span className="mode-tag">{mode.toUpperCase()}</span>
                <span className="text">Aurora is thinking...</span>
              </div>
            )}
          </div>
          <div className="input-area">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type your message..."
              rows={1}
            />
            <button onClick={sendMessage} disabled={loading || !input.trim()}>
              Send
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;