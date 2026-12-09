import { NextResponse, connection, type NextRequest } from "next/server";
import { admin, userFromRequest } from "@/lib/server/admin";
import { ADMIN_ID } from "@/lib/creators";
import { issueStrike, strikesOf } from "@/lib/server/moderate";
import { logEvent } from "@/lib/server/legal";

// Moderatie (alleen de beheerder). Alles is "zacht": verbergen en blokkeren kun je terugdraaien.

async function isAdmin(req: Request) {
  const user = await userFromRequest(req);
  return user?.id === ADMIN_ID;
}

type Prof = { id: string; handle: string | null; name: string | null };
const who = (p: Prof | null | undefined) => (p ? p.name || (p.handle ? `@${p.handle}` : "user") : "user");

// Overzicht: geblokkeerde gebruikers, verborgen films/reviews, recente reviews en (optioneel) zoeken op gebruikersnaam.
export async function GET(req: NextRequest) {
  await connection();
  if (!(await isAdmin(req))) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  const db = admin();
  const q = (req.nextUrl.searchParams.get("q") ?? "").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20);

  const [banned, hiddenVideos, hiddenReviews, recent, found] = await Promise.all([
    db.from("profiles").select("id,handle,name,banned_at").not("banned_at", "is", null).order("banned_at", { ascending: false }).limit(100),
    db.from("videos").select("id,title,user_id,hidden_at,profiles(id,handle,name)").not("hidden_at", "is", null).order("hidden_at", { ascending: false }).limit(100),
    db.from("ratings").select("user_id,video_id,cijfer,comment,hidden_at,profiles(id,handle,name)").not("hidden_at", "is", null).order("hidden_at", { ascending: false }).limit(100),
    db.from("ratings").select("*,profiles(id,handle,name)").order("created_at", { ascending: false }).limit(40),
    q ? db.from("profiles").select("*").ilike("handle", `%${q}%`).limit(10) : Promise.resolve({ data: [], error: null }),
  ]);
  // Meldingen (open = nog niet afgehandeld) en strikes.
  const since = new Date(Date.now() - 90 * 864e5).toISOString();
  const [{ data: reps }, { data: dones }, strikes] = await Promise.all([
    db.from("events").select("id,created_at,target,ref,path").eq("type", "report").gte("created_at", since).order("created_at", { ascending: false }).limit(300),
    db.from("events").select("created_at,target").eq("type", "report_done").gte("created_at", since).limit(1000),
    strikesOf(),
  ]);
  const doneAt = new Map<string, string>();
  (dones ?? []).forEach((x) => { if (!doneAt.has(x.target) || doneAt.get(x.target)! < x.created_at) doneAt.set(x.target, x.created_at); });
  const openReps = (reps ?? []).filter((x) => !doneAt.has(x.target) || doneAt.get(x.target)! < x.created_at);
  const repVids = [...new Set(openReps.map((x) => String(x.target).replace("vid:", "")))];
  const strikeUsers = [...new Set(strikes.map((s) => s.user_id))];
  const [{ data: repVideos }, { data: strikeProfs }] = await Promise.all([
    repVids.length ? db.from("videos").select("id,title,user_id,hidden_at,profiles(id,handle,name)").in("id", repVids) : Promise.resolve({ data: [] as never[] }),
    strikeUsers.length ? db.from("profiles").select("id,handle,name,banned_at").in("id", strikeUsers) : Promise.resolve({ data: [] as never[] }),
  ]);
  const reports = repVids.map((vid) => {
    const v = (repVideos ?? []).find((x: { id: string }) => x.id === vid) as { id: string; title: string; user_id: string; hidden_at: string | null; profiles: unknown } | undefined;
    const list = openReps.filter((x) => x.target === `vid:${vid}`);
    return { video_id: vid, title: v?.title ?? "film", maker_id: v?.user_id ?? null, maker: who(v?.profiles as Prof), hidden: Boolean(v?.hidden_at),
      items: list.map((x) => ({ at: x.created_at, reason: x.ref, details: x.path })) };
  });
  const strikeList = strikes.map((s) => {
    const p = (strikeProfs ?? []).find((x: { id: string }) => x.id === s.user_id) as (Prof & { banned_at: string | null }) | undefined;
    return { ...s, user: who(p), banned: Boolean(p?.banned_at) };
  });

  const needsSql = Boolean(banned.error || hiddenVideos.error || hiddenReviews.error);

  // Titels van de films bij reviews
  const vidIds = [...new Set([...(hiddenReviews.data ?? []), ...(recent.data ?? [])].map((r) => r.video_id as string))];
  const { data: titles } = vidIds.length ? await db.from("videos").select("id,title").in("id", vidIds) : { data: [] };
  const titleOf = (id: string) => titles?.find((t) => t.id === id)?.title ?? "film";

  return NextResponse.json({
    needsSql,
    banned: banned.data ?? [],
    hiddenVideos: (hiddenVideos.data ?? []).map((v) => ({ id: v.id, title: v.title, hidden_at: v.hidden_at, maker: who(v.profiles as unknown as Prof) })),
    hiddenReviews: (hiddenReviews.data ?? []).map((r) => ({
      user_id: r.user_id, video_id: r.video_id, cijfer: r.cijfer, comment: r.comment, hidden_at: r.hidden_at,
      user: who(r.profiles as unknown as Prof), title: titleOf(r.video_id),
    })),
    recentReviews: (recent.data ?? []).filter((r) => !r.hidden_at).map((r) => ({
      user_id: r.user_id, video_id: r.video_id, cijfer: r.cijfer, comment: r.comment, created_at: r.created_at,
      user: who(r.profiles as unknown as Prof), title: titleOf(r.video_id),
    })),
    reports, strikes: strikeList,
    found: (found.data ?? []).map((p) => ({ id: p.id, handle: p.handle, name: p.name, banned_at: p.banned_at ?? null })),
  });
}

export async function POST(req: Request) {
  if (!(await isAdmin(req))) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const db = admin();
  const userId = String(b.user_id ?? "");
  const videoId = String(b.video_id ?? "");
  const now = new Date().toISOString();
  const fail = (e: { message: string } | null) =>
    e ? NextResponse.json({ error: `Failed (${e.message}). Did you run 15_moderation.sql?` }, { status: 500 }) : NextResponse.json({ ok: true });

  switch (b.action) {
    case "strike": {
      if (!userId || userId === ADMIN_ID) return NextResponse.json({ error: "Can't give this account a strike." }, { status: 400 });
      const level = await issueStrike(userId, String(b.reason ?? "Breaking the terms").slice(0, 200), "admin", Boolean(b.hard));
      return NextResponse.json({ ok: true, level });
    }
    case "undo_strike": {
      await logEvent({ type: "strike_undo", target: `strike:${String(b.id ?? "")}`.slice(0, 80) });
      // Was dit de strike die blokkeerde? Dan deblokkeren als er nog maar <3 actieve over zijn.
      const left = (await strikesOf(userId)).filter((s) => !s.undone);
      if (userId && left.length < 3 && !left.some((s) => s.level === "hard")) await db.from("profiles").update({ banned_at: null }).eq("id", userId);
      return NextResponse.json({ ok: true });
    }
    case "resolve_report": {
      if (b.hide) await db.from("videos").update({ hidden_at: now }).eq("id", videoId);
      else if (b.restore) await db.from("videos").update({ hidden_at: null }).eq("id", videoId);
      if (b.strike && userId && userId !== ADMIN_ID) await issueStrike(userId, `Reported film ${videoId}: ${String(b.reason ?? "").slice(0, 120)}`, "report");
      await logEvent({ type: "report_done", target: `vid:${videoId}`, ref: b.hide ? "hidden" : b.restore ? "restored" : "dismissed" });
      return NextResponse.json({ ok: true });
    }
    case "hide_video":
      return fail((await db.from("videos").update({ hidden_at: now }).eq("id", videoId)).error);
    case "restore_video":
      return fail((await db.from("videos").update({ hidden_at: null }).eq("id", videoId)).error);
    case "hide_review":
      return fail((await db.from("ratings").update({ hidden_at: now }).eq("user_id", userId).eq("video_id", videoId)).error);
    case "restore_review":
      return fail((await db.from("ratings").update({ hidden_at: null }).eq("user_id", userId).eq("video_id", videoId)).error);
    case "ban": {
      if (!userId || userId === ADMIN_ID) return NextResponse.json({ error: "You can't block this account." }, { status: 400 });
      const r = await db.from("profiles").update({ banned_at: now }).eq("id", userId);
      if (r.error) return fail(r.error);
      if (b.purge) {
        // Alles van deze gebruiker verbergen met dezelfde tijd, zodat "deblokkeren + herstellen" precies dit terugzet.
        await db.from("videos").update({ hidden_at: now }).eq("user_id", userId).is("hidden_at", null);
        await db.from("ratings").update({ hidden_at: now }).eq("user_id", userId).is("hidden_at", null);
      }
      return NextResponse.json({ ok: true });
    }
    case "unban": {
      const { data: p } = await db.from("profiles").select("*").eq("id", userId).maybeSingle();
      if (!p?.banned_at) return NextResponse.json({ ok: true });
      if (b.restore) {
        await db.from("videos").update({ hidden_at: null }).eq("user_id", userId).eq("hidden_at", p.banned_at);
        await db.from("ratings").update({ hidden_at: null }).eq("user_id", userId).eq("hidden_at", p.banned_at);
      }
      return fail((await db.from("profiles").update({ banned_at: null }).eq("id", userId)).error);
    }
  }
  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
