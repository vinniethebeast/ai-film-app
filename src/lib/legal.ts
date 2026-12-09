// Versie van de gebruiksvoorwaarden. Ophogen = iedereen moet opnieuw akkoord geven in de Studio.
export const TERMS_VERSION = "2026-12-09";
export const CONTACT_EMAIL = "seedreelstudio@gmail.com";

type Meta = { user_metadata?: Record<string, unknown> | null } | null | undefined;
export const acceptedTerms = (user: Meta) => user?.user_metadata?.terms_version === TERMS_VERSION;

// Redenen om iets te melden. "auto" = film gaat direct offline tot de beheerder heeft gekeken.
export const REPORT_REASONS: { id: string; label: string; auto?: boolean }[] = [
  { id: "likeness", label: "My face or voice is used without my permission" },
  { id: "intimate", label: "Sexual or intimate content of a real person", auto: true },
  { id: "child", label: "Involves a child or minor", auto: true },
  { id: "copyright", label: "Copyright or trademark (my work)" },
  { id: "violence", label: "Violence, hate or harassment" },
  { id: "illegal", label: "Other illegal content" },
  { id: "other", label: "Something else" },
];
