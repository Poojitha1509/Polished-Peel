# The Shoe Must Go On

Two polishers and twelve workflow primitives shine one pair of shoes.

**Try it:** https://the-shoe-must-go-on.vercel.app

Built for [12 Days of Weird Workflows](https://www.inngest.com/12-days-of-workflows) by Inngest and CodeTV.

Send customers into a banana-shaped glass shoe shop. Runners fetch their supplies from a shelf that really
empties and refills. Sipi and Missi each serve one customer at a time: scrub (shoes are
tossed up muddy and land clean), buff, then polish (poured over the spinning pair).
Supplies ride fruit down slides to the bench, one per fan-out run. During the 4-second `step.sleep` a fan
dries the shoes; Sipi's fan is strong enough to blow Missi into the air. The shoes
dry, the customer approves, pays one pretend dollar (appointments are prepaid), and reports whether
the laces held.

Each primitive lights a bulb above the shop when it fires. The bulbs, the dialogue and the shop log
come from live Inngest runs over Inngest Realtime. There is no database.

## Light all 12 bulbs

1. Add a customer in any shoes except the Croc, with the code `LETSGO`.
2. Mash **MORE SHINE** on their ticket.
3. Approve the shine and report on the laces. Appointments are prepaid, so there is no bill.

Add a customer without a code to see the payment step. Press **Add 3 auto walk-ins** to see lines,
turns and priority; walk-ins approve and pay by themselves. Then bring a Croc, or leave barefoot halfway through.

## The twelve moving parts

All of them are in [`inngest/functions.ts`](inngest/functions.ts).

| Day | Primitive | In the shop |
| --- | --- | --- |
| 1 | Durable steps | One dropped cloth is fetched again. Polish, brush and laces are already saved. |
| 2 | Fail fast | A Croc throws `NonRetriableError`. A dropped cloth throws `RetryAfterError` with an exact comeback time. |
| 3 | Invoke | No polish left? `step.invoke` the stock room, which has 10 retries of its own. |
| 4 | Wait for event | The visit pauses until you approve the shine, and again until you pay, unless the appointment was prepaid. |
| 5 | Sleep and cancel | Polish dries during `step.sleep`. Leaving barefoot cancels every run for that customer. |
| 6 | Concurrency keys | Each polisher serves one customer at a time, per visitor's shop. |
| 7 | Throttling | The stock room opens at most 3 times per 15 seconds. |
| 8 | Debounce | Any number of MORE SHINE clicks becomes one extra coat. |
| 9 | Fan-out | Four supplies become four events and four parallel runs. |
| 10 | Priority | `LETSGO` appointments go ahead of walk-ins waiting for a polisher. |
| 11 | Batching | Used supplies are restocked in one delivery. |
| 12 | Agent Evals | Bunny ears vs. loop-and-swoop, scored by whether the laces held. |

Concurrency limits steps, not whole runs. To keep a polisher on one customer, all supplies are
gathered before `polish-pair` starts, so its steps run back to back with nothing to wait for.

The shop's mishaps are staged so you can watch each recovery. The retries, waits, queues and
cancellations that handle them are real.

## Run it

Needs Node 22+.

```sh
npm install
cp .env.example .env.local
npm run dev        # the shop, http://localhost:3000
npm run inngest    # in a second terminal: Inngest Dev Server, http://localhost:8288
```

If npm blocks the Inngest CLI's install script, run `npm install-scripts approve inngest-cli` and
then `npm rebuild inngest-cli`.

## Deploy

Import the repo into Vercel, then add the
[Inngest integration](https://vercel.com/marketplace/inngest), which sets the keys and syncs the
functions on each deploy.
