import { memo, useLayoutEffect, useRef } from "react";
import { ITEMS, type Item } from "@/inngest/events";
import { PRIMITIVES } from "./primitives";
import { ShoeArt } from "./ShoeArt";
import { AT_PICKUP, BENCH, columnX, H, isInLine, LANE, SHELF_MAX, W, type Flight, type Person, type Shelf, type Spot } from "./shop";

const ROOM =
  "M46 58 C300 158 980 158 1234 58 C1262 60 1268 84 1262 112 C1232 520 950 690 640 690 C330 690 48 520 18 112 C12 84 18 60 46 58 Z";
const BULBS = ["#ff4f9a", "#ff8a3c", "#a04bff", "#ffd21f"];
const COATS = ["#ff5fa2", "#8d4be0", "#ff8f45", "#c13fb5", "#5d3bb8"];
const HAIR = ["#3a1650", "#6b2c1a", "#24102f", "#b3471d", "#e9dff2"];
const SKIN = ["#f5c6a0", "#8a5434", "#d99b6c", "#ffd9bd", "#6b3f28"];

function Supply({ item }: { item: Item }) {
  if (item === "cloth")
    return <g><rect x="-20" y="4" width="40" height="13" rx="4" fill="#ff6fae" /><rect x="-20" y="9" width="40" height="3" fill="#fff" opacity=".6" /></g>;
  if (item === "brush")
    return <g><rect x="-21" y="2" width="42" height="8" rx="4" fill="#ff9a4d" /><path d="M-16 11v7M-10 11v7M-4 11v7M2 11v7M8 11v7M14 11v7" stroke="#4a1a66" strokeWidth="3" strokeLinecap="round" /></g>;
  if (item === "laces")
    return <g fill="none" stroke="#a04bff" strokeWidth="4" strokeLinecap="round"><path d="M0 10 C-26 -6 -26 24 0 10 C26 -6 26 24 0 10" /></g>;
  return <g><rect x="-6" y="-2" width="12" height="7" rx="2" fill="#4a1a66" /><rect x="-13" y="4" width="26" height="16" rx="5" fill="#fff" opacity=".75" /><rect x="-13" y="9" width="26" height="11" rx="5" fill="#8d2fd0" /></g>;
}

function Cabinet({ shelf }: { shelf: Shelf }) {
  return (
    <g>
      <rect x="152" y="170" width="268" height="204" rx="22" className="glass" />
      {ITEMS.map((item) => {
        const x = columnX(item), n = shelf[item];
        return (
          <g key={item}>
            <text x={x} y="194" className="sign">{item[0].toUpperCase() + item.slice(1)}</text>
            <rect x={x - 27} y="202" width="54" height="132" rx="13" fill="#fff" opacity=".34" />
            {item === "polish" ? (
              // Polish is a liquid, so this column is a tank with a level.
              <g clipPath="url(#tank)">
                <g className="move" style={{ transform: `translateY(${(SHELF_MAX - n) * 25}px)` }}>
                  <path d={`M${x - 45} 212 q9 -6 18 0 t18 0 t18 0 t18 0 t18 0 V350 H${x - 45} Z`} fill="url(#liquid)" />
                </g>
                {[1, 2, 3, 4].map((k) => <path key={k} d={`M${x + 14} ${334 - k * 25} h13`} stroke="#fff" strokeWidth="2" opacity=".8" />)}
              </g>
            ) : (
              Array.from({ length: n }, (_, k) => <g key={k} transform={`translate(${x} ${307 - k * 25})`}><Supply item={item} /></g>)
            )}
            <rect x={x - 26} y="341" width="52" height="23" rx="11.5" fill={n ? "#fff" : "#c4124f"} opacity={n ? 0.75 : 1} className={n ? "" : "alarm"} />
            <text x={x} y="358" className="count" fill={n ? "#3b0f57" : "#fff"}>{n ? `${n}/${SHELF_MAX}` : "Empty"}</text>
          </g>
        );
      })}
    </g>
  );
}

const SUDS = [[-104, 262, 9], [-78, 236, 6], [-122, 300, 6], [98, 252, 8], [122, 284, 6], [76, 230, 6], [-58, 352, 7], [62, 350, 7]];

const SLIDE = {
  sipi: "M412 232 C458 262 394 326 438 400",
  missi: "M414 196 C486 204 556 222 606 262 S684 384 738 402",
};

/** Every supply rides its own fruit. */
function Fruit({ item }: { item: Item }) {
  if (item === "polish")
    return <g fill="#8d4be0">{[[-11, 2], [0, 2], [11, 2], [-6, 11], [6, 11], [0, 19]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="7.5" stroke="#fff" strokeOpacity=".5" />)}<path d="M0 -4 q3 -8 10 -7" stroke="#3f9b4f" strokeWidth="4" fill="none" strokeLinecap="round" /></g>;
  if (item === "cloth")
    return <g><path d="M-24 0 H24 A24 22 0 0 1 -24 0 Z" fill="#3f9b4f" /><path d="M-19 0 H19 A19 17 0 0 1 -19 0 Z" fill="#ff5470" /><path d="M-8 5v3M0 9v3M8 5v3" stroke="#3b1020" strokeWidth="3" strokeLinecap="round" /></g>;
  if (item === "brush")
    return <g><circle cy="8" r="17" fill="#ff8a1f" /><circle cy="8" r="13" fill="#ffb54d" /><path d="M0 -4V20M-11 2L11 14M11 2L-11 14" stroke="#fff" strokeWidth="2" opacity=".8" /></g>;
  return <g><path d="M-17 0 Q0 -10 17 0 Q17 16 0 27 Q-17 16 -17 0 Z" fill="#f0284f" /><path d="M-13 -2 L-5 4 0 -4 5 4 13 -2 0 -9 Z" fill="#3f9b4f" /><g fill="#ffe08a"><circle cx="-7" cy="10" r="1.7" /><circle cx="6" cy="9" r="1.7" /><circle cx="0" cy="17" r="1.7" /></g></g>;
}

function SlidingSupply({ f }: { f: Flight }) {
  const motion = useRef<SVGAnimationElement>(null);
  const box = useRef<SVGGElement>(null);
  useLayoutEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) box.current!.style.display = "none";
    else motion.current!.beginElement();
  }, []);
  return (
    <g ref={box}>
      <animateMotion ref={motion} path={SLIDE[f.polisher]} dur="1.5s" begin="indefinite" fill="freeze" calcMode="spline" keyTimes="0;1" keyPoints="0;1" keySplines=".45 0 .75 .8" />
      <g transform="translate(0 -20)"><Fruit item={f.item} /><g transform="translate(0 -17) scale(.8)"><Supply item={f.item} /></g></g>
    </g>
  );
}

function Fan({ on, strong }: { on: boolean; strong?: boolean }) {
  return (
    <g>
      <path d="M0 18 V40 M-14 42 H14" stroke="#4a1a66" strokeWidth="6" strokeLinecap="round" />
      <circle r="23" fill="#fff" fillOpacity=".65" stroke={strong ? "#7b2fbe" : "#ff4f9a"} strokeWidth="4" />
      <g className={on ? (strong ? "blades fast" : "blades") : ""}>
        {[0, 120, 240].map((a) => <path key={a} d="M0 0 C-12 -6 -10 -19 1 -19 C8 -17 6 -6 0 0 Z" transform={`rotate(${a})`} fill={strong ? "#a04bff" : "#ff8a3c"} />)}
      </g>
      <circle r="4.5" fill="#ffd21f" />
    </g>
  );
}

/** Shoes dry here while the run is in step.sleep. */
function DryingStand({ id, pair }: { id: "sipi" | "missi"; pair?: Person }) {
  const sipi = id === "sipi";
  return (
    <g transform={`translate(${BENCH[id] - 124} 0)`}>
      <rect x="-4" y="462" width="8" height="42" rx="4" fill="#7b2fbe" /><rect x="-20" y="499" width="40" height="8" rx="4" fill="#7b2fbe" />
      <rect x="-32" y="454" width="64" height="11" rx="5.5" fill="#ffd21f" />
      {pair && (
        <g className="drying">
          <g transform="translate(-31 425) scale(.72)"><ShoeArt shoe={pair.shoe} shine={3} /></g>
          <g transform="translate(-18 428) scale(.72)"><ShoeArt shoe={pair.shoe} shine={3} /></g>
        </g>
      )}
      <g transform={sipi ? "translate(-62 462)" : "translate(48 376) scale(.8)"}><Fan on={!!pair} strong={sipi} /></g>
      {pair && !sipi && <g className="breeze soft">{[404, 416, 428].map((y) => <path key={y} d={`M30 ${y - 8} q-10 6 -20 2 t-18 6`} />)}</g>}
    </g>
  );
}

/** What the polisher is doing to the pair, one animation per durable step. */
function BenchWork({ p }: { p: Person }) {
  if (p.task === "polish") {
    return (
      <g>
        <ellipse cx="0" cy="412" rx="62" ry="8" fill="#8d2fd0" opacity=".55" className="puddle" />
        <g className="turntable">
          {[-52, -20].map((x) => (
            <g key={x} transform={`translate(${x} 372)`}>
              <ShoeArt shoe={p.shoe} shine={1} />
              <g className="soak"><ShoeArt shoe={p.shoe} shine={3} /></g>
            </g>
          ))}
        </g>
        <path d="M44 340 Q22 344 14 386" fill="none" stroke="url(#liquid)" strokeWidth="9" strokeLinecap="round" className="stream" pathLength="1" />
        {[[-30, 376], [18, 380], [-8, 370]].map(([x, y], k) => <circle key={x} cx={x} cy={y} r="4" fill="#b04bf0" className="drip" style={{ animationDelay: `${0.7 + k * 0.25}s` }} />)}
        <g transform="translate(74 334)">
          <g className="bottle">
            <rect x="-13" y="-22" width="26" height="40" rx="8" fill="#fff" opacity=".9" /><rect x="-13" y="-6" width="26" height="24" rx="8" fill="#8d2fd0" /><rect x="-6" y="-33" width="12" height="13" rx="3" fill="#4a1a66" />
            <circle cx="15" cy="4" r="10" fill="url(#peel)" />
          </g>
        </g>
      </g>
    );
  }
  if (p.task === "buff") {
    return (
      <g>
        {[-58, -14].map((x) => <g key={x} transform={`translate(${x} 372)`}><ShoeArt shoe={p.shoe} shine={1} /></g>)}
        <g className="rub"><circle cx="20" cy="384" r="11" fill="url(#peel)" /><rect x="4" y="388" width="34" height="12" rx="6" fill="#ff6fae" /></g>
      </g>
    );
  }
  // Scrub: up they go muddy, down they come clean.
  return (
    <g>
      {[-46, 46].map((x) => <circle key={x} cx={x} cy="398" r="11" fill="url(#peel)" className="catch" />)}
      {[-58, -14].map((x, k) => (
        <g key={x} transform={`translate(${x} 372)`}>
          <g className={k ? "toss right" : "toss left"}>
            <g className="tumble">
              <ShoeArt shoe={p.shoe} shine={1} />
              {p.shine < 1 && <g className="mud"><ShoeArt shoe={p.shoe} shine={0} /></g>}
            </g>
          </g>
        </g>
      ))}
      {SUDS.map(([x, y, r], k) => (
        <g key={k} className="suds" style={{ animationDelay: `${0.45 + (k % 4) * 0.17}s` }}>
          <circle cx={x} cy={y} r={r} fill="#fff" fillOpacity=".6" stroke="#fff" strokeWidth="2" /><circle cx={x - r / 3} cy={y - r / 3} r={r / 4} fill="#fff" />
        </g>
      ))}
    </g>
  );
}

/** Sipi and Missi: original banana people, not anyone else's yellow helpers. */
function Helper({ id, busy, flying }: { id: "sipi" | "missi"; busy?: Person; flying?: boolean }) {
  const sipi = id === "sipi";
  const apron = sipi ? "#7b2fbe" : "#ff4f9a";
  return (
    <g transform={`translate(${BENCH[id]} 0)`}>
      {busy && (
        <g transform="translate(0 325)">
          <g className="spin">
            {Array.from({ length: 10 }, (_, k) => (
              <path key={k} d="M0 0 L-15 -128 Q0 -138 15 -128 Z" transform={`rotate(${k * 36})`} fill={k % 2 ? "#fff" : "#ffe45c"} opacity=".42" />
            ))}
          </g>
        </g>
      )}
      <g className={flying ? "flying" : ""}>
      <g className={busy ? "wiggle" : "breathing"}>
        {flying && (
          <g strokeLinecap="round" fill="none">
            <g className="kick"><path d="M-16 414 V440" stroke="#ffc400" strokeWidth="11" /><path d="M-17 443 H-6" stroke="#ff4f9a" strokeWidth="11" /></g>
            <g className="kick other"><path d="M16 414 V440" stroke="#ffc400" strokeWidth="11" /><path d="M15 443 H26" stroke="#ff4f9a" strokeWidth="11" /></g>
            <path className="flap" d="M-44 352 Q-68 340 -78 318 M46 352 Q70 340 80 318" stroke="#ffc400" strokeWidth="11" />
          </g>
        )}
        <path d="M-9 262 Q-14 244 -4 238 L8 240 Q6 252 11 262 Z" fill="#7a4a12" />
        <path d="M0 254 C38 256 55 300 50 350 C48 380 42 410 40 420 H-40 C-44 400 -56 360 -50 318 C-46 282 -30 254 0 254 Z" fill="url(#peel)" />
        <path d="M-32 290 C-44 330 -40 370 -32 412" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity=".55" />
        <path d="M34 286 C44 330 42 370 34 412" fill="none" stroke="#e59a00" strokeWidth="4" strokeLinecap="round" opacity=".55" />
        {!sipi && <path d="M-2 262 C-26 240 -34 268 -4 268 C-30 290 -4 294 2 270 C14 292 34 280 8 266 C34 254 20 238 2 262 Z" fill="#ff4f9a" />}
        <g fill="#2a0d3c"><ellipse cx="-15" cy="307" rx="5.5" ry="8" /><ellipse cx="17" cy="307" rx="5.5" ry="8" /></g>
        <g fill="#fff"><circle cx="-13" cy="304" r="2" /><circle cx="19" cy="304" r="2" /></g>
        <g fill="#ff7a4d" opacity=".55"><circle cx="-29" cy="322" r="7" /><circle cx="31" cy="322" r="7" /></g>
        {sipi ? (
          <>
            <path d="M1 324 C-6 317 -24 319 -28 330 C-16 334 -4 333 1 328 C6 333 18 334 30 330 C26 319 8 317 1 324 Z" fill="#7a3a12" />
            <path d="M-8 337 Q1 344 10 337" fill="none" stroke="#2a0d3c" strokeWidth="3" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path d="M-19 301 q-5 -1 -8 -6 M-20 306 q-6 1 -10 -2 M21 301 q5 -1 8 -6 M22 306 q6 1 10 -2" stroke="#2a0d3c" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M-10 326 Q1 340 12 326 Q1 331 -10 326 Z" fill="#c4124f" />
          </>
        )}
        <path d="M-28 420 V364 Q0 354 30 364 V420 Z" fill={apron} />
        <path d="M-28 366 L-42 350 M30 366 L46 350" stroke={apron} strokeWidth="6" strokeLinecap="round" />
      </g>
      </g>
      {busy && (
        <g transform="translate(0 325)">
          <g className="orbit">
            {Array.from({ length: 6 }, (_, k) => (
              <g key={k} transform={`rotate(${k * 60}) translate(0 -96)`}>
                <circle r="13" fill={BULBS[k % 4]} opacity=".35" /><circle r="6.5" fill={BULBS[k % 4]} stroke="#fff" strokeWidth="2" />
              </g>
            ))}
          </g>
        </g>
      )}
      {/* counter */}
      <rect x="-88" y="418" width="176" height="82" rx="20" className="glass" />
      <rect x="-94" y="410" width="188" height="16" rx="8" fill="#ffd21f" />
      <rect x="-94" y="410" width="188" height="6" rx="3" fill="#fff" opacity=".5" />
      <text x="0" y="460" className="name">{sipi ? "Sipi" : "Missi"}</text>
      <text x="0" y="484" className="role">Polisher</text>
      {busy && <BenchWork key={`${busy.jobId}-${busy.task}`} p={busy} />}
    </g>
  );
}

/** Appointments wear the house hat, so everyone can see who goes first. */
function BananaHat() {
  return (
    <g>
      <path d="M-5 -134 L-7 -148 L4 -150 L6 -134 Z" fill="#7a4a12" />
      <path d="M-24 -96 C-24 -124 -12 -137 0 -137 C13 -137 25 -124 24 -96 Q0 -106 -24 -96 Z" fill="url(#peel)" />
      <path d="M-23 -100 C-34 -100 -40 -88 -37 -77 C-29 -81 -21 -88 -17 -98 Z M23 -100 C34 -100 40 -88 37 -77 C29 -81 21 -88 17 -98 Z" fill="#ffc400" />
      <path d="M-14 -108 Q-13 -124 -5 -130" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".7" />
    </g>
  );
}

/** Posts and a velvet rope, one roped line per polisher. */
function RopeLine({ id }: { id: "sipi" | "missi" }) {
  const x = LANE[id];
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x="-4" y="606" width="232" height="20" rx="10" fill="#fff" opacity=".3" />
      <path d="M4 556 Q58 596 112 556 Q166 596 220 556" fill="none" stroke="#7b2fbe" strokeWidth="10" strokeLinecap="round" />
      <path d="M4 553 Q58 593 112 553 Q166 593 220 553" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity=".45" />
      {[4, 112, 220].map((p) => (
        <g key={p}>
          <ellipse cx={p} cy="618" rx="15" ry="5" fill="#e59a00" />
          <rect x={p - 4} y="548" width="8" height="70" rx="4" fill="url(#rim)" />
          <circle cx={p} cy="545" r="8.5" fill="url(#peel)" stroke="#fff" strokeWidth="2" />
        </g>
      ))}
      <rect x="-90" y="540" width="84" height="46" rx="14" className="glass solid" />
      <text x="-48" y="559" className="sign">Line for</text>
      <text x="-48" y="578" className="sign">{id === "sipi" ? "Sipi" : "Missi"}</text>
    </g>
  );
}

const Customer = memo(function Customer({ p, at }: { p: Person; at: Spot }) {
  const coat = COATS[p.look % 5], hair = HAIR[p.look % 5], skin = SKIN[(p.look * 2) % 5];
  const long = p.look % 2 === 1;
  const muddy = isInLine(p);
  const showPair = AT_PICKUP.includes(p.stage) && !["drying", "boxed", "laces"].includes(p.stage);
  const leaving = ["done", "cancelled", "rejected", "unclaimed"].includes(p.stage);
  return (
    <g className={leaving ? "walk leaving" : "walk"} style={{ transform: `translate(${at.x}px, ${at.y}px)` }}>
      <g className="arrive">
        <ellipse cx="0" cy="1" rx="27" ry="6" fill="#4a1a66" opacity=".22" />
        <rect x="-15" y="-32" width="12" height="28" rx="5" fill="#3b1458" />
        <rect x="3" y="-32" width="12" height="28" rx="5" fill="#3b1458" />
        {[-20, 1].map((x) => <rect key={x} x={x} y="-9" width="19" height="10" rx="5" fill={p.stage === "done" ? coat : muddy ? "#7c5a48" : "#fff"} />)}
        {long && <path d="M-25 -88 Q-30 -48 -22 -44 H22 Q30 -48 25 -88 Z" fill={hair} />}
        <path d="M-23 -28 V-48 Q-23 -64 0 -64 Q23 -64 23 -48 V-28 Q0 -20 -23 -28 Z" fill={coat} />
        <path d="M-17 -34 V-47 Q-16 -56 -8 -58" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".45" />
        <circle cx="0" cy="-84" r="23" fill={skin} />
        <path d={long ? "M-24 -82 Q-26 -110 0 -110 Q26 -110 24 -82 Q14 -98 -4 -97 Q-18 -96 -24 -82 Z" : "M-23 -87 Q-24 -110 2 -110 Q26 -109 23 -87 Q14 -97 2 -96 Q-14 -98 -23 -87 Z"} fill={hair} />
        <g fill="#2a0d3c"><circle cx="-8" cy="-82" r="2.8" /><circle cx="8" cy="-82" r="2.8" /></g>
        <path d={p.stage === "rejected" || p.stage === "cancelled" ? "M-6 -69 Q0 -75 6 -69" : "M-6 -73 Q0 -67 6 -73"} fill="none" stroke="#2a0d3c" strokeWidth="2.5" strokeLinecap="round" />
        {p.vip && <BananaHat />}
        {p.vip && <g transform="translate(13 -46)"><circle r="8" fill="#ffd21f" /><path d="M0 -5 L1.6 -1.6 5 -1.4 2.4 1 3.2 4.6 0 2.6 -3.2 4.6 -2.4 1 -5 -1.4 -1.6 -1.6 Z" fill="#7b2fbe" /></g>}
        {showPair && (
          <>
            <g transform="translate(-41 -28) scale(.82)"><ShoeArt shoe={p.shoe} shine={p.extra ? 3 : p.shine} /></g>
            <g transform="translate(-18 -23) scale(.82)"><ShoeArt shoe={p.shoe} shine={p.extra ? 3 : p.shine} /></g>
          </>
        )}
      </g>
    </g>
  );
});

type Props = {
  people: Person[]; places: Map<string, Spot>; lamps: boolean[]; shelf: Shelf; door: string;
  boxes: number; flights: Flight[]; crate: number; label: string;
};

export function ShopScene({ people, places, lamps, shelf, door, boxes, flights, crate, label }: Props) {
  const drying = (id: string) => people.find((p) => p.polisher === id && p.stage === "drying");
  const gale = !!drying("sipi");
  const served = (id: string) => people.find((p) => p.polisher === id && p.stage === "working");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <defs>
        <linearGradient id="room" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffb27d" stopOpacity=".85" /><stop offset=".48" stopColor="#ff8fc0" stopOpacity=".8" /><stop offset="1" stopColor="#a56bf0" stopOpacity=".88" />
        </linearGradient>
        <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".5" /><stop offset="1" stopColor="#fff" stopOpacity=".12" /></linearGradient>
        <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe45c" /><stop offset="1" stopColor="#ffb700" /></linearGradient>
        <linearGradient id="peel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffe95e" /><stop offset="1" stopColor="#ffc400" /></linearGradient>
        <linearGradient id="liquid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c05cff" /><stop offset="1" stopColor="#7420b8" /></linearGradient>
        <clipPath id="banana"><path d={ROOM} /></clipPath>
        <clipPath id="tank"><rect x={columnX("polish") - 27} y="202" width="54" height="132" rx="13" /></clipPath>
      </defs>

      {/* the banana: stem, peel and room */}
      <path d="M52 86 C30 60 22 34 30 10 L66 6 C64 32 76 50 96 66 Z" fill="#8a5a14" />
      <path d="M1222 82 C1236 62 1244 48 1244 30 L1266 34 C1270 56 1268 80 1256 100 Z" fill="#8a5a14" />
      <path d={ROOM} fill="url(#room)" stroke="url(#rim)" strokeWidth="24" strokeLinejoin="round" />
      <g clipPath="url(#banana)">
        <path d="M0 400 Q640 452 1280 400 V710 H0 Z" fill="url(#floor)" />
        <path d="M60 128 C110 480 370 640 640 648" fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round" opacity=".35" />
        <path d="M900 610 C1080 540 1180 380 1214 190" fill="none" stroke="#ffd21f" strokeWidth="6" strokeLinecap="round" opacity=".6" />
        <ellipse cx="1085" cy="482" rx="150" ry="46" fill="#fff" opacity=".28" />
      </g>
      <path d={ROOM} fill="none" stroke="#fff" strokeWidth="3" opacity=".65" />

      {/* twelve bulbs, one per primitive */}
      {lamps.map((on, i) => {
        const t = 0.05 + (i / 11) * 0.9;
        const x = (1 - t) ** 3 * 46 + 3 * (1 - t) ** 2 * t * 300 + 3 * (1 - t) * t * t * 980 + t ** 3 * 1234;
        const y = (1 - t) ** 3 * 58 + 3 * (1 - t) ** 2 * t * 158 + 3 * (1 - t) * t * t * 158 + t ** 3 * 58 + 12;
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <title>{`${PRIMITIVES[i].name}: ${on ? PRIMITIVES[i].shop : `${PRIMITIVES[i].hint} to light this bulb.`}`}</title>
            {on && <circle cy="16" r="26" fill={BULBS[i % 4]} opacity=".38" className="glow" />}
            <rect x="-5" y="-4" width="10" height="9" rx="2" fill="#4a1a66" />
            <circle cy="16" r="12" fill={on ? BULBS[i % 4] : "#fff"} opacity={on ? 1 : 0.42} stroke="#fff" strokeWidth="2" />
            <path d="M-5 12 Q-4 8 0 8" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          </g>
        );
      })}

      <Cabinet shelf={shelf} />

      {/* stock room */}
      <rect x="588" y="184" width="112" height="236" rx="24" className="glass" />
      <text x="644" y="209" className="sign">Stock room</text>
      <rect x="600" y="218" width="88" height="202" rx="14" fill="#4a1a66" opacity=".85" />
      {[262, 312, 362].map((y) => <g key={y}><rect x="604" y={y + 20} width="80" height="4" fill="#fff" opacity=".5" />{[624, 664].map((x) => <g key={x} transform={`translate(${x} ${y})`}><Supply item="polish" /></g>)}</g>)}
      <g className={door === "stuck" ? "stuck" : ""}>
        <g className="door" style={{ transform: door === "open" ? "scaleX(.14)" : "none" }}>
          <rect x="600" y="218" width="88" height="202" rx="14" fill="#ffb27d" /><rect x="611" y="232" width="66" height="76" rx="10" fill="#fff" opacity=".4" /><rect x="611" y="320" width="66" height="86" rx="10" fill="#fff" opacity=".25" /><circle cx="675" cy="316" r="5" fill="#7b2fbe" />
        </g>
      </g>

      {/* finished pairs */}
      <rect x="888" y="170" width="250" height="180" rx="22" className="glass" />
      <text x="1013" y="194" className="sign">Shined and boxed</text>
      {Array.from({ length: 12 }, (_, k) => {
        const x = 903 + (k % 4) * 57, y = 298 - Math.floor(k / 4) * 47;
        return (
          <g key={k}>
            <rect x={x} y={y} width="50" height="41" rx="10" fill="#fff" opacity=".3" />
            {k < boxes && <g className="pop"><rect x={x + 6} y={y + 14} width="38" height="23" rx="4" fill="#fff" /><rect x={x + 3} y={y + 7} width="44" height="11" rx="4" fill={BULBS[k % 4]} /></g>}
          </g>
        );
      })}

      {/* signs */}
      <RopeLine id="sipi" />
      <RopeLine id="missi" />
      <g><rect x="968" y="358" width="90" height="28" rx="14" className="glass solid" /><text x="1013" y="378" className="sign">Pick-up</text></g>

      {crate > 0 && (
        <g key={crate} className="crate"><rect x="196" y="396" width="72" height="56" rx="10" fill="#ff8a3c" /><rect x="196" y="416" width="72" height="8" fill="#fff" opacity=".55" /><text x="232" y="444" className="count" fill="#3b0f57">Refill</text></g>
      )}

      {/* slides from the supply shelf to each bench */}
      {Object.values(SLIDE).map((d) => (
        <g key={d} fill="none" strokeLinecap="round"><path d={d} stroke="#fff" strokeWidth="24" opacity=".5" /><path d={d} stroke="#ff8a3c" strokeWidth="15" opacity=".55" /><path d={d} stroke="#fff" strokeWidth="2.5" strokeDasharray="3 11" opacity=".9" /></g>
      ))}

      <Helper id="sipi" busy={served("sipi")} />
      <Helper id="missi" busy={served("missi")} flying={gale} />
      <DryingStand id="sipi" pair={drying("sipi")} />
      <DryingStand id="missi" pair={drying("missi")} />
      {gale && <g className="breeze">{[352, 378, 404, 430].map((y, k) => <path key={y} style={{ animationDelay: `${k * 0.13}s` }} d={`M${345 + k * 8} ${y + 24} C470 ${y + 14} 560 ${y - 34} 730 ${y - 62}`} />)}</g>}

      {flights.map((f) => <SlidingSupply key={f.id} f={f} />)}

      {people.map((p) => <Customer key={p.jobId} p={p} at={places.get(p.jobId)!} />)}
    </svg>
  );
}
