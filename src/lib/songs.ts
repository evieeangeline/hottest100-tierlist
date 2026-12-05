/** This year's eligible songs, imported by `npm run import-songs`. */
import data from '../data/songs.json';
import youtube from '../data/youtube.json';

export type Song = {
  id: number;
  title: string;
  artist: string;
  /** The individual artists, e.g. both halves of a collab. */
  artists: string[];
  aus: boolean;
  spotify: string | null;
  apple: string | null;
  /** YouTube video id, for songs not on Spotify (triple j's Like A Versions). From src/data/youtube.json. */
  youtube: string | null;
};

const videos = new Map(youtube.map((v) => [v.id, v.youtube]));

export const songs: Song[] = data.songs.map((s) => ({ ...s, youtube: videos.get(s.id) ?? null })) as Song[];
export const songById = new Map(songs.map((s) => [s.id, s]));
export const votingCloses: Date | null = data.closes ? new Date(data.closes) : null;
export const VOTES = 10;

export const spotifyUrl = (s: Song) =>
  s.spotify
    ? `https://open.spotify.com/track/${s.spotify}`
    : `https://open.spotify.com/search/${encodeURIComponent(`${s.title} ${s.artist}`)}`;
export const youtubeUrl = (s: Song) => (s.youtube ? `https://www.youtube.com/watch?v=${s.youtube}` : null);

/** The best place to hear a song: Spotify, then YouTube, then a Spotify search. */
export const listenUrl = (s: Song) => (s.spotify ? spotifyUrl(s) : (youtubeUrl(s) ?? spotifyUrl(s)));

export const appleUrl = (s: Song) => (s.apple ? `https://music.apple.com/au/song/${s.apple}` : null);
