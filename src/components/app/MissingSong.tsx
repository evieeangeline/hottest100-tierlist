/**
 * "Song missing? Let us know": a short form that emails the site's owner through
 * Web3Forms (https://web3forms.com). The access key only sends to the owner's inbox,
 * so it's safe in the page; it's set as PUBLIC_WEB3FORMS_KEY (see .env.example).
 */
import { useState } from 'react';

import { PUBLIC_WEB3FORMS_KEY as KEY } from 'astro:env/client';

type Status = 'idle' | 'sending' | 'sent' | 'error';

export default function MissingSong({ initial = '', onClose }: { initial?: string; onClose: () => void }) {
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');

  const submit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (form.get('botcheck')) return; // filled in by a bot
    const field = (k: string) => String(form.get(k) ?? '').trim();
    if (!KEY) {
      setStatus('error');
      setError("This form isn't set up yet.");
      return;
    }
    setStatus('sending');
    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: KEY,
          subject: `Missing song: ${field('song')} – ${field('artist')}`,
          from_name: 'hottest 100 tierlist',
          song: field('song'),
          artist: field('artist'),
          link: field('link'),
          note: field('note'),
          // Web3Forms uses `email` as the reply-to address.
          email: field('email') || undefined,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { success?: boolean; message?: string };
      if (!res.ok || !body.success) throw new Error(body.message || `Something went wrong (${res.status}).`);
      setStatus('sent');
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    }
  };

  if (status === 'sent') {
    return (
      <div className="missing card">
        <p className="label">thanks!</p>
        <p>Got it, thanks for letting us know. In the meantime you can add it yourself if it's on Spotify.</p>
        <button type="button" className="btn ghost" onClick={onClose}>
          close
        </button>
      </div>
    );
  }

  return (
    <form className="missing card" onSubmit={submit}>
      <p className="label">song missing? let us know</p>
      <p className="hint">
        Songs need their first release between 1 December 2025 and 30 November 2026. Covers, remixes and reworked tracks
        count.
      </p>
      <label>
        song
        <input name="song" required defaultValue={initial} autoComplete="off" />
      </label>
      <label>
        artist
        <input name="artist" required autoComplete="off" />
      </label>
      <label>
        link <span className="optional">(Spotify, YouTube, Bandcamp… optional)</span>
        <input name="link" type="url" placeholder="https://" autoComplete="off" />
      </label>
      <label>
        anything else? <span className="optional">(optional)</span>
        <textarea name="note" rows={2} />
      </label>
      <label>
        your email <span className="optional">(optional, if you'd like a reply)</span>
        <input name="email" type="email" autoComplete="email" />
      </label>
      {/* Hidden from people; bots fill it in. */}
      <input type="checkbox" name="botcheck" className="botcheck" tabIndex={-1} aria-hidden="true" />
      {status === 'error' && <p className="form-error">{error}</p>}
      <div className="missing-actions">
        <button type="submit" className="btn" disabled={status === 'sending'}>
          {status === 'sending' ? 'sending…' : 'send'}
        </button>
        <button type="button" className="btn ghost" onClick={onClose}>
          cancel
        </button>
      </div>
    </form>
  );
}
