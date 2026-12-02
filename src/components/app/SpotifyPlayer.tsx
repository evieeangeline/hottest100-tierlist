/**
 * Spotify's embedded player, driven through its iFrame API so the page can
 * change tracks, start playback and hear when a song ends. No login or API key:
 * people signed in to Spotify in their browser hear full songs, everyone else
 * gets 30-second previews.
 * https://developer.spotify.com/documentation/embeds/references/iframe-api
 */
import { useEffect, useRef } from 'react';

type PlaybackUpdate = { data: { isPaused: boolean; isBuffering: boolean; position: number; duration: number } };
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
  onProgress?: (positionMs: number) => void;
  onEnded?: () => void;
};

export default function SpotifyPlayer({ trackId, autoplay, height = 152, onProgress, onEnded }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const controller = useRef<Controller | null>(null);
  const loaded = useRef<string | null>(null);
  // Latest props, read from inside the API's callbacks.
  const latest = useRef({ trackId, autoplay, onProgress, onEnded });
  latest.current = { trackId, autoplay, onProgress, onEnded };

  useEffect(() => {
    let cancelled = false;
    let last = { paused: true, position: 0, duration: 0 };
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
          latest.current.onProgress?.(data.position);
          const ended = !last.paused && data.isPaused && last.duration > 0 && last.position >= last.duration - 1500;
          last = { paused: data.isPaused, position: data.position, duration: data.duration };
          if (ended) latest.current.onEnded?.();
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
