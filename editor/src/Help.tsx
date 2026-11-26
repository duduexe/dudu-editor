import React, {useState} from 'react';
import {api, get, useStore} from './store';
import {DestPicker, getDest, reloadRequests, routeB, statusLabel, useRequests, WorkingBar} from './AskClaude';
import {Info} from './ui';

// Help tab: ask Claude a question about the editor or the video. The answer shows here.
// With Claude Code on the computer it comes by itself; with a Project chat it comes after "do my requests" there.
export const HelpPage: React.FC = () => {
  const name = useStore((s) => s.name);
  const requests = useRequests();
  const [q, setQ] = useState('');
  const asked = requests.filter((r) => r.kind === 'question').reverse();
  const ask = async () => {
    await api('/api/requests', {method: 'POST', body: JSON.stringify({name: get().name, kind: 'question', description: q.trim(), mode: getDest() === 'project' ? 'manual' : 'auto', start: 0, end: 0})});
    setQ('');
    await reloadRequests();
  };
  return (
    <div className="wf-page">
      <h2>
        Help <Info>Ask anything about the editor or your video. Claude answers in plain words and changes nothing.</Info>
      </h2>
      <section className="wf-card">
        <h3>Ask Claude</h3>
        {name ? (
          <>
            <textarea className="wf-text" rows={3} placeholder="For example: how do I make the captions bigger? Why is my export slow?" value={q} onChange={(e) => setQ(e.target.value)} />
            <DestPicker />
            <div className="wf-actions">
              <button className="big-btn" disabled={!q.trim()} onClick={() => void ask()}>
                Ask
              </button>
              <span className="setup-sub">{getDest() === 'project' ? `Your answer comes after you paste “do my requests” in ${routeB().where}.` : 'Claude answers on your computer; it can take a minute.'}</span>
            </div>
          </>
        ) : (
          <p className="setup-sub">Open or make a project first (the menu at the top left).</p>
        )}
      </section>
      {asked.map((r) => (
        <section key={r.id} className="wf-card help-qa">
          <p className="help-q">{r.description}</p>
          {r.status === 'done' && r.result ? (
            <p className="help-a">{r.result}</p>
          ) : r.status === 'working' || r.status === 'queued' ? (
            <WorkingBar since={r.created} label="Claude is answering…" />
          ) : (
            <p className="setup-sub">{statusLabel[r.status]}</p>
          )}
        </section>
      ))}
    </div>
  );
};
