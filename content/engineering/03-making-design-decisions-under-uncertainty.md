---
date: "2026-12-23T18:33:38-05:00"
updated: "2026-12-23T18:33:38-05:00"
description: "Two LLM requests get the same HTTP status. I’d send only one to a backup provider. Here’s what I need to know first and who pays if the first provider breaks its promise."
tags: [relay, backend, distributed-systems, api-design]
---

# [Relay] Can I switch LLM providers after a 429?

> I can deliver one summary, stay within a $1 budget, and still overcharge the team by 40 cents.

A writer selects a paragraph and clicks **Summarize**. The team has a dollar left for the month. The first model provider replies `429 Too Many Requests`. A second provider is ready to take the job.

Should I send the paragraph to the second provider?

I’m designing **Relay**, a gateway that enforces a team’s budget across LLM providers. I haven’t started coding yet. My test plan has two versions of that 429. In one, I want the writer to get a summary. In the other, I’ll check the second provider’s own records to make sure it never saw the paragraph.

## A retry I had to take out

At Clearco, I once picked the wrong moment to retry a failed direct debit.

We needed to replace a bank mandate, the customer’s authorization to collect the money. My first design retried the payment as soon as the provider created the replacement. The payment failed again.

The worker logs showed why. The new mandate was still pending.

I took the immediate retry out of that flow. We already had a process for retrying payments, so I added a check there. Was the mandate active yet?

I’m asking a similar question with Relay. **What has to be true before the next call is safe?**

## Two 429s, one missing field

I’ll use two mock providers, P and Q, with fictional prices. Both charge 10 cents for the prompt and a penny per output token. The app asks for up to 90 tokens, so Relay puts the whole dollar on hold before calling P.

Imagine both replies start like this.

```http
HTTP/1.1 429 Too Many Requests
Retry-After: 30
```

Here, [HTTP 429](https://www.rfc-editor.org/rfc/rfc6585.html#section-4) tells me I’ve hit P’s rate limit. The header suggests waiting 30 seconds before trying P again. I could wait all 30 seconds and still have no idea what P will put on the bill.

For the first run, I’ll have P include a custom header I designed for the mock, `X-Provider-Evidence`. Here’s part of the JSON inside it.

```json
{
  "final": true,
  "no_work_no_charge": true,
  "amount_micro_usd": 0,
  "charge_id": null
}
```

Relay gives each call to a provider its own attempt ID. I’ll check that the full record comes from P and names the exact attempt I just sent. A promise about yesterday’s summary won’t help me today.

In the second run, I’ll remove just `no_work_no_charge`. The record still says `final: true` and shows zero dollars.

I’d reject that record as incomplete. Under my mock’s rules, P has to say explicitly that it did no work and won’t bill us later.

## When Relay switches and when it stops

I could [configure LiteLLM](https://docs.litellm.ai/docs/proxy/reliability) to try another model after a rate limit error. That gives the writer another chance at a summary. If I switch on every 429 and P bills us later, we could pay twice. If I always stop, the writer gets nothing even when P guarantees it did no work.

In Relay, only the worker that called P can switch. It must act on P’s reply within ten seconds of claiming the job. Assume Q is available, the team can afford it, and Relay can claim Q’s reservation in time.

| Evidence from P | Relay’s decision | Result for the writer |
| --- | --- | --- |
| Final guarantee of no work and no charge | Move the hold to Q and call it once | A summary if Q succeeds |
| Same record, guarantee missing | Mark P’s attempt `UNKNOWN` and keep the $1 hold | No summary, but a way to check the status |

The app can retry too. The [OpenAI Go SDK I’ll test](https://github.com/openai/openai-go/blob/v4.15.0/README.md#retries) retries a 429 twice by default. If I pass P’s status straight through, one click could send three HTTP requests to Relay.

The app uses the same **idempotency key** each time so Relay recognizes the job. When I can’t tell what P did, I’ll return `422 outcome_unknown` with a status URL. I chose 422 because this SDK won’t retry it by default. I’ll check for one POST to Relay and none to Q.

That’s why I need Q’s log of incoming requests. If Q receives the paragraph and rejects it without charging a cent, my test still has to fail.

Suppose P supplies the missing guarantee a minute later. I’ll release the dollar. **Should Relay call Q now?**

I wouldn’t. The writer might already have written the summary by hand. Checking the bill shouldn’t start a new job in the background. Once Relay confirms the release, the app can offer to try again with a new key.

## How much does the backup cost?

For a separate test, I’ll double Q’s output price to two cents per token. This time P’s guarantee arrives with the 429. Releasing P’s dollar leaves the team with $1.50.

A 50-token summary from Q would cost $1.10. I’d still turn it down. Q is allowed to write 90 tokens, which could cost the team $1.90 including the prompt.

| Available after releasing P’s hold | What I expect |
| --- | --- |
| $1.50 | No call to Q. All $1.50 stays available. |
| $1.90 | Reserve $1.90. If Q returns 50 tokens, charge $1.10 and free 80 cents. |

In the $1.90 case, only 90 cents are available while P holds a dollar. A second writer can’t reserve $1 for another summary. If I release P’s hold in a separate transaction, that writer could grab the dollar before I reserve Q’s $1.90.

I’ll make both changes in one PostgreSQL transaction. At the switch, the second writer sees either 90 cents available or zero.

## The bill that adds up perfectly

Back to the original prices and the team’s last dollar. P guarantees it did nothing. Q writes a 50-token summary for 60 cents. The writer gets the answer.

Relay will keep checking P’s records for 24 hours after releasing the hold. During that window, I’ll have P publish a 40-cent charge for the same attempt, even though I’ve told the mock never to run it.

The providers’ charges add up to $1. If I debit the team for every charge I can verify, my budget check passes. Even a check that compares the team’s spending with the providers’ bills passes.

**The bug shows up on the next request.** An editor requests a headline through Q with a 20-token limit. Including the prompt, that’s at most 30 cents. Relay says there’s no money left.

I’ll keep the team’s debit at 60 cents and record P’s 40 cents as a dispute. I’ll suspend new requests to P for this team and raise one alert. If P sends the same charge again, I expect one dispute and one alert in total. Even if Q uses all 20 tokens, the team has 10 cents left.

## When I would stop trusting a provider

I can test how Relay handles a broken promise. My mock can’t tell me how often real providers break one.

OpenAI’s [Flex guide](https://developers.openai.com/api/docs/guides/flex-processing#resource-unavailable-errors) says `429 flex_unavailable` means capacity ran out and the attempt is free. Relay v1 also requires proof that the work never started.

For summaries from a real provider, I’d consider accepting the billing guarantee alone. I can discard a duplicate draft. If the job were sending an email, the recipient could get two copies even if I paid for just one.

If the provider never confirms what it charged, ten ambiguous 429s could tie up a team’s entire $10 monthly budget in $1 holds. The actual bill could be zero.

If P broke its promise to several teams, I’d reconsider suspending it one team at a time. I could keep P available for new work but treat its 429s as unresolved for everyone. Some writers would lose their backup. I wouldn’t risk another team’s last dollar on a promise P kept breaking.

---

*Engineering Design & Development · Relay, Part 3 · Making Design Decisions Under Uncertainty*

Previously in [Part 2](/writing/engineering/02-designing-the-system-architecture/), I walked through how two servers share the last dollar.

Next, I’ll turn the two timeouts from [Part 1](/writing/engineering/01-introducing-relay/) into tests. Both will look identical to Relay. Only one will show up on the bill.
