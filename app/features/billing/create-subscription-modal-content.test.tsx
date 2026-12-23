import { faker } from "@faker-js/faker";
import { href } from "react-router";
import { describe, expect, test } from "vitest";

import { priceLookupKeysByTierAndInterval } from "./billing-constants";
import type { CreateSubscriptionModalContentProps } from "./create-subscription-modal-content";
import { CreateSubscriptionModalContent } from "./create-subscription-modal-content";
import {
  createRoutesStub,
  render,
  screen,
  userEvent,
  within,
} from "~/test/react-test-utils";
import type { Factory } from "~/utils/types";

const createProps: Factory<CreateSubscriptionModalContentProps> = ({
  currentSeats = faker.number.int({ max: 5, min: 1 }),
  planLimits = { high: 25, mid: 5 },
  prices = {},
} = {}) => ({
  currentSeats,
  planLimits,
  prices,
});

describe("CreateSubscriptionModalContent component", () => {
  test("given: default state, should: render annual plans then switch to monthly correctly", async () => {
    const user = userEvent.setup();
    const props = createProps();
    const RouterStub = createRoutesStub([
      {
        Component: () => <CreateSubscriptionModalContent {...props} />,
        path: "/",
      },
    ]);
    render(<RouterStub initialEntries={["/"]} />);

    // should render the two billing period tabs
    const annualTab = screen.getByRole("tab", { name: "Annual" });
    const monthlyTab = screen.getByRole("tab", { name: "Monthly" });
    expect(annualTab).toHaveAttribute("aria-selected", "true");
    expect(monthlyTab).toHaveAttribute("aria-selected", "false");

    // should render two "Subscribe Now" buttons for annual plans
    const annualButtons = screen.getAllByRole("button", {
      name: "Subscribe Now",
    });
    expect(annualButtons).toHaveLength(2);
    // and each should carry the correct priceId
    expect(annualButtons[0]).toHaveAttribute(
      "value",
      priceLookupKeysByTierAndInterval.mid.annual,
    );
    expect(annualButtons[1]).toHaveAttribute(
      "value",
      priceLookupKeysByTierAndInterval.high.annual,
    );

    // should render the enterprise "Contact Sales" link
    expect(screen.getByRole("link", { name: "Contact Sales" })).toHaveAttribute(
      "href",
      href("/contact-sales"),
    );

    // when switching to monthly
    await user.click(monthlyTab);

    // should update tab selection
    expect(monthlyTab).toHaveAttribute("aria-selected", "true");
    expect(annualTab).toHaveAttribute("aria-selected", "false");

    // should show the annual savings message
    expect(
      screen.getByText("Pay for 10 months and get 12 on the annual plan."),
    ).toBeInTheDocument();

    // should render two "Subscribe Now" buttons for monthly plans
    const monthlyButtons = screen.getAllByRole("button", {
      name: "Subscribe Now",
    });
    expect(monthlyButtons).toHaveLength(2);
    expect(monthlyButtons[0]).toHaveAttribute(
      "value",
      priceLookupKeysByTierAndInterval.mid.monthly,
    );
    expect(monthlyButtons[1]).toHaveAttribute(
      "value",
      priceLookupKeysByTierAndInterval.high.monthly,
    );
  });

  test("given: 6 seats in use (mid limit = 5), should: disable Team and show warning", () => {
    const props = createProps({
      currentSeats: 6,
      planLimits: { high: 25, mid: 5 },
    });
    const RouterStub = createRoutesStub([
      {
        Component: () => <CreateSubscriptionModalContent {...props} />,
        path: "/",
      },
    ]);
    render(<RouterStub initialEntries={["/"]} />);

    // the two "Subscribe Now" buttons in order: mid, high
    const subscribeButtons = screen.getAllByRole("button", {
      name: "Subscribe Now",
    });
    expect(subscribeButtons).toHaveLength(2);

    // Team (mid) button
    expect(subscribeButtons[0]).toHaveAttribute(
      "value",
      priceLookupKeysByTierAndInterval.mid.annual,
    );
    expect(subscribeButtons[0]).toBeDisabled();

    // Company (high) button
    expect(subscribeButtons[1]).toHaveAttribute(
      "value",
      priceLookupKeysByTierAndInterval.high.annual,
    );
    expect(subscribeButtons[1]).toBeEnabled();

    // warning alert appears
    const alert = screen.getByRole("alert");
    expect(
      within(alert).getByText(/why are some plans disabled\?/i),
    ).toBeVisible();
    expect(
      within(alert).getByText(
        /you currently have 6 users, and the team plan only supports 5 user\. please choose a plan that supports at least 6 seats\./i,
      ),
    ).toBeVisible();
  });

  test("given: 30 seats in use (mid=5, high=25), should: disable both plans and show combined warning", () => {
    const props = createProps({
      currentSeats: 30,
      planLimits: { high: 25, mid: 5 },
    });
    const RouterStub = createRoutesStub([
      {
        Component: () => <CreateSubscriptionModalContent {...props} />,
        path: "/",
      },
    ]);
    render(<RouterStub initialEntries={["/"]} />);

    const subscribeButtons = screen.getAllByRole("button", {
      name: "Subscribe Now",
    });
    expect(subscribeButtons).toHaveLength(2);
    expect(subscribeButtons[0]).toBeDisabled();
    expect(subscribeButtons[1]).toBeDisabled();

    const alert = screen.getByRole("alert");
    expect(
      within(alert).getByText(
        /you currently have 30 users, and the team plan only supports 5 user while the company plan only supports 25 users\. please choose a plan that supports at least 30 seats\./i,
      ),
    ).toBeVisible();
  });

  test("given: prices in naira, should: show them in naira, and a dash for a plan without a price", () => {
    const props = createProps({
      prices: {
        [priceLookupKeysByTierAndInterval.mid.annual]: {
          amount: 27_500.5,
          currency: "ngn",
        },
      },
    });
    const RouterStub = createRoutesStub([
      {
        Component: () => <CreateSubscriptionModalContent {...props} />,
        path: "/",
      },
    ]);
    render(<RouterStub initialEntries={["/"]} />);

    expect(screen.getByText("₦27,500.50")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.queryByText(/\$/)).not.toBeInTheDocument();
  });
});
