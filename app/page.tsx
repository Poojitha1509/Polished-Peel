"use client";

import { useRealtime } from "inngest/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { shopChannel, type ShopNews, type Stage } from "@/inngest/channel";
import type { Customer, Item, Polisher, Shoe } from "@/inngest/events";
import { ShoeArt } from "@/components/ShoeArt";
import { ShopScene } from "@/components/ShopScene";
import {
  BENCH, H, isInLine, lineFor, placeEveryone, SHELF_MAX, W,
  type Flight, type Person, type Shelf,
} from "@/components/shop";
import { PRIMITIVES } from "@/components/primitives";

const SHOES: { id: Shoe; name: string }[] = [
  { id: "oxford", name: "Oxford" },
  { id: "boot", name: "Boot" },
  { id: "sneaker", name: "Sneaker" },
  { id: "croc", name: "Croc" },
];
const POLISHER = { sipi: "Sipi", missi: "Missi" };
const OVER: Stage[] = ["done", "rejected", "cancelled", "unclaimed"];
const MAX_TICKETS = 4;
const LOG_PACE_MS = 2200;

type Guest = Person & { walkIn: boolean; stage: Stage; clicks: number; pending: string };
type LogLine = { id: number; lamp?: number; text: string; why?: string };
type Line = { id: number; who: string; text: string };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function ShoeIcon({ shoe }: { shoe: Shoe }) {
  return <svg viewBox="-2 -20 76 62" className="shoeicon" aria-hidden><ShoeArt shoe={shoe} /></svg>;
}

function status(g: Guest, all: Guest[]) {
  const who = POLISHER[g.polisher];
  switch (g.stage) {
    case "queued": return `Supplies are on the way`;
    case "ready": return `Number ${lineFor(all, g.polisher).findIndex((p) => p.jobId === g.jobId) + 1} in ${who}'s line`;
    case "working": return `${who} is polishing`;
    case "drying": return "Shoes are drying";
    case "review": return "Approve the shine?";
    case "lacing": return "Laces are being tied";
    case "payment": return "Ready to pay";
    case "boxed": return "Boxed and shelved";
    case "laces": return "Did the laces hold?";
    case "done": return "All done";
    case "rejected": return "Turned away: no Crocs";
    case "cancelled": return "Left barefoot";
    case "unclaimed": return "Never came back";
  }
}

export default function Page() {
  const [sid, setSid] = useState("");
  const [name, setName] = useState("");
  const [shoe, setShoe] = useState<Shoe>("oxford");
  const [code, setCode] = useState("");
  const [guests, setGuests] = useState<Guest[]>([]);
  const [lamps, setLamps] = useState<boolean[]>(() => Array(12).fill(false));
  const [shelf, setShelf] = useState<Shelf>({ polish: 0, cloth: SHELF_MAX, brush: SHELF_MAX, laces: SHELF_MAX });
  const [door, setDoor] = useState("closed");
  const [boxes, setBoxes] = useState(3);
  const [log, setLog] = useState<LogLine[]>([]);
  const [backlog, setBacklog] = useState(0);
  const [paused, setPaused] = useState(false);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [crate, setCrate] = useState(0);
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const guestsRef = useRef<Guest[]>([]);
  guestsRef.current = guests;
  const names = useRef(new Map<string, { name: string; polisher: Polisher }>());
  const early = useRef<ShopNews[]>([]);
  const spare = useRef(0);
  const seen = useRef(0);
  const ids = useRef(0);
  const looks = useRef(0);
  const logQueue = useRef<LogLine[]>([]);
  const taught = useRef(new Set<string>());
  const speech = useRef(new Map<string, Line[]>());

  useEffect(() => setSid(crypto.randomUUID()), []);

  const { messages, connectionStatus } = useRealtime({
    channel: sid ? shopChannel({ sid }) : undefined,
    topics: ["news"] as const,
    enabled: !!sid,
    historyLimit: null,
    pauseOnHidden: false,
    token: useCallback(async () => {
      const res = await fetch("/api/token", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sid }),
      });
      if (!res.ok) throw new Error("Could not open the shop");
      return res.json();
    }, [sid]),
  });
  const ready = connectionStatus === "open";

  const patch = useCallback((jobId: string, fn: (g: Guest) => Partial<Guest>) => {
    setGuests((gs) => gs.map((g) => (g.jobId === jobId ? { ...g, ...fn(g) } : g)));
  }, []);

  /** One speaker says one line at a time, and each line stays up long enough to read. */
  const speak = useCallback(async (who: string, text: string) => {
    const queue = speech.current.get(who);
    const line = { id: ids.current++, who, text };
    if (queue) { queue.push(line); if (queue.length > 2) queue.shift(); return; }
    const mine: Line[] = [line];
    speech.current.set(who, mine);
    while (mine.length) {
      const next = mine.shift()!;
      setLines((l) => [...l.filter((x) => x.who !== who), next]);
      await wait(2600);
    }
    speech.current.delete(who);
    setLines((l) => l.filter((x) => x.who !== who));
  }, []);

  const hear = useCallback((n: ShopNews) => {
    const guest = names.current.get(n.jobId);
    // A run can outpace the reply that tells us who it is for.
    if (!guest) { early.current.push(n); return; }
    if (n.lamp) setLamps((l) => l.map((on, i) => on || i === n.lamp! - 1));
    if (n.door) setDoor(n.door);
    if (n.took) {
      const item = n.took;
      const flight = { id: ids.current++, item, polisher: guest.polisher };
      setFlights((f) => [...f, flight]);
      setTimeout(() => setFlights((f) => f.filter((x) => x.id !== flight.id)), 1600);
      setShelf((s) => ({ ...s, [item]: Math.max(0, s[item] - 1) }));
    }
    if (n.delivered) {
      const items = n.delivered;
      const refill = !!n.door;
      if (!refill) {
        setCrate((c) => c + 1);
        spare.current = Math.min(SHELF_MAX, spare.current + items.filter((i) => i === "polish").length);
      }
      setShelf((s) => {
        const next = { ...s };
        for (const i of items as Item[]) next[i] = Math.min(SHELF_MAX, next[i] + 1);
        return next;
      });
    }
    if (n.say && n.who) {
      speak(n.who === "polisher" ? guest.polisher : n.who === "stock" ? "stock" : n.jobId, n.say);
    }
    if (n.stage === "drying" && guest.polisher === "sipi") speak("missi", "Whoa! Too windy!");
    if (n.log) {
      // When the shop is busy, skip lessons the log has already taught, so it stays current.
      const lesson = String(n.lamp ?? n.why);
      if (logQueue.current.length < 4 || !taught.current.has(lesson)) {
        logQueue.current.push({
          id: ids.current++, lamp: n.lamp, why: n.why, text: n.log.replaceAll("{name}", guest.name),
        });
      }
      taught.current.add(lesson);
      setBacklog(logQueue.current.length);
    }
    patch(n.jobId, (g) => ({
      ...(n.stage ? { stage: n.stage, pending: "" } : {}),
      ...(n.task ? { task: n.task } : {}),
      ...(n.shine !== undefined ? { shine: n.shine } : {}),
      ...(n.extraShine ? { extra: true, clicks: 0 } : {}),
    }));
    if (n.stage === "drying") patch(n.jobId, () => ({ shine: 2 }));
    const walkIn = guestsRef.current.find((g) => g.jobId === n.jobId)?.walkIn;
    if (n.stage === "boxed" || (n.stage === "done" && walkIn)) setBoxes((b) => Math.min(12, b + 1));
    if (n.stage && OVER.includes(n.stage)) {
      setTimeout(() => setGuests((gs) => gs.filter((g) => g.jobId !== n.jobId)), 7000);
    }
  }, [patch, speak]);

  useEffect(() => {
    const all = messages.all;
    if (all.length < seen.current) seen.current = 0;
    for (const m of all.slice(seen.current)) if (m.kind === "data") hear(m.data as ShopNews);
    seen.current = all.length;
  }, [messages.all, hear]);

  // The shop moves fast. The log lets one line through at a time so it can be read.
  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      const next = logQueue.current.shift();
      setBacklog(logQueue.current.length);
      if (next) setLog((l) => [next, ...l].slice(0, 80));
    }, LOG_PACE_MS);
    return () => clearInterval(timer);
  }, [paused]);

  // If an answer goes missing, give the customer their buttons back.
  const waiting = guests.map((g) => g.pending).join();
  useEffect(() => {
    if (!waiting.replaceAll(",", "")) return;
    const timer = setTimeout(() => setGuests((gs) => gs.map((g) => ({ ...g, pending: "" }))), 6000);
    return () => clearTimeout(timer);
  }, [waiting]);

  async function post(body: Record<string, unknown>) {
    setError("");
    try {
      const res = await fetch("/api/shop", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sid, ...body }),
      });
      if (!res.ok) throw new Error();
      return await res.json();
    } catch {
      setError("The shop bell did not ring. Check your connection and try again.");
      return null;
    }
  }

  const load = (id: Polisher) =>
    guests.filter((g) => g.polisher === id && (isInLine(g) || g.stage === "working")).length;
  const shortest = (): Polisher => (load("missi") < load("sipi") ? "missi" : "sipi");

  async function welcome(body: Record<string, unknown>, label: string) {
    setBusy(label);
    const res: { customers: Customer[]; spare: number } | null = await post({ ...body, polisher: shortest(), spare: spare.current });
    setBusy("");
    if (!res) return false;
    spare.current = res.spare;
    for (const c of res.customers) names.current.set(c.jobId, { name: c.name, polisher: c.polisher });
    setGuests((gs) => [
      ...gs,
      ...res.customers.map((c): Guest => ({
        jobId: c.jobId, name: c.name, shoe: c.shoe, polisher: c.polisher, vip: c.vip, walkIn: c.walkIn,
        look: looks.current++, stage: "queued", shine: 0, extra: false, clicks: 0, pending: "",
      })),
    ]);
    const missed = early.current;
    early.current = [];
    missed.forEach(hear);
    return true;
  }

  async function join() {
    const ok = await welcome({ action: "arrive", jobId: crypto.randomUUID(), name, shoe, code }, "join");
    if (ok) { setName(""); setCode(""); }
  }
  async function act(g: Guest, label: string, body: Record<string, unknown>) {
    patch(g.jobId, () => ({ pending: label }));
    if (!(await post({ jobId: g.jobId, ...body }))) patch(g.jobId, () => ({ pending: "" }));
  }
  async function mash(g: Guest) {
    const clicks = g.clicks + 1;
    patch(g.jobId, () => ({ clicks }));
    await post({ action: "more-shine", jobId: g.jobId, clicks });
  }

  const places = placeEveryone(guests);
  /** Speech sits above the speaker's head. Neighbours alternate height so lines never collide. */
  const headOf = (who: string) => {
    if (who === "missi" && guests.some((g) => g.polisher === "sipi" && g.stage === "drying")) return { x: BENCH.missi + 34, y: 170 };
    if (who === "sipi" || who === "missi") return { x: BENCH[who], y: 232 };
    if (who === "stock") return { x: 644, y: 178 };
    const at = places.get(who);
    if (!at) return null;
    const i = guests.findIndex((g) => g.jobId === who);
    return { x: Math.max(90, Math.min(W - 90, at.x)), y: at.y - 118 - (guests[i].vip ? 34 : 0) - ((OVER.includes(guests[i].stage) ? i : Math.round(at.x / 72)) % 2) * 46 };
  };
  const pct = (x: number, y: number) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` });
  const tickets = guests.filter((g) => !g.walkIn);
  const rushing = guests.some((g) => g.walkIn);
  const lit = lamps.filter(Boolean).length;
  const full = tickets.length >= MAX_TICKETS;
  const button = (g: Guest, label: string, body: Record<string, unknown>, kind = "") => (
    <button className={`btn ${kind}`} disabled={!!g.pending} onClick={() => act(g, label, body)}>
      {g.pending === label ? "One moment" : label}
    </button>
  );

  return (
    <main>
      <h1 className="sr">Shoe shop</h1>

      <div className="scroller">
        <div className="stage">
          <ShopScene
            people={guests} places={places} lamps={lamps} shelf={shelf} door={door} boxes={boxes} flights={flights} crate={crate}
            label={`A banana-shaped shoe shop with polishers Sipi and Missi. ${guests.length} customers inside. Shelf: ${shelf.polish} polish, ${shelf.cloth} cloths, ${shelf.brush} brushes, ${shelf.laces} laces. ${lit} of 12 lights are lit.`}
          />
          <div className="overlay" aria-hidden>
            {guests.map((g) => {
              const at = places.get(g.jobId)!;
              const ask = { review: "?", laces: "?", payment: "$", drying: "zzz" }[g.stage as string];
              return (
                <div key={g.jobId}>
                  <span className={OVER.includes(g.stage) ? "tag leaving" : "tag"} style={pct(at.x, at.y + 8)}>{g.name}</span>
                  {ask && !lines.some((l) => l.who === g.jobId) && <b className="ask" style={pct(at.x, at.y - (g.vip ? 152 : 116))}>{ask}</b>}
                </div>
              );
            })}
            {lines.map((l) => {
              const at = headOf(l.who);
              return at && <p key={l.id} className="say" style={pct(at.x, at.y)}>{l.text}</p>;
            })}
          </div>
        </div>
      </div>

        <section className="tickets" aria-label="Your customers">
            <ul>
              {tickets.map((g) => (
                <li key={g.jobId} className={["review", "payment", "laces"].includes(g.stage) ? "needs" : ""}>
                  <div className="who">
                    <ShoeIcon shoe={g.shoe} />
                    <strong>{g.name}{g.vip && <em>Prepaid</em>}</strong>
                    <span aria-live="polite">{status(g, guests)}</span>
                  </div>
                  {!OVER.includes(g.stage) && (
                    <div className="row">
                      {g.stage === "review" && button(g, "Approve", { action: "review", verdict: "approve" }, "go")}
                      {g.stage === "review" && button(g, "Redo", { action: "review", verdict: "redo" })}
                      {g.stage === "payment" && button(g, "Pay $1 (pretend)", { action: "pay" }, "go")}
                      {g.stage === "laces" && button(g, "They held", { action: "laces", held: true }, "go")}
                      {g.stage === "laces" && button(g, "Came undone", { action: "laces", held: false })}
                      {["queued", "ready", "working", "drying", "review"].includes(g.stage) && (
                        <button className="btn shine" onClick={() => mash(g)}>MORE SHINE{g.clicks > 0 ? ` x${g.clicks}` : ""}</button>
                      )}
                      {["queued", "ready", "working", "drying", "review", "payment"].includes(g.stage) &&
                        button(g, "Leave barefoot", { action: "leave" }, "quiet")}
                    </div>
                  )}
                </li>
              ))}
              {Array.from({ length: Math.max(0, MAX_TICKETS - tickets.length) }, (_, k) => (
                <li key={k} className="blank">{tickets.length === 0 && k === 0 ? "Your customers' tickets appear here. You make their decisions." : "Free ticket"}</li>
              ))}
            </ul>
        </section>

      <div className="side">
        <section className="panel counter" aria-labelledby="new">
          <h2 id="new">New customer</h2>
          <form onSubmit={(e) => { e.preventDefault(); join(); }}>
            <div className="pair">
            <label className="field">
              Name
              <input value={name} maxLength={10} onChange={(e) => setName(e.target.value)} autoComplete="off" spellCheck={false} />
            </label>
            <label className="field">
              Code (try LETSGO)
              <input className="caps" value={code} maxLength={20} onChange={(e) => setCode(e.target.value)} autoComplete="off" spellCheck={false} />
            </label>
            </div>
            <fieldset className="shoes">
              <legend>Shoes</legend>
              {SHOES.map((s) => (
                <label key={s.id} className={shoe === s.id ? "on" : ""}>
                  <input type="radio" name="shoe" checked={shoe === s.id} onChange={() => setShoe(s.id)} />
                  <ShoeIcon shoe={s.id} />
                  {s.name}
                </label>
              ))}
            </fieldset>
            <div className="row">
              <button className="btn go" disabled={!ready || !!busy || full}>
                {!ready ? "Opening the shop" : full ? "The shop is full" : "Join the line"}
              </button>
              <button type="button" className="btn quiet" disabled={!ready || !!busy || rushing} onClick={() => welcome({ action: "rush" }, "rush")}>
                {rushing ? "Rush hour is on" : "Add 3 auto walk-ins"}
              </button>
            </div>
          </form>
          {error && <p className="error" role="alert">{error}</p>}
        </section>

        <section className="panel log" aria-labelledby="log">
          <div className="loghead">
            <h2 id="log">Shop log <span className="lit">{lit} of 12 lit</span></h2>
            <button className="btn small" aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? "Resume" : "Pause"}{backlog > 1 ? ` (${backlog} to come)` : ""}</button>
          </div>
          {log.length === 0 ? (
            <p>Quiet so far. Each line will say what happened in the shop, and what Inngest did to make it work.</p>
          ) : (
            <ol>
              {log.map((n) => (
                <li key={n.id}>
                  {n.lamp && <b className={`chip c${(n.lamp - 1) % 4}`}>{PRIMITIVES[n.lamp - 1].name}</b>}
                  <p>{n.text}</p>
                  {n.why && <small>{n.why}</small>}
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </main>
  );
}
