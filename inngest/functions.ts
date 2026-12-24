import { experiment, NonRetriableError, RetryAfterError } from "inngest";
import { createScorer } from "inngest/experimental";
import { z } from "zod";
import { shopChannel, type ShopNews } from "./channel";
import { inngest } from "./client";
import {
  customerArrived,
  ITEMS,
  lacesReported,
  leftBarefoot,
  moreShine,
  paid,
  reviewed,
  supplyFetched,
  supplyNeeded,
  type Customer,
  type Item,
} from "./events";

const MAX_ROUNDS = 3;
const POLISHER = { sipi: "Sipi", missi: "Missi" } as const;
const elbowGrease = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Tell the shop floor what happened. A lost message must never ruin a shoe. */
async function announce(sid: string, news: Omit<ShopNews, "at">) {
  try {
    await inngest.realtime.publish(shopChannel({ sid }).news, { ...news, at: Date.now() });
  } catch (err) {
    console.error("announcement lost", err);
  }
}

/* ------------------------------------------------------------------ */
/* The visit: one run per customer, from the front door to the shelf   */
/* ------------------------------------------------------------------ */
export const serveCustomer = inngest.createFunction(
  {
    id: "serve-customer",
    triggers: [customerArrived],
    // DAY 5 (cancel): walk out barefoot and the whole visit stops, even mid-sleep.
    cancelOn: [{ event: leftBarefoot, match: "data.jobId" }],
    onFailure: async ({ event, error }) => {
      const { sid, jobId } = event.data.event.data as Customer;
      await announce(sid, {
        jobId,
        lamp: 2,
        stage: "rejected",
        who: "customer",
        say: "But they're so comfy!",
        log: `{name} was turned away. ${error.message}`,
        why: "NonRetriableError stopped the run on its first attempt. Trying again would never help.",
      });
    },
  },
  async ({ event, step, group, defer }) => {
    const customer = event.data;
    const { sid, jobId, name, shoe, polisher, vip, walkIn, refill } = customer;
    const who = POLISHER[polisher];

    // DAY 1: every stage below is a durable step, so finished work is never redone.
    await step.run("inspect-shoes", async () => {
      await elbowGrease(900);
      // DAY 2: no number of retries will turn a Croc into leather.
      if (shoe === "croc") throw new NonRetriableError("Crocs cannot be shined.");
      await announce(sid, {
        jobId,
        lamp: vip ? 10 : undefined,
        stage: "queued",
        who: "customer",
        say: vip ? "I have an appointment!" : walkIn ? undefined : `Hi, I'm ${name}!`,
        log: vip
          ? `{name} has an appointment, so ${who} will take them before any walk-in.`
          : walkIn
            ? undefined
            : `{name} walked in and will be served by ${who}.`,
        why: vip
          ? "The priority expression ranks this run 120 seconds ahead of walk-ins."
          : "The customer/arrived event started a new serve-customer run.",
      });
    });

    // DAY 3: no polish on the shelf? The stock room is a separate function
    // with its own, more patient, retries.
    if (refill) {
      await step.invoke("refill-polish", {
        function: stockRoom,
        data: { sid, jobId, walkIn },
      });
    }

    // DAY 9: four supplies fan out into four runs that fetch in parallel.
    // The waits start alongside the send, so a fast runner can't beat them.
    const [, , ...fetched] = await Promise.all([
      step.sendEvent(
        "send-four-runners",
        ITEMS.map((item) => supplyNeeded.create({ sid, jobId, item, walkIn })),
      ),
      step.run("announce-runners", () =>
        announce(sid, {
          jobId,
          lamp: 9,
          log: walkIn ? undefined : "Polish, cloth, brush and laces are being fetched for {name}.",
          why: "One step.sendEvent fanned out into four fetch-supply runs working in parallel.",
        }),
      ),
      ...ITEMS.map((item) =>
        step.waitForEvent(`wait-for-${item}`, {
          event: supplyFetched,
          if: `async.data.jobId == event.data.jobId && async.data.item == "${item}"`,
          timeout: "10m",
        }),
      ),
    ]);
    if (fetched.some((f) => f === null)) throw new NonRetriableError("The supplies never arrived.");

    await step.run("supplies-ready", () => announce(sid, { jobId, stage: "ready" }));

    for (let round = 1, approved = false; round <= MAX_ROUNDS && !approved; round++) {
      // Queue for the polisher. This is where lines, turns and priority happen.
      await step.invoke(`polish-${round}`, {
        function: polishPair,
        data: { ...customer, round },
      });

      // DAY 5 (sleep): polish dries on its own time and costs nothing to wait for.
      await step.run(`start-drying-${round}`, () =>
        announce(sid, {
          jobId,
          lamp: 5,
          log: walkIn ? undefined : `{name}'s shoes are drying in front of ${who}'s fan for 4 seconds.`,
          why: "step.sleep parks the run. No server is working or billing while it waits.",
        }),
      );
      await step.sleep(`let-polish-dry-${round}`, "4s");
      if (walkIn) break;

      // DAY 4: a human has to look at the shine.
      const last = round === MAX_ROUNDS;
      const [review] = await Promise.all([
        step.waitForEvent(`wait-for-approval-${round}`, {
          event: reviewed,
          match: "data.jobId",
          timeout: "30m",
        }),
        step.run(`ask-customer-${round}`, () =>
          announce(sid, {
            jobId,
            lamp: 4,
            stage: "review",
            who: "customer",
            say: last ? "Final look..." : "Hmm, let me look.",
            log: "{name} is inspecting the shine. Your decision, on the ticket.",
            why: "step.waitForEvent pauses the run until you answer, for up to 30 minutes.",
          }),
        ),
      ]);
      if (!review) {
        await step.run("shelve-unclaimed", () =>
          announce(sid, { jobId, stage: "unclaimed", log: "Nobody approved {name}'s shoes in time.", why: "step.waitForEvent timed out and returned null." }),
        );
        return { status: "unclaimed" };
      }
      approved = review.data.verdict === "approve";
    }

    if (walkIn) {
      await step.run("box-walk-in", () =>
        announce(sid, {
          jobId,
          stage: "done",
          who: "customer",
          say: "Lovely, thanks!",
          log: "{name} is a walk-in, so they approved and paid by themselves.",
          why: "Walk-in runs skip step.waitForEvent. They are here to fill the lines, not to give you more clicks.",
        }),
      );
      return { status: "shined" };
    }

    // DAY 12: which knot survives real life? Split traffic and find out.
    const tieLaces = (knot: string) => async () => {
      await announce(sid, {
        jobId,
        stage: "lacing",
        log: `{name}'s laces are being tied with the ${knot} knot.`,
        why: "group.experiment sends half of all customers to each knot.",
      });
      await elbowGrease(1500);
      return { knot, loops: knot === "bunny ears" ? 2 : 1 };
    };
    const { result: laces, experimentRef } = await group.experiment("lacing-technique", {
      variants: {
        bunnyEars: () => step.run("tie-bunny-ears", tieLaces("bunny ears")),
        loopAndSwoop: () => step.run("tie-loop-and-swoop", tieLaces("loop-and-swoop")),
      },
      select: experiment.weighted({ bunnyEars: 50, loopAndSwoop: 50 }),
    });
    await step.score("score-knot-tied", { name: "has-a-loop", value: laces.loops > 0 });
    defer("score-laces-later", {
      function: lacesScorer,
      data: { sid, jobId, knot: laces.knot },
      experiment: experimentRef,
    });

    // Appointments are paid when they are booked. Everyone else: no payment, no box.
    if (vip) {
      await step.run("already-paid", () =>
        announce(sid, {
          jobId,
          who: "customer",
          say: "I paid when I booked!",
          log: "{name} paid when booking the appointment, so there is no bill.",
          why: "The run reads the appointment flag and skips its second step.waitForEvent.",
        }),
      );
    } else {
      const [payment] = await Promise.all([
        step.waitForEvent("wait-for-payment", { event: paid, match: "data.jobId", timeout: "30m" }),
        step.run("present-bill", () =>
          announce(sid, {
            jobId,
            stage: "payment",
            who: "customer",
            say: "What do I owe you?",
            log: "{name} owes one pretend dollar.",
            why: "A second step.waitForEvent: the shoes are not boxed until the paid event arrives.",
          }),
        ),
      ]);
      if (!payment) {
        await step.run("keep-the-shoes", () =>
          announce(sid, { jobId, stage: "unclaimed", log: "{name} never paid, so the shop keeps the shoes.", why: "step.waitForEvent timed out and returned null." }),
        );
        return { status: "unpaid" };
      }
    }

    await step.run("box-and-shelve", async () => {
      await announce(sid, {
        jobId,
        stage: "boxed",
        log: "{name}'s shoes are boxed and shelved.",
        why: "Every finished step was saved along the way, so nothing was polished or charged twice.",
      });
      await elbowGrease(700);
    });
    return { status: "shined", knot: laces.knot };
  },
);

/* ------------------------------------------------------------------ */
/* Sipi and Missi: one customer each, start to finish                  */
/* ------------------------------------------------------------------ */
export const polishPair = inngest.createFunction(
  {
    id: "polish-pair",
    triggers: [{ event: "polisher/called" }],
    // DAY 6: one customer at a time per polisher. The key includes the shop, so
    // every visitor gets their own Sipi and Missi. Supplies are already on the
    // bench and these steps never pause, so nobody can cut in halfway.
    concurrency: { key: `event.data.sid + "-" + event.data.polisher`, limit: 1 },
    // DAY 10: appointments go up to two minutes ahead of walk-ins.
    priority: { run: "event.data.vip ? 120 : 0" },
    cancelOn: [{ event: leftBarefoot, match: "data.jobId" }],
  },
  async ({ event, step }) => {
    const { sid, jobId, polisher, round, walkIn, name } = event.data as Customer & { round: number };
    const who = POLISHER[polisher];

    await step.run("scrub", async () => {
      await announce(sid, {
        jobId,
        lamp: 6,
        stage: "working",
        task: "scrub",
        shine: round === 1 ? 0 : 1,
        who: "polisher",
        say: round === 1 ? `Next! Hello, ${name}.` : "Again? Of course.",
        log: `${who} is now serving {name}${round > 1 ? `, round ${round}` : ""}.`,
        why: `The concurrency key gives ${who} one customer at a time. Everyone else waits in line.`,
      });
      await elbowGrease(2700);
    });
    await step.run("buff", async () => {
      await announce(sid, { jobId, task: "buff", shine: 1, who: "polisher", say: "Mud's off. Buffing!" });
      await elbowGrease(1900);
    });
    await step.run("polish", async () => {
      await announce(sid, {
        jobId,
        task: "polish",
        shine: 2,
        who: "polisher",
        say: "Now pour it on!",
        log: walkIn ? undefined : `${who} scrubbed and buffed {name}'s shoes and is pouring on the polish.`,
        why: "Scrub, buff and polish are separate steps, each saved the moment it finishes.",
      });
      await elbowGrease(2700);
      // Said from inside the step, so the bench is clear before the next customer is called.
      await announce(sid, { jobId, stage: "drying" });
    });
    return { polishedBy: who };
  },
);

/* ------------------------------------------------------------------ */
/* Runners: one run per supply                                         */
/* ------------------------------------------------------------------ */
export const fetchSupply = inngest.createFunction(
  {
    id: "fetch-supply",
    triggers: [supplyNeeded],
    cancelOn: [{ event: leftBarefoot, match: "data.jobId" }],
  },
  async ({ event, step, attempt }) => {
    const { sid, jobId, item, walkIn } = event.data;

    await step.run("take-from-shelf", async () => {
      await elbowGrease(300 + ITEMS.indexOf(item) * 350);
      // DAY 2: a dropped cloth names its own comeback time.
      if (item === "cloth" && !walkIn && attempt === 0) {
        await announce(sid, {
          jobId,
          lamp: 2,
          who: "polisher",
          say: "Oops, dropped a cloth!",
          log: "{name}'s cloth was dropped on the way to the bench.",
          why: "RetryAfterError asks for a retry in exactly 2 seconds instead of guessing.",
        });
        throw new RetryAfterError("Dropped the cloth", "2s");
      }
      await announce(sid, {
        jobId,
        took: item,
        // DAY 1: only the failed run comes back. The other supplies stay fetched.
        ...(item === "cloth" && !walkIn
          ? {
              lamp: 1,
              log: "A clean cloth arrived for {name} on the second try.",
              why: "Durable steps: only the cloth was retried. Polish, brush and laces were not fetched again.",
            }
          : {}),
      });
    });
    await step.sendEvent("hand-over", supplyFetched.create({ sid, jobId, item }));
    return { item };
  },
);

/* ------------------------------------------------------------------ */
/* The stock room: unreliable, invoked, throttled                      */
/* ------------------------------------------------------------------ */
export const stockRoom = inngest.createFunction(
  {
    id: "stock-room",
    retries: 10,
    // DAY 7: the door opens at most 3 times every 15 seconds per shop.
    throttle: { key: "event.data.sid", limit: 3, period: "15s" },
    cancelOn: [{ event: leftBarefoot, match: "data.jobId" }],
    triggers: [{ event: "stock-room/opened" }],
  },
  async ({ event, step, attempt }) => {
    const { sid, jobId, walkIn } = event.data as { sid: string; jobId: string; walkIn: boolean };
    return step.run("bring-polish", async () => {
      if (attempt === 0) {
        await announce(sid, {
          jobId,
          lamp: 3,
          door: "stuck",
          who: "stock",
          say: "Door's stuck!",
          log: walkIn ? undefined : "The polish shelf ran dry, and the stock room door is stuck.",
          why: "step.invoke called a separate stock-room function that has 10 retries of its own.",
        });
        throw new RetryAfterError("Door stuck", "2s");
      }
      const polish: Item[] = ["polish", "polish", "polish"];
      await announce(sid, {
        jobId,
        lamp: 7,
        door: "open",
        delivered: polish,
        who: "stock",
        say: "3 bottles of polish!",
        log: "The stock room put 3 bottles of polish on the shelf.",
        why: "Throttling lets the door open at most 3 times every 15 seconds, however long the line.",
      });
      await elbowGrease(900);
      await announce(sid, { jobId, door: "closed" });
      return { polish: polish.length };
    });
  },
);

/* ------------------------------------------------------------------ */
/* DAY 8: mash the button all you like, one extra coat happens         */
/* ------------------------------------------------------------------ */
export const extraShine = inngest.createFunction(
  {
    id: "extra-shine",
    triggers: [moreShine],
    debounce: { key: "event.data.jobId", period: "2s", timeout: "10s" },
  },
  async ({ event, step }) => {
    const { sid, jobId, clicks } = event.data;
    await step.run("one-extra-coat", () =>
      announce(sid, {
        jobId,
        lamp: 8,
        extraShine: clicks,
        who: "customer",
        say: "Ooh, sparkly!",
        log: `{name} asked for more shine ${clicks === 1 ? "once" : `${clicks} times`} and got one extra coat.`,
        why: "Debounce waits for 2 quiet seconds, then runs once with the latest click.",
      }),
    );
  },
);

/* ------------------------------------------------------------------ */
/* DAY 11: many empty hooks, one delivery                              */
/* ------------------------------------------------------------------ */
export const restockShelf = inngest.createFunction(
  {
    id: "restock-shelf",
    triggers: [supplyFetched],
    batchEvents: { maxSize: 5, timeout: "8s", key: "event.data.sid" },
  },
  async ({ events, step }) => {
    const { sid, jobId } = events[0].data;
    const items = events.map((e) => e.data.item);
    return step.run("one-delivery", async () => {
      await announce(sid, {
        jobId,
        lamp: 11,
        delivered: items,
        log: `One delivery refilled the shelf with ${items.length} ${items.length === 1 ? "item" : "items"}: ${items.join(", ")}.`,
        why: "Batching collects up to 5 used supplies, or 8 seconds' worth, into a single run.",
      });
      return { delivered: items };
    });
  },
);

/* ------------------------------------------------------------------ */
/* DAY 12: the score arrives when the customer walks around the block  */
/* ------------------------------------------------------------------ */
export const lacesScorer = createScorer(
  inngest,
  {
    id: "score-laces",
    schema: z.object({ sid: z.string(), jobId: z.string(), knot: z.string() }),
  },
  async ({ event, step }) => {
    const { sid, jobId, knot } = event.data;
    // The scorer asks its own question, so nobody can answer before it is listening.
    const [report] = await Promise.all([
      step.waitForEvent("wait-for-walk-around-the-block", {
        event: lacesReported,
        match: "data.jobId",
        timeout: "1d",
      }),
      step.run("ask-about-laces", () =>
        announce(sid, {
          jobId,
          stage: "laces",
          who: "customer",
          say: "Taking them for a walk!",
          log: `{name} is testing the ${knot} knot. Did it hold? Answer on the ticket.`,
          why: "A deferred scorer keeps waiting after the main run has finished.",
        }),
      ),
    ]);
    if (!report) return null;
    const { held } = report.data;
    await step.run("announce-score", () =>
      announce(sid, {
        jobId,
        lamp: 12,
        stage: "done",
        who: "customer",
        say: held ? "Not a wobble!" : "I tripped a bit.",
        log: `The ${knot} knot ${held ? "held" : "came undone"} for {name}.`,
        why: "That real outcome is scored against the experiment, so results pick the better knot.",
      }),
    );
    return { name: "laces-held", value: held };
  },
);

/** Inngest itself tells us when a run is cancelled, so the UI never guesses. */
export const barefootExit = inngest.createFunction(
  {
    id: "barefoot-exit",
    triggers: [
      {
        event: "inngest/function.cancelled",
        if: 'event.data.function_id == "the-shoe-must-go-on-serve-customer"',
      },
    ],
  },
  async ({ event, step }) => {
    const { sid, jobId } = (event.data as { event: { data: Customer } }).event.data;
    await step.run("wave-goodbye", () =>
      announce(sid, {
        jobId,
        lamp: 5,
        stage: "cancelled",
        who: "customer",
        say: "Barefoot it is. Bye!",
        log: "{name} left barefoot, so the job was dropped.",
        why: "cancelOn matched the left-barefoot event and stopped every step still to come.",
      }),
    );
  },
);

export const functions = [
  serveCustomer,
  polishPair,
  fetchSupply,
  stockRoom,
  extraShine,
  restockShelf,
  lacesScorer,
  barefootExit,
];
