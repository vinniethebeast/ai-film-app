// Genres: menubalk, filters en de genrekeuze in de Studio. Volgorde = volgorde in het menu.
// Het menu toont alleen genres waar al iets in staat.
export const GENRES = [
  "Sci-fi",
  "Fantasy",
  "Horror",
  "Thriller",
  "Mystery",
  "Drama",
  "Comedy",
  "Action",
  "Romance",
  "Animation",
  "Nature",
  "Experimental",
] as const;

export const genreSlug = (g: string) => g.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
export const genreBySlug = (slug: string) => GENRES.find((g) => genreSlug(g) === slug);
