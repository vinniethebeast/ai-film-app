import { NextResponse } from "next/server";

// Valt alleen in als de service worker (nog) niet actief is: dan gewoon naar de uploadpagina.
export function POST(req: Request) {
  return NextResponse.redirect(new URL("/upload", req.url), 303);
}
export function GET(req: Request) {
  return NextResponse.redirect(new URL("/upload", req.url), 307);
}
