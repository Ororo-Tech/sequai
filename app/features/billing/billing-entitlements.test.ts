import { describe, expect, test } from "vitest";

import {
  FREE_PLAN_ENTITLEMENTS,
  getEntitlements,
  startOfUtcMonth,
  TRIAL_MAX_SEATS,
} from "./billing-entitlements";

const now = new Date("2026-06-15T12:00:00.000Z");
const future = new Date("2026-07-15T12:00:00.000Z");
const past = new Date("2026-05-15T12:00:00.000Z");

describe("getEntitlements()", () => {
  test("given: no subscription and a trial that hasn't ended, should: give the top plan's seats, the assistant and unlimited documents", () => {
    const actual = getEntitlements({ now, trialEnd: future });

    expect(actual).toEqual({
      assistant: true,
      documentsPerMonth: null,
      isFree: false,
      maxSeats: TRIAL_MAX_SEATS,
    });
  });

  test("given: no subscription and a trial that has ended, should: be on the free plan", () => {
    expect(getEntitlements({ now, trialEnd: past })).toEqual(
      FREE_PLAN_ENTITLEMENTS,
    );
  });

  test("given: a free plan, should: have no assistant, one seat and 5 documents a month", () => {
    expect(FREE_PLAN_ENTITLEMENTS).toEqual({
      assistant: false,
      documentsPerMonth: 5,
      isFree: true,
      maxSeats: 1,
    });
  });

  test.each([
    "active",
    "attention",
  ] as const)("given: a %s subscription, should: give its plan's seats whatever the trial says", (status) => {
    const actual = getEntitlements({
      now,
      subscription: {
        currentPeriodEnd: future,
        plan: { maxSeats: 5 },
        status,
      },
      trialEnd: past,
    });

    expect(actual).toEqual({
      assistant: true,
      documentsPerMonth: null,
      isFree: false,
      maxSeats: 5,
    });
  });

  test("given: a subscription that won't renew, should: keep the plan until its period ends and then fall back to free", () => {
    const subscription = {
      plan: { maxSeats: 25 },
      status: "non_renewing" as const,
    };

    expect(
      getEntitlements({
        now,
        subscription: { ...subscription, currentPeriodEnd: future },
        trialEnd: past,
      }).maxSeats,
    ).toEqual(25);
    expect(
      getEntitlements({
        now,
        subscription: { ...subscription, currentPeriodEnd: past },
        trialEnd: past,
      }),
    ).toEqual(FREE_PLAN_ENTITLEMENTS);
  });

  test("given: a cancelled subscription, should: be on the free plan even with a trial left", () => {
    const actual = getEntitlements({
      now,
      subscription: {
        currentPeriodEnd: future,
        plan: { maxSeats: 25 },
        status: "cancelled",
      },
      trialEnd: future,
    });

    expect(actual).toEqual(FREE_PLAN_ENTITLEMENTS);
  });
});

describe("startOfUtcMonth()", () => {
  test("given: a date mid-month, should: return midnight UTC on the 1st", () => {
    expect(startOfUtcMonth(now)).toEqual(new Date("2026-06-01T00:00:00.000Z"));
  });
});
