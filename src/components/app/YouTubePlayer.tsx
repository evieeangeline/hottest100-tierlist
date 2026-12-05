/**
 * YouTube's embedded player, for songs that aren't on Spotify (triple j's Like A Versions
 * live on YouTube). Driven through the IFrame Player API so the page can hear when a
 * video ends. Uses youtube-nocookie.com, which doesn't set cookies until someone plays.
 * https://developers.google.com/youtube/iframe_api_reference
 */
import { useEffect, useRef } from 'react';

type YTPlayer = { loadVideoById(id: string): void; cueVideoById(id: string): void; destroy(): void };
type YTNamespace = {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string;
      host?: string;
      width?: string;
      height?: string;
      playerVars?: Record<string, number | string>;
      events?: { onStateChange?: (e: { data: number }) => void };
    },
  ) => YTPlayer;
};

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const ENDED = 0;

let api: Promise<YTNamespace> | null = null;
function loadApi(): Promise<YTNamespace> {
  api ??= new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    document.body.appendChild(script);
  });
  return api;
}

type Props = {
  videoId: string;
  /** Start playing when the video changes (only after the person has pressed something). */
  autoplay: boolean;
  onEnded?: () => void;
};

export default function YouTubePlayer({ videoId, autoplay, onEnded }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const loaded = useRef<string | null>(null);
  const latest = useRef({ videoId, autoplay, onEnded });
  latest.current = { videoId, autoplay, onEnded };

  useEffect(() => {
    let cancelled = false;
    loadApi().then((YT) => {
      if (cancelled || !host.current) return;
      const el = document.createElement('div');
      host.current.appendChild(el);
      const first = latest.current.videoId;
      loaded.current = first;
      player.current = new YT.Player(el, {
        videoId: first,
        host: 'https://www.youtube-nocookie.com',
        width: '100%',
        height: '100%',
        playerVars: { autoplay: latest.current.autoplay ? 1 : 0, rel: 0, modestbranding: 1, playsinline: 1 },
        events: {
          onStateChange: (e) => {
            if (e.data === ENDED) latest.current.onEnded?.();
          },
        },
      });
    });
    return () => {
      cancelled = true;
      player.current?.destroy();
      player.current = null;
      if (host.current) host.current.innerHTML = '';
    };
  }, []);

  useEffect(() => {
    const p = player.current;
    if (!p || loaded.current === videoId) return;
    loaded.current = videoId;
    if (autoplay) p.loadVideoById(videoId);
    else p.cueVideoById(videoId);
  }, [videoId, autoplay]);

  return <div className="youtube" ref={host} />;
}
