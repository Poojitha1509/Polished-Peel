import type { Shoe } from "@/inngest/events";

const COLORS: Record<Shoe, [string, string]> = {
  oxford: ["#7b2fbe", "#4c1580"],
  boot: ["#e0327f", "#97124f"],
  sneaker: ["#ff8a3c", "#d4541a"],
  croc: ["#ff9ecb", "#e0609c"],
};
const UPPER: Record<Shoe, string> = {
  oxford: "M6 34 V14 Q6 6 14 6 H24 Q29 6 31 11 Q36 20 50 22 Q66 25 66 34 Z",
  boot: "M8 34 V-12 Q8 -17 13 -17 H30 Q35 -17 35 -12 V10 Q37 18 50 20 Q66 23 66 34 Z",
  sneaker: "M5 32 Q3 16 8 7 Q14 2 20 8 Q25 13 31 9 Q40 19 53 21 Q67 24 67 32 Z",
  croc: "M4 32 Q4 22 14 20 Q18 6 38 7 Q66 9 68 32 Z",
};

/** A shoe drawn in a 72 by 40 box. shine: 0 muddy to 3 gleaming. */
export function ShoeArt({ shoe, shine = 1 }: { shoe: Shoe; shine?: number }) {
  const muddy = shine < 1;
  const [main, dark] = muddy ? ["#9a7a68", "#6d5144"] : COLORS[shoe];
  return (
    <g>
      <path d={UPPER[shoe]} fill={main} />
      {shoe === "croc" ? (
        <>
          {[[30, 14], [40, 13], [50, 17], [35, 21], [46, 22], [57, 25]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.3" fill={dark} />)}
          <path d="M14 21 Q4 12 10 6 Q20 2 26 10" fill="none" stroke={dark} strokeWidth="3.5" />
        </>
      ) : (
        <>
          <path d={shoe === "boot" ? "M8 34 V20 Q18 24 22 34 Z" : "M6 34 V20 Q17 23 20 34 Z"} fill={dark} opacity=".7" />
          {(shoe === "boot" ? [-9, -2, 5, 12] : [13, 18]).map((y, i) => (
            <path key={y} d={shoe === "boot" ? `M25 ${y} L36 ${y + 1}` : `M${28 + i * 7} ${y + 4} L${35 + i * 7} ${y - 3}`} stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
          ))}
        </>
      )}
      <rect x="3" y="32" width="66" height="7" rx="3.5" fill={shoe === "sneaker" && !muddy ? "#fff" : dark} />
      {muddy && [[14, 27], [32, 25], [50, 29], [22, 17]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="4.5" ry="2.6" fill="#4f382e" />)}
      {shine >= 2 && <path d="M44 25 Q55 25 60 30" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".9" />}
      {shine >= 2 && (
        <g className="twinkle" fill="#fff">
          <path d="M62 4 l2.4 6 6 2.4 -6 2.4 -2.4 6 -2.4 -6 -6 -2.4 6 -2.4z" />
          {shine >= 3 && <path d="M2 -6 l2.4 6 6 2.4 -6 2.4 -2.4 6 -2.4 -6 -6 -2.4 6 -2.4z" />}
        </g>
      )}
    </g>
  );
}
