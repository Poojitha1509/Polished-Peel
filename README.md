# Polished Peel

Two polishers and twelve workflow primitives shine one pair of shoes.

**Try it:** https://polished-peel.vercel.app

**Code tour:** [where and why each primitive is used](#the-twelve-primitives-where-and-why)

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

## The twelve primitives: where and why

All of the workflow code is in [`inngest/functions.ts`](inngest/functions.ts). One customer's visit
moves through it like this:

```
customer/arrived
  └─ serve-customer
       ├─ inspect-shoes ............ fail fast on Crocs
       ├─ invoke stock-room ........ only if the polish shelf is empty (throttled)
       ├─ fan out 4 × fetch-supply . the used supplies are restocked in batches
       ├─ invoke polish-pair ....... one customer per polisher, appointments first
       ├─ sleep 4s ................. the fan dries the shoes
       ├─ wait for approval ........ "redo" goes back to polish-pair, up to 3 rounds
       ├─ experiment ............... which knot?
       ├─ wait for payment ......... skipped for prepaid appointments
       └─ score-laces (deferred) ... did the knot hold?
```

### 1. Durable steps
- **Where:** `step.run` in every function. The clearest example is `take-from-shelf` in `fetch-supply`.
- **Why:** Finished work is saved, so a failure repeats only the part that failed. When a cloth is dropped,
  only the cloth is fetched again; the polish, brush and laces stay on the bench.

### 2. Fail fast
- **Where:** `inspect-shoes` in `serve-customer` throws `NonRetriableError`. `fetch-supply` and `stock-room`
  throw `RetryAfterError`.
- **Why:** The two failures need opposite treatment. No number of retries turns a Croc into leather, so
  that run stops at once. A dropped cloth is worth retrying, and the error says exactly when: in 2 seconds.

### 3. Invoke
- **Where:** `step.invoke("refill-polish")` calls `stock-room`, and `step.invoke("polish-1")` calls `polish-pair`,
  both from `serve-customer`.
- **Why:** The visit needs the result before it can go on, but each job needs its own rules. The stock room
  has a sticky door, so it gets 10 retries and a throttle. The polishers get concurrency and priority.

### 4. Wait for event
- **Where:** `wait-for-approval` and `wait-for-payment` in `serve-customer`. The visit also uses it to wait for
  its four supplies.
- **Why:** Only a person can judge a shine. The run pauses for up to 30 minutes without holding a server
  open, and nothing is boxed until the answer arrives.

### 5. Sleep and cancel
- **Where:** `step.sleep("let-polish-dry")` in `serve-customer`. `cancelOn` is set on `serve-customer`,
  `polish-pair`, `fetch-supply` and `stock-room`.
- **Why:** Polish needs time, not a busy server. And if a customer leaves barefoot, one event stops their
  visit and any polishing, fetching or refilling still under way. `barefoot-exit` listens for Inngest's own
  cancellation event to say goodbye.

### 6. Concurrency keys
- **Where:** `concurrency: { key: sid + polisher, limit: 1 }` on `polish-pair`.
- **Why:** Sipi and Missi have one pair of hands each. The key gives each polisher their own line, and
  including the shop ID means one visitor's rush never holds up another's.

### 7. Throttling
- **Where:** `throttle: { limit: 3, period: "15s" }` on `stock-room`, keyed by shop.
- **Why:** A rush can empty the shelf for several customers at once. Throttling spaces out the trips and
  keeps the extra requests waiting instead of dropping them.

### 8. Debounce
- **Where:** `debounce: { period: "2s", timeout: "10s" }` on `extra-shine`, keyed by customer.
- **Why:** People mash buttons. Once the clicking stops for 2 seconds, all of it becomes one extra coat. The
  timeout means a determined masher still gets served.

### 9. Fan-out
- **Where:** `step.sendEvent("send-four-runners")` in `serve-customer` starts four `fetch-supply` runs.
- **Why:** The supplies don't depend on each other, so they are fetched at the same time and each can fail
  alone. Every run is one piece of fruit on the slide.

### 10. Priority
- **Where:** `priority: { run: "event.data.vip ? 120 : 0" }` on `polish-pair`.
- **Why:** Appointments (`LETSGO`) should beat people already waiting. The expression ranks them as if they
  had joined the line 120 seconds earlier. It never interrupts a polish in progress.

### 11. Batching
- **Where:** `batchEvents: { maxSize: 5, timeout: "8s" }` on `restock-shelf`, keyed by shop.
- **Why:** Every used supply sends an event, and a delivery per brush would be silly. Up to 5 used supplies,
  or 8 seconds' worth, become one delivery.

### 12. Agent Evals
- **Where:** `group.experiment("lacing-technique")` and `step.score` in `serve-customer`, plus the deferred scorer
  `score-laces`.
- **Why:** Bunny ears or loop-and-swoop? Customers are split evenly between the knots, but whether a knot
  holds is only known after a walk around the block. The scorer waits for that answer and records it
  against the experiment, even though the visit has already finished. No AI model is involved; the same
  tools would compare two prompts.

### Two design notes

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
