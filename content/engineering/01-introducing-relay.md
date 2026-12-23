---
date: "2026-12-23T17:32:37-05:00"
updated: "2026-12-23T18:02:17-05:00"
description: "Relay is an LLM gateway I’m designing to enforce team budgets. Here’s why I’d keep a dollar on hold when a reply goes missing."
tags: [relay, backend, distributed-systems, llm]
---

# [Relay] The LLM request timed out. Can we spend the last dollar?

> I know the team can afford the next request. The gateway I’m designing has to say no.

Imagine two people sharing a $10 monthly budget for an AI writing tool. They’ve already spent $9.

One of them asks the tool to summarize a paragraph. The request could cost up to $1, so the tool sets aside the last dollar and sends the request to the model provider. Two seconds go by. No answer.

A moment later, the other person asks for a shorter headline. That request would cost at most 30 cents. Should the tool let it through?

I’m designing **Relay** to make that call. It’s a gateway that sits between an application and its LLM providers to enforce each team’s monthly spending limit. I’ll build it in Go with PostgreSQL.

I got interested in managing costs while pursuing a double degree in computer science and business with a specialization in finance. My interest in fintech grew out of working in the industry. As more apps added AI, I started wondering how teams track what they spend on it. How do you account for usage when a request times out?

## One timeout, two possible bills

I haven’t started coding yet. I’m using the two-second timeout from my test plan and fictional prices that make the math easy to follow.

I’ll use a mock provider, a stand-in I control, so I can make the same request time out in two different ways.

In the first run, the provider stalls before generating a word. After the timeout, Relay asks the provider to block that attempt. The provider blocks it permanently and confirms it never ran.

In the second run, the provider finishes the summary and records a charge of 60 cents. The reply gets lost on its way back to Relay.

The headline request arrives before Relay learns what happened in either case. All it knows is that it waited two seconds for the summary and got no reply.

With access to the provider’s records, I can work out whether the headline would fit.

| What happened to the summary | Cost | Budget left | Room for the headline? |
| --- | ---: | ---: | --- |
| It never ran and can’t run later | $0.00 | $1.00 | Yes |
| It ran and the reply was lost | $0.60 | $0.40 | Yes |

Both rows say yes. So why should the gateway say no?

Suppose the model generated a slightly longer summary. In this example, the input costs 10 cents and each output token costs a penny. I’ve capped the output at 90 tokens. That’s where the $1 reservation comes from.

At 50 tokens, the summary costs 60 cents. At 80, it costs 90 cents. In that second case, approving a headline that uses the full 30 cents would bring the team’s spending to **$10.20 against a $10 limit**.

The timeout looks exactly the same.

## Why a retry can mean paying twice

I could retry the summary request with another provider. If the first provider already finished and the retry succeeds, I’ve just bought two summaries to deliver one.

An **idempotency key** lets the app tell Relay, “This is the same request I sent earlier.” When the app retries with that key, I can look up the original request and return its status without calling the provider again.

But the headline is a perfectly legitimate new request. It has its own key. Even if I get duplicate detection exactly right, I still have to decide whether those 30 cents are available.

## Why the dollar stays on hold

LiteLLM, an open-source LLM gateway, can already [reserve the estimated cost of a request](https://docs.litellm.ai/docs/proxy/budget_reservation) before calling the provider. What interests me is what happens to that reservation when the reply never arrives.

Its [v1.103.7 release notes](https://docs.litellm.ai/release_notes/v1.103.7/v1-103-7) describe a fix for requests that reached the provider and then timed out. LiteLLM had been recording zero spend even when the provider billed for the prompt. That release counts the estimated input cost against the budget.

That’s useful if I’m trying to account for a prompt that would otherwise disappear from a spending report. But the input costs 10 cents for both the 50-token and the 80-token summary. The difference between them is exactly what decides whether I can afford the headline.

For Relay, I’ve chosen to keep two numbers separate. One is how much I can prove the team spent. The other is how much I’ve set aside for work that might still appear on the bill.

After either timeout, I’d mark the attempt `UNKNOWN` and keep the full dollar on hold. I wouldn’t send the summary request again or switch providers. That leaves the team with $9 in confirmed spending, $1 on hold, and **$0 available**. I’d reject the headline request and tell the caller why.

If a billing record tied to that attempt later confirms a 60-cent charge, I can record it once and free the other 40 cents. The team can resubmit the headline request. Whoever asked for the summary is still missing an answer.

## Where this design falls short

If the provider never sends enough information, the dollar could stay on hold indefinitely.

My mock provider can block a request before it runs or tell me exactly what it charged for a specific attempt. I can’t count on a real provider to do either.

Suppose two requests timed out yesterday and I still have both holds open. This morning the provider’s invoice comes in 60 cents higher than my records. Which request should I charge? What if they came from different teams?

Relay v1 would flag the discrepancy in a report and leave both holds in place. Even an operator would need evidence tied to a specific attempt to release its hold.

## What would change my mind

A test that checks only for overspending would give perfect marks to a gateway that rejects everything.

I’ll replay the same requests in an isolated test environment. I’ll compare waiting for evidence with releasing the hold immediately, after a minute, or after ten minutes. In a separate baseline run, the mock will tell Relay at the moment of each timeout whether the request ran and what it cost.

An independent verifier will compare each team’s budget with the provider’s full bill, including charges Relay never sees.

But a rejected request never shows up on a bill. So before each run, I’ll assign every request a cost and keep it hidden from Relay.

When I count refusals, I’ll skip requests I’ve set up to time out. For each remaining refusal, the verifier will subtract the final charges for earlier requests from that team’s budget. Would this one request have fit at its assigned cost?

There’s an easy way to fool myself here. Each team’s 500 requests would cost exactly $300 if they all ran once. Each can run at most once in this test. With a $300 budget, none of the policies can overspend, even if Relay frees every hold immediately. I’ll run the same workload with $270 as well. Now those last few dollars matter.

If instant proof sharply cuts the number of affordable requests Relay turns down, I’d look at where the time goes. How long does the provider take to publish a charge, and how long does Relay take to notice it?

If Relay still turns down too many affordable requests with instant proof, I’d revisit how much I reserve up front. If neither approach helps enough, I’d ask the team whether they’d accept an occasional overrun in exchange for fewer refusals.

A timer could look safe in every run and still fail the $10 example. Say I try the 30-cent headline eleven minutes after the timeout. The ten-minute timer has freed the dollar, so the headline goes through and costs the full 30 cents. Four minutes later, the provider confirms a 90-cent charge for the summary.

The team has spent **$10.20**. If I promise them a hard $10 limit, I need a better reason to free that dollar than “it’s been ten minutes.”

---

*Engineering Design & Development · Relay, Part 1*

In [Part 2, **How two servers share the last dollar**](/writing/engineering/02-designing-the-system-architecture/), I’ll send the summary and the headline to different servers at the same time.
