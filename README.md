# Seedreel (werknaam)

Platform voor AI-films: makers posten, kijkers ontdekken, beoordelen en steunen.

## Stap 1 (deze versie)
- Startpagina in Netflix-stijl met uitgelichte film en rijen per thema (Trending, Nieuw, Sci-fi, ...)
- Afspeelpagina per film met maker, weergaven, gebruikt AI-model en prompt
- Makerspagina met niveau (Rookie / Regisseur / Meester), volgers en films
- Video's in `public/demo/` zijn tijdelijke testbeelden; voorbeelddata staat in `src/lib/data.ts`

## Volgende stappen
1. Inloggen + bewerkbare profielen + echte weergavetelling (Supabase)
2. Online zetten (Vercel)
3. Video's genereren in de app (fal.ai, Veo 3.1 Lite)
4. Duim/cijfers, volgen, opslaan, ranglijsten
5. Seeding rounds (Stripe Connect)

## Lokaal draaien
```
npm install
npm run dev
```
Open daarna http://localhost:3000
