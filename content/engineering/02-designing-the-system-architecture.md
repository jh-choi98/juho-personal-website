---
date: "2026-12-23T18:02:17-05:00"
updated: "2026-12-23T18:33:38-05:00"
description: "I’m designing Relay so two servers can share an LLM budget without reserving the same dollar twice. Which request goes first can change what the team gets for its money."
tags: [relay, backend, distributed-systems, postgresql]
---

# [Relay] How two servers share the last dollar

> I can fit a 60-cent summary and a 30-cent headline into a dollar. If the headline goes first, the summary might never run.

Imagine a team using an AI writing tool. They’ve spent $9 of their $10 monthly budget. A writer asks for a summary just as an editor asks for a shorter headline.

I’m designing **Relay**, a gateway that checks the team’s budget before calling a model provider. I haven’t started coding yet.

I’ll use mock providers and fictional prices. Each prompt costs 10 cents, plus a penny per output token. Relay knows the limits up front, but not when the model will stop.

| Request | Maximum cost | Cost if it runs |
| --- | ---: | ---: |
| Summary | 90 tokens · $1.00 | 50 tokens · $0.60 |
| Headline | 20 tokens · $0.30 | 20 tokens · $0.30 |

## Where the two requests meet

I’ll run two copies of the same Go server in Docker Compose. I can send the summary to A and the headline to B, then stop A and see what B can recover.

![Both Relay servers share PostgreSQL and can call either mock provider. A verifier checks the ledger against private billing records.](/images/relay/02-relay-architecture.png)

Before sending a request, I want to put its maximum cost on hold. Suppose A checks the balance and sees $1. Before A records the hold, B also sees $1. Both checks pass. I’ve just promised up to $1.30.

A lock in my Go code could protect that dollar within one process. A and B would each have their own lock.

I could use a [Redis script](https://redis.io/docs/latest/develop/programmability/eval-intro/) to check and reserve funds in one operation. I’d still want a history of each request in PostgreSQL. If A updates a shared counter in Redis and dies before recording the request in PostgreSQL, how does B find out whose dollar it is?

For v1, I’ll update the balance and record who reserved the money in one PostgreSQL transaction. That means a team’s reservations take turns on one row. If the database goes down, neither server can approve new work.

## How long to hold the lock

Here’s my pseudocode for a new request. I’ve left out the per-provider limits.

```text
begin transaction
  register the request key for this team
  lock the team’s monthly budget row
  available = limit − spent − held
  if the maximum cost exceeds available
    roll back and refuse the request
  record the hold and increase the held total
commit
```

Suppose A gets the [row lock](https://www.postgresql.org/docs/current/explicit-locking.html#LOCKING-ROWS) first. B’s `SELECT … FOR UPDATE` waits. Under PostgreSQL’s default [READ COMMITTED](https://www.postgresql.org/docs/current/transaction-iso.html#XACT-READ-COMMITTED) isolation, B locks the updated row when A commits. B sees $0 available and refuses the headline, even if A hasn’t contacted the provider yet.

**A has let go of the lock. It still has a hold on the dollar.**

I could keep the transaction open until the model replies. That would make every new reservation on that budget wait. Worse, if the provider charged for the summary and A crashed before committing, PostgreSQL would roll back the reservation. The charge would stand.

## What a retry finds on the other server

Imagine the writer’s connection drops and the app retries the summary through B. There’s still $0 available. If B checks the budget first, it’ll tell the writer they can’t afford the summary they’ve already reserved.

That’s why the request key comes first. The app gives each operation an idempotency key, and PostgreSQL allows one request per team and key. For a matching retry, B can report that the summary is in progress or return the answer A already saved. Neither takes another dollar.

The headline has its own key. When B refuses it, the transaction rolls back, key and all. The app can try again later.

## Same two requests, different order

In both cases, the app resubmits the rejected request once the first one finishes.

**Summary first.** A holds $1. The provider returns the summary and a 60-cent charge. A saves the answer and records the charge in one transaction, freeing 40 cents. Now the 30-cent headline fits. The team gets both answers and has 10 cents left.

**Headline first.** B holds 30 cents and spends all of it. The remaining 70 cents would cover the 50 tokens I’ve picked for the summary. But the app asked for up to 90, so A has to turn it down.

I can keep the two servers from promising the same dollar twice. I can’t promise the order that gets the most work done.

## What survives a crash

If A crashes after reserving the dollar, how can B tell whether it’s safe to give it back?

I could reserve the dollar and give A permission to send in one transaction. A crash right after approval could then tie up the dollar indefinitely. That’s why I’m using a second transaction for A to claim the reservation. Until that claim commits, B knows the request can’t have gone out.

A has five seconds to claim the reservation. After that, either server can cancel it. Both operations lock the same row and check its state and the database clock. Only one can win.

A claim records a unique attempt ID and starts a ten-second lease. Before sending, A must confirm the commit and check that enough time remains for the call.

| Where A stops | What B can safely do |
| --- | --- |
| Just before the claim commits | Once the unclaimed reservation expires, free the dollar. A later retry can ask for it again. |
| Just after the claim commits | When the lease expires, mark the attempt `UNKNOWN` (it may have run) and keep the dollar on hold. |

In both tests, I’ll stop A before it sends a byte. Once the claim commits, B can’t tell this crash from one where the provider charged 60 cents and A died before saving the reply. B can’t risk sending the request again.

What if B looks up the attempt ID and the provider has no record of it? A’s request could still be on its way.

B can ask the mock provider to block that attempt permanently if execution hasn’t started. A confirmed block frees the dollar. A verified charge settles the cost. A real provider might offer neither, leaving the dollar on hold indefinitely.

An independent verifier will compare Relay’s ledger with the mock providers’ private records. If a blocked attempt runs, the test fails. In a separate test, I’ll have the mock bill 40 cents for work it blocked. Relay should record a dispute and leave the team’s balance alone.

## Why nine approvals would fail my test

I’ll give the team $10 and cap its holds with one provider at $10. I’ll send 100 concurrent requests with distinct keys across both servers and keep each $1 hold open. I expect exactly ten approvals in each of 20 runs. Eleven would break the budget. Nine would leave a dollar unused.

If requests pile up, I’d check whether they’re waiting for a database connection or the budget row. If it’s the row, I’d look for work I can move outside the lock.

I could avoid that shared lock by giving each server a fixed $5 share. Suppose A gets 96 requests and B gets four. A approves five and B approves four. The tenth dollar sits on B while A turns down 91 requests.

What about the 60-cent summary Relay refused with 70 cents left? In a separate experiment, I’ll assign each request a cost and hide it from Relay. In runs without timeouts, I’ll count how often a rejected request would have fit after earlier charges.

If that’s common, I’d reconsider the 90-token limit. The app could ask, “Try a shorter summary, up to 60 tokens?” Relay can reserve the full 70 cents. The writer gets to decide whether to risk a summary that ends mid-sentence.

---

*Engineering Design & Development · Relay, Part 2 · Designing the System Architecture*

Previously in [Part 1](/writing/engineering/01-introducing-relay/), I looked at what a timeout tells us about the bill.

In [Part 3, **Can I switch LLM providers after a 429?**](/writing/engineering/03-making-design-decisions-under-uncertainty/), I’ll look at two requests that get the same error and explain why I’d send only one to a backup provider.
