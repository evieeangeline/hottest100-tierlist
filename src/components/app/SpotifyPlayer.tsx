/**
 * Spotify's embedded player, driven through its iFrame API so the page can
 * change tracks, start playback and hear when a song ends. No login or API key:
 * people signed in to Spotify in their browser hear full songs, everyone else
 * gets 30-second previews.
 * https://developer.spotify.com/documentation/embeds/references/iframe-api
 */
import { useEffect, useRef } from 'react';

type PlaybackUpdate = {
  data: { isPaused: boolean; isBuffering: boolean; position: number; duration: number; playingURI?: string };
};
type Controller = {
  loadUri(uri: string): void;
  play(): void;
  destroy(): void;
  addListener(event: 'ready', cb: () => void): void;
  addListener(event: 'playback_update', cb: (e: PlaybackUpdate) => void): void;
};
type IFrameAPI = {
  createController(
    el: HTMLElement,
    opts: { uri: string; width?: string | number; height?: string | number },
    cb: (c: Controller) => void,
  ): void;
};

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: IFrameAPI) => void;
  }
}

let api: Promise<IFrameAPI> | null = null;
function loadApi(): Promise<IFrameAPI> {
  api ??= new Promise((resolve) => {
    window.onSpotifyIframeApiReady = resolve;
    const script = document.createElement('script');
    script.src = 'https://open.spotify.com/embed/iframe-api/v1';
    script.async = true;
    document.body.appendChild(script);
  });
  return api;
}

type Props = {
  trackId: string;
  /** Start playing when the track changes (only after the person has pressed something). */
  autoplay: boolean;
  height?: number;
  /** Called once per track, after LISTENED_MS of actual playing time (or when it ends). Gets the Spotify track id. */
  onListened?: (trackId: string) => void;
  onEnded?: () => void;
};

/** How much of a song counts as having heard it. */
export const LISTENED_MS = 15_000;

export default function SpotifyPlayer({ trackId, autoplay, height = 152, onListened, onEnded }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const controller = useRef<Controller | null>(null);
  const loaded = useRef<string | null>(null);
  // Latest props, read from inside the API's callbacks.
  const latest = useRef({ trackId, autoplay, onListened, onEnded });
  latest.current = { trackId, autoplay, onListened, onEnded };

  useEffect(() => {
    let cancelled = false;
    let last = { paused: true, position: 0, duration: 0 };
    // Listening time is counted here with the page's own clock while Spotify says it's playing,
    // since Spotify doesn't always send position updates while a full track plays.
    let playing: string | null = null; // track id while playing
    let since = 0; // when the current stretch of playing started
    let played = 0; // ms played of `counted`, before the current stretch
    let counted: string | null = null; // the track `played` belongs to
    const heard = new Set<string>();
    const listened = (id: string) => {
      if (heard.has(id)) return;
      heard.add(id);
      latest.current.onListened?.(id);
    };
    const total = () => played + (playing && playing === counted ? Date.now() - since : 0);
    const tick = window.setInterval(() => {
      if (playing && total() >= LISTENED_MS) listened(playing);
    }, 1000);

    loadApi().then((spotify) => {
      if (cancelled || !host.current) return;
      const el = document.createElement('div');
      host.current.appendChild(el);
      const uri = `spotify:track:${latest.current.trackId}`;
      spotify.createController(el, { uri, width: '100%', height }, (c) => {
        if (cancelled) return c.destroy();
        controller.current = c;
        loaded.current = uri;
        c.addListener('playback_update', ({ data }) => {
          const id = data.playingURI?.split(':').pop() ?? latest.current.trackId;
          if (id !== counted) {
            counted = id;
            played = 0;
            playing = null;
          }
          const nowPlaying = !data.isPaused && !data.isBuffering;
          if (nowPlaying && !playing) {
            playing = id;
            since = Date.now();
          } else if (!nowPlaying && playing) {
            played += Date.now() - since;
            playing = null;
          }
          if (data.position >= LISTENED_MS) listened(id);

          const ended = !last.paused && data.isPaused && last.duration > 0 && last.position >= last.duration - 1500;
          last = { paused: data.isPaused, position: data.position, duration: data.duration };
          if (ended) {
            listened(id);
            latest.current.onEnded?.();
          }
        });
        // The track may have changed while the player was loading.
        const want = `spotify:track:${latest.current.trackId}`;
        if (want !== uri) {
          c.loadUri(want);
          loaded.current = want;
        }
      });
    });
    return () => {
      cancelled = true;
      window.clearInterval(tick);
      controller.current?.destroy();
      controller.current = null;
      if (host.current) host.current.innerHTML = '';
    };
  }, [height]);

  useEffect(() => {
    const c = controller.current;
    const uri = `spotify:track:${trackId}`;
    if (!c || loaded.current === uri) return;
    c.loadUri(uri);
    loaded.current = uri;
    if (autoplay) c.play();
  }, [trackId, autoplay]);

  return <div className="spotify" ref={host} style={{ minHeight: height }} />;
}
