/** This year's eligible songs, imported by `npm run import-songs`. */
import data from '../data/songs.json';

export type Song = {
  id: number;
  title: string;
  artist: string;
  aus: boolean;
  spotify: string | null;
  apple: string | null;
};

export const songs: Song[] = data.songs as Song[];
export const songById = new Map(songs.map((s) => [s.id, s]));
export const votingCloses: Date | null = data.closes ? new Date(data.closes) : null;
export const VOTES = 10;

export const spotifyUrl = (s: Song) =>
  s.spotify
    ? `https://open.spotify.com/track/${s.spotify}`
    : `https://open.spotify.com/search/${encodeURIComponent(`${s.title} ${s.artist}`)}`;
export const appleUrl = (s: Song) => (s.apple ? `https://music.apple.com/au/song/${s.apple}` : null);
