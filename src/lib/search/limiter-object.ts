// The Durable Object class behind shared search rate limits (see limiter.ts). One per workspace.
// In memory only: nothing is written to its storage, no alarms, no timers, so it hibernates (and
// costs nothing) about 10 seconds after its last request.

import { DurableObject } from "cloudflare:workers";
import { WindowCounter, type LeaseRequest, type LeaseResult } from "./limiter";

export class SearchLimiter extends DurableObject {
  private counter = new WindowCounter();

  async lease(r: LeaseRequest): Promise<LeaseResult> {
    return this.counter.lease(r);
  }
}
