import { z } from "zod";
import { inngest } from "@/inngest/client";
import {
  customerArrived,
  lacesReported,
  leftBarefoot,
  moreShine,
  paid,
  reviewed,
  type Customer,
} from "@/inngest/events";

const job = { sid: z.uuid(), jobId: z.uuid() };
const polisher = z.enum(["sipi", "missi"]);
// Polish bottles not yet promised to a customer, as counted by this visitor's shop.
const spare = z.number().int().min(0).max(20);

const Action = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("arrive"),
    ...job,
    name: z.string().trim().max(10),
    shoe: z.enum(["oxford", "boot", "sneaker", "croc"]),
    code: z.string().max(20),
    polisher,
    spare,
  }),
  z.object({ action: z.literal("rush"), sid: z.uuid(), polisher, spare }),
  z.object({ action: z.literal("more-shine"), ...job, clicks: z.number().int().min(1).max(999) }),
  z.object({ action: z.literal("review"), ...job, verdict: z.enum(["approve", "redo"]) }),
  z.object({ action: z.literal("pay"), ...job }),
  z.object({ action: z.literal("leave"), ...job }),
  z.object({ action: z.literal("laces"), ...job, held: z.boolean() }),
]);

const WALK_INS = [
  { name: "Bruno", shoe: "boot" },
  { name: "Lin", shoe: "sneaker" },
  { name: "Rosa", shoe: "oxford" },
] as const;

const BOTTLES_PER_REFILL = 3;
function takeBottle(left: number, shoe: string) {
  if (shoe === "croc") return { refill: false, left };
  const refill = left <= 0;
  return { refill, left: left + (refill ? BOTTLES_PER_REFILL : 0) - 1 };
}

export async function POST(req: Request) {
  const parsed = Action.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Bad request" }, { status: 400 });
  const a = parsed.data;

  switch (a.action) {
    case "arrive": {
      const { refill, left } = takeBottle(a.spare, a.shoe);
      const customer: Customer = {
        sid: a.sid,
        jobId: a.jobId,
        name: a.name || "Guest",
        shoe: a.shoe,
        polisher: a.polisher,
        vip: a.code.trim().toUpperCase() === "LETSGO",
        walkIn: false,
        refill,
      };
      await inngest.send(customerArrived.create(customer));
      return Response.json({ customers: [customer], spare: left });
    }
    case "rush": {
      let left = a.spare;
      const customers = WALK_INS.map((w, i): Customer => {
        const bottle = takeBottle(left, w.shoe);
        left = bottle.left;
        const other = a.polisher === "sipi" ? "missi" : "sipi";
        return {
          ...w,
          sid: a.sid,
          jobId: crypto.randomUUID(),
          polisher: i % 2 ? other : a.polisher,
          vip: false,
          walkIn: true,
          refill: bottle.refill,
        };
      });
      await inngest.send(customers.map((c) => customerArrived.create(c)));
      return Response.json({ customers, spare: left });
    }
    case "more-shine":
      await inngest.send(moreShine.create({ sid: a.sid, jobId: a.jobId, clicks: a.clicks }));
      break;
    case "review":
      await inngest.send(reviewed.create({ sid: a.sid, jobId: a.jobId, verdict: a.verdict }));
      break;
    case "pay":
      await inngest.send(paid.create({ sid: a.sid, jobId: a.jobId }));
      break;
    case "leave":
      await inngest.send(leftBarefoot.create({ sid: a.sid, jobId: a.jobId }));
      break;
    case "laces":
      await inngest.send(lacesReported.create({ sid: a.sid, jobId: a.jobId, held: a.held }));
      break;
  }
  return Response.json({ ok: true });
}
