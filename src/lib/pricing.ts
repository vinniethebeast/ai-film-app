import { ADMIN_ID } from "./creators";

// Studio-prijzen: makers betalen de AI-kosten plus een kleine marge (businessplan: 15-20%).
// De eigenaar (beheerder) betaalt kostprijs. Aanpassen: NEXT_PUBLIC_STUDIO_MARGIN in Vercel (0.2 = 20%).
const env = Number(process.env.NEXT_PUBLIC_STUDIO_MARGIN);
export const MARGIN = Number.isFinite(env) && env >= 0 && process.env.NEXT_PUBLIC_STUDIO_MARGIN ? env : 0.2;
export const priceMult = (userId?: string | null) => (userId === ADMIN_ID ? 1 : 1 + MARGIN);
export const charge = (userId: string | null | undefined, costUsd: number) => Number((costUsd * priceMult(userId)).toFixed(3));
