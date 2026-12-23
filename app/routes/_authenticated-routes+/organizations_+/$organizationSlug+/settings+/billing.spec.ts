/** biome-ignore-all lint/style/noNonNullAssertion: test code */

import { describe, expect, onTestFinished, test } from "vitest";

import { action } from "./billing";
import {
  CANCEL_SUBSCRIPTION_INTENT,
  MANAGE_PAYMENT_METHOD_INTENT,
  OPEN_CHECKOUT_SESSION_INTENT,
  priceLookupKeysByTierAndInterval,
  RESUME_SUBSCRIPTION_INTENT,
  SWITCH_SUBSCRIPTION_INTENT,
  UPDATE_BILLING_EMAIL_INTENT,
} from "~/features/billing/billing-constants";
import {
  createPopulatedSubscriptionWithPlan,
  getRandomLookupKey,
} from "~/features/billing/billing-factories.server";
import { retrieveSubscriptionFromDatabaseById } from "~/features/billing/subscriptions-model.server";
import { createPopulatedOrganization } from "~/features/organizations/organizations-factories.server";
import { addMembersToOrganizationInDatabaseById } from "~/features/organizations/organizations-model.server";
import { createPopulatedUserAccount } from "~/features/user-accounts/user-accounts-factories.server";
import {
  deleteUserAccountFromDatabaseById,
  saveUserAccountToDatabase,
} from "~/features/user-accounts/user-accounts-model.server";
import type { Organization, UserAccount } from "~/generated/client";
import { OrganizationMembershipRole } from "~/generated/client";
import { auth0Handlers } from "~/test/mocks/handlers/auth0";
import { cloudinaryHandlers } from "~/test/mocks/handlers/cloudinary";
import { paystackHandlers } from "~/test/mocks/handlers/paystack";
import { setupMockServerLifecycle } from "~/test/msw-test-utils";
import {
  setupUserWithOrgAndAddAsMember,
  setupUserWithTrialOrgAndAddAsMember,
} from "~/test/server-test-utils";
import {
  createAuthenticatedRequest,
  createOrganizationMembershipTestContextProvider,
} from "~/test/test-utils";
import { prisma } from "~/utils/database.server";
import type { DataWithResponseInit } from "~/utils/http-responses.server";
import {
  badRequest,
  conflict,
  forbidden,
  notFound,
} from "~/utils/http-responses.server";
import { toFormData } from "~/utils/to-form-data";

const createUrl = (organizationSlug: string) =>
  `http://localhost:3000/organizations/${organizationSlug}/settings/billing`;

const pattern = "/organizations/:organizationSlug/settings/billing";

async function sendAuthenticatedRequest({
  formData,
  organizationSlug,
  user,
}: {
  formData: FormData;
  organizationSlug: Organization["slug"];
  user: UserAccount;
}) {
  const request = await createAuthenticatedRequest({
    formData,
    method: "POST",
    url: createUrl(organizationSlug),
    user,
  });
  const params = { organizationSlug };

  return await action({
    context: await createOrganizationMembershipTestContextProvider({
      params,
      pattern,
      request,
    }),
    params,
    request,
    unstable_pattern: pattern,
  });
}

const server = setupMockServerLifecycle(
  ...auth0Handlers,
  ...cloudinaryHandlers,
  ...paystackHandlers,
);

/** Records the requests the mock Paystack answers whose path matches. */
function listenForPaystackRequests(path: string | RegExp) {
  const calls: string[] = [];
  const listener = ({ request }: { request: Request }) => {
    const { pathname } = new URL(request.url);
    if (typeof path === "string" ? pathname === path : path.test(pathname)) {
      calls.push(pathname);
    }
  };
  server.events.on("response:mocked", listener);
  onTestFinished(() => {
    server.events.removeListener("response:mocked", listener);
  });
  return calls;
}

describe("/organizations/:organizationSlug/settings/billing route action", () => {
  test("given: an unauthenticated request, should: throw a redirect to the login page", async () => {
    expect.assertions(2);

    const organization = createPopulatedOrganization();
    const request = new Request(createUrl(organization.slug), {
      body: toFormData({}),
      method: "POST",
    });
    const params = { organizationSlug: organization.slug };

    try {
      await action({
        context: await createOrganizationMembershipTestContextProvider({
          params,
          pattern,
          request,
        }),
        params,
        request,
        unstable_pattern: pattern,
      });
    } catch (error) {
      if (error instanceof Response) {
        expect(error.status).toEqual(302);
        expect(error.headers.get("Location")).toEqual(
          `/login?redirectTo=%2Forganizations%2F${organization.slug}%2Fsettings%2Fbilling`,
        );
      }
    }
  });

  test("given: a user who is not a member of the organization, should: throw a 404", async () => {
    expect.assertions(1);
    // Create a user with an organization.
    const { user } = await setupUserWithOrgAndAddAsMember();
    // Creates a user and another organization.
    const { organization } = await setupUserWithOrgAndAddAsMember();

    try {
      await sendAuthenticatedRequest({
        formData: toFormData({}),
        organizationSlug: organization.slug,
        user,
      });
    } catch (error) {
      const expected = notFound();

      expect(error).toEqual(expected);
    }
  });

  describe(`${CANCEL_SUBSCRIPTION_INTENT} intent`, () => {
    const intent = CANCEL_SUBSCRIPTION_INTENT;

    test("given: a valid request from a member, should: return a 403", async () => {
      const { user, organization } = await setupUserWithOrgAndAddAsMember({
        role: OrganizationMembershipRole.member,
      });

      const actual = (await sendAuthenticatedRequest({
        formData: toFormData({ intent }),
        organizationSlug: organization.slug,
        user,
      })) as DataWithResponseInit<object>;
      const expected = forbidden();

      expect(actual.init?.status).toEqual(expected.init?.status);
    });

    test.each([
      OrganizationMembershipRole.admin,
      OrganizationMembershipRole.owner,
    ])("given: a valid request from a %s, should: stop the subscription renewing on Paystack and keep it until the period ends", async (role) => {
      const disableCalls = listenForPaystackRequests("/subscription/disable");
      const { user, organization, subscription } =
        await setupUserWithOrgAndAddAsMember({ role });

      const actual = (await sendAuthenticatedRequest({
        formData: toFormData({ intent }),
        organizationSlug: organization.slug,
        user,
      })) as DataWithResponseInit<object>;

      expect(actual.data).toEqual({});
      expect(disableCalls).toHaveLength(1);
      const updated = await retrieveSubscriptionFromDatabaseById(
        subscription.id,
      );
      expect(updated?.status).toEqual("non_renewing");
    });

    test("given: an organization without a subscription, should: throw", async () => {
      const { user, organization } = await setupUserWithTrialOrgAndAddAsMember({
        role: OrganizationMembershipRole.owner,
      });

      await expect(
        sendAuthenticatedRequest({
          formData: toFormData({ intent }),
          organizationSlug: organization.slug,
          user,
        }),
      ).rejects.toThrow("Organization has no active subscription");
    });
  });

  describe(`${OPEN_CHECKOUT_SESSION_INTENT} intent`, () => {
    const intent = OPEN_CHECKOUT_SESSION_INTENT;

    test("given: a valid request from a member, should: return a 403", async () => {
      const { user, organization } = await setupUserWithTrialOrgAndAddAsMember({
        role: OrganizationMembershipRole.member,
      });

      const actual = (await sendAuthenticatedRequest({
        formData: toFormData({ intent, lookupKey: getRandomLookupKey() }),
        organizationSlug: organization.slug,
        user,
      })) as DataWithResponseInit<object>;
      const expected = forbidden();

      expect(actual.init?.status).toEqual(expected.init?.status);
    });

    test.each([
      OrganizationMembershipRole.admin,
      OrganizationMembershipRole.owner,
    ])("given: a valid request from a %s, should: return a 302 to the Paystack checkout and remember the payment", async (role) => {
      const initializeCalls = listenForPaystackRequests(
        "/transaction/initialize",
      );
      const { user, organization } = await setupUserWithTrialOrgAndAddAsMember({
        role,
      });

      const response = (await sendAuthenticatedRequest({
        formData: toFormData({ intent, lookupKey: getRandomLookupKey() }),
        organizationSlug: organization.slug,
        user,
      })) as Response;

      expect(response.status).toEqual(302);
      expect(response.headers.get("Location")).toMatch(
        /^https:\/\/checkout\.paystack\.com\/sub_[\dA-Za-z]+$/,
      );
      expect(initializeCalls).toHaveLength(1);
      const checkouts = await prisma.subscriptionCheckout.findMany({
        where: { organizationId: organization.id },
      });
      expect(checkouts).toHaveLength(1);
      expect(checkouts[0]).toMatchObject({
        completedAt: null,
        purchasedById: user.id,
      });
    });

    test.each([
      OrganizationMembershipRole.admin,
      OrganizationMembershipRole.owner,
    ])("given: a valid request from a %s, but their organization has too many members for the chosen plan, should: return a 409", async (role) => {
      const initializeCalls = listenForPaystackRequests(
        "/transaction/initialize",
      );
      const { user, organization } = await setupUserWithTrialOrgAndAddAsMember({
        role,
      });
      // The Team plan allows 5 members; fill the organization past that.
      const otherUsers = Array.from({ length: 5 }, () =>
        createPopulatedUserAccount(),
      );
      for (const otherUser of otherUsers) {
        await saveUserAccountToDatabase(otherUser);
      }
      await addMembersToOrganizationInDatabaseById({
        id: organization.id,
        members: otherUsers.map(({ id }) => id),
      });
      onTestFinished(async () => {
        for (const otherUser of otherUsers) {
          await deleteUserAccountFromDatabaseById(otherUser.id);
        }
      });

      const actual = (await sendAuthenticatedRequest({
        formData: toFormData({
          intent,
          lookupKey: priceLookupKeysByTierAndInterval.mid.monthly,
        }),
        organizationSlug: organization.slug,
        user,
      })) as DataWithResponseInit<{ message: string }>;
      const expected = conflict();

      expect(actual).toEqual(expected);
      expect(initializeCalls).toHaveLength(0);
    });

    test.each([
      OrganizationMembershipRole.admin,
      OrganizationMembershipRole.owner,
    ])("given: a valid request from a %s, but their organization already has a subscription, should: return a 409", async (role) => {
      const initializeCalls = listenForPaystackRequests(
        "/transaction/initialize",
      );
      const { user, organization } = await setupUserWithOrgAndAddAsMember({
        role,
      });

      const actual = (await sendAuthenticatedRequest({
        formData: toFormData({
          intent,
          lookupKey: priceLookupKeysByTierAndInterval.mid.monthly,
        }),
        organizationSlug: organization.slug,
        user,
      })) as DataWithResponseInit<{ message: string }>;
      const expected = conflict();

      expect(actual).toEqual(expected);
      expect(initializeCalls).toHaveLength(0);
    });

    test("given: an organization whose subscription was cancelled, should: let them subscribe again", async () => {
      const { user, organization } = await setupUserWithOrgAndAddAsMember({
        role: OrganizationMembershipRole.owner,
        subscription: createPopulatedSubscriptionWithPlan({
          status: "cancelled",
        }),
      });

      const response = (await sendAuthenticatedRequest({
        formData: toFormData({
          intent,
          lookupKey: priceLookupKeysByTierAndInterval.mid.monthly,
        }),
        organizationSlug: organization.slug,
        user,
      })) as Response;

      expect(response.status).toEqual(302);
    });
  });

  describe(`${RESUME_SUBSCRIPTION_INTENT} intent`, () => {
    const intent = RESUME_SUBSCRIPTION_INTENT;

    test("given: a valid request from a member, should: return a 403", async () => {
      const { user, organization } = await setupUserWithOrgAndAddAsMember({
        role: OrganizationMembershipRole.member,
      });

      const actual = (await sendAuthenticatedRequest({
        formData: toFormData({ intent }),
        organizationSlug: organization.slug,
        user,
      })) as DataWithResponseInit<object>;
      const expected = forbidden();

      expect(actual.init?.status).toEqual(expected.init?.status);
    });

    test.each([
      OrganizationMembershipRole.admin,
      OrganizationMembershipRole.owner,
    ])("given: a valid request from a %s and a subscription that won't renew, should: turn renewal back on in Paystack and in the database", async (role) => {
      const enableCalls = listenForPaystackRequests("/subscription/enable");
      const { user, organization, subscription } =
        await setupUserWithOrgAndAddAsMember({
          role,
          subscription: createPopulatedSubscriptionWithPlan({
            status: "non_renewing",
          }),
        });

      const response = (await sendAuthenticatedRequest({
        formData: toFormData({ intent }),
        organizationSlug: organization.slug,
        user,
      })) as DataWithResponseInit<object>;

      expect(response.data).toEqual({});
      expect(enableCalls).toHaveLength(1);
      const updated = await retrieveSubscriptionFromDatabaseById(
        subscription.id,
      );
      expect(updated?.status).toEqual("active");
    });

    test("given: a subscription that already renews, should: return a 200 without calling Paystack", async () => {
      const enableCalls = listenForPaystackRequests("/subscription/enable");
      const { user, organization } = await setupUserWithOrgAndAddAsMember({
        role: OrganizationMembershipRole.owner,
      });

      const response = (await sendAuthenticatedRequest({
        formData: toFormData({ intent }),
        organizationSlug: organization.slug,
        user,
      })) as DataWithResponseInit<object>;

      expect(response.data).toEqual({});
      expect(enableCalls).toHaveLength(0);
    });
  });

  describe(`${SWITCH_SUBSCRIPTION_INTENT} intent`, () => {
    const intent = SWITCH_SUBSCRIPTION_INTENT;

    test("given: a valid request from a member, should: return a 403", async () => {
      const { user, organization } = await setupUserWithOrgAndAddAsMember({
        role: OrganizationMembershipRole.member,
      });

      const actual = (await sendAuthenticatedRequest({
        formData: toFormData({ intent, lookupKey: getRandomLookupKey() }),
        organizationSlug: organization.slug,
        user,
      })) as DataWithResponseInit<object>;
      const expected = forbidden();

      expect(actual.init?.status).toEqual(expected.init?.status);
    });

    test.each([
      {
        data: {},
        expected: badRequest({
          result: {
            error: {
              fieldErrors: {
                lookupKey: [
                  "Invalid input: expected string, received undefined",
                ],
              },
            },
          },
        }),
      },
    ])("given: invalid data $data, should: return validation errors", async ({
      data,
      expected,
    }) => {
      const { user, organization } = await setupUserWithOrgAndAddAsMember({
        role: OrganizationMembershipRole.admin,
      });

      const actual = (await sendAuthenticatedRequest({
        formData: toFormData({ intent, ...data }),
        organizationSlug: organization.slug,
        user,
      })) as DataWithResponseInit<object>;

      expect(actual).toMatchObject(expected);
    });

    test("given: an invalid lookup key, should: return a bad request", async () => {
      const { user, organization } = await setupUserWithOrgAndAddAsMember({
        role: OrganizationMembershipRole.admin,
      });

      const response = (await sendAuthenticatedRequest({
        formData: toFormData({
          intent,
          lookupKey: "invalid_lookup_key",
        }),
        organizationSlug: organization.slug,
        user,
      })) as DataWithResponseInit<object>;

      expect(response.init?.status).toEqual(400);
      expect(response.data).toEqual({ message: "Plan not found" });
    });

    test.each([
      OrganizationMembershipRole.admin,
      OrganizationMembershipRole.owner,
    ])("given: a valid request from a %s, should: return a 302 to the Paystack checkout for the new plan and remember which subscription it replaces", async (role) => {
      const { user, organization, subscription } =
        await setupUserWithOrgAndAddAsMember({
          lookupKey: priceLookupKeysByTierAndInterval.mid.monthly,
          role,
        });

      const response = (await sendAuthenticatedRequest({
        formData: toFormData({
          intent,
          lookupKey: priceLookupKeysByTierAndInterval.high.monthly,
        }),
        organizationSlug: organization.slug,
        user,
      })) as Response;

      expect(response.status).toEqual(302);
      expect(response.headers.get("Location")).toMatch(
        /^https:\/\/checkout\.paystack\.com\/sub_[\dA-Za-z]+$/,
      );
      const checkout = await prisma.subscriptionCheckout.findFirstOrThrow({
        where: { organizationId: organization.id },
      });
      expect(checkout.replacesSubscriptionId).toEqual(subscription.id);
    });

    test("given: the plan they're already on, should: return a 409", async () => {
      const { user, organization } = await setupUserWithOrgAndAddAsMember({
        lookupKey: priceLookupKeysByTierAndInterval.mid.monthly,
        role: OrganizationMembershipRole.owner,
      });

      const response = (await sendAuthenticatedRequest({
        formData: toFormData({
          intent,
          lookupKey: priceLookupKeysByTierAndInterval.mid.monthly,
        }),
        organizationSlug: organization.slug,
        user,
      })) as DataWithResponseInit<object>;

      expect(response).toEqual(conflict());
    });
  });

  describe(`${UPDATE_BILLING_EMAIL_INTENT} intent`, () => {
    const intent = UPDATE_BILLING_EMAIL_INTENT;

    test("given: a valid request from a member, should: return a 403", async () => {
      const { user, organization } = await setupUserWithOrgAndAddAsMember({
        role: OrganizationMembershipRole.member,
      });

      const actual = (await sendAuthenticatedRequest({
        formData: toFormData({ billingEmail: "new@example.com", intent }),
        organizationSlug: organization.slug,
        user,
      })) as DataWithResponseInit<object>;
      const expected = forbidden();

      expect(actual.init?.status).toEqual(expected.init?.status);
    });

    test.each([
      {
        data: {},
        expected: badRequest({
          result: {
            error: {
              fieldErrors: {
                billingEmail: [
                  "billing:billingPage.updateBillingEmailModal.emailInvalid",
                ],
              },
            },
          },
        }),
      },
      {
        data: { billingEmail: "not-an-email" },
        expected: badRequest({
          result: {
            error: {
              fieldErrors: {
                billingEmail: [
                  "billing:billingPage.updateBillingEmailModal.emailInvalid",
                ],
              },
            },
          },
        }),
      },
    ])("given: invalid data $data, should: return validation errors", async ({
      data,
      expected,
    }) => {
      const { user, organization } = await setupUserWithOrgAndAddAsMember({
        role: OrganizationMembershipRole.admin,
      });

      const actual = (await sendAuthenticatedRequest({
        formData: toFormData({ intent, ...data }),
        organizationSlug: organization.slug,
        user,
      })) as DataWithResponseInit<object>;

      expect(actual).toMatchObject(expected);
    });

    test.each([
      OrganizationMembershipRole.admin,
      OrganizationMembershipRole.owner,
    ])("given: a valid request from a %s with a new email, should: update the billing email and return a 200", async (role) => {
      const { user, organization } = await setupUserWithOrgAndAddAsMember({
        organization: createPopulatedOrganization({
          billingEmail: "old@example.com",
        }),
        role,
      });

      const response = (await sendAuthenticatedRequest({
        formData: toFormData({
          billingEmail: "new@example.com",
          intent,
        }),
        organizationSlug: organization.slug,
        user,
      })) as DataWithResponseInit<object>;

      expect(response.data).toEqual({});
      const updated = await prisma.organization.findUniqueOrThrow({
        where: { id: organization.id },
      });
      expect(updated.billingEmail).toEqual("new@example.com");
    });
  });

  describe(`${MANAGE_PAYMENT_METHOD_INTENT} intent`, () => {
    const intent = MANAGE_PAYMENT_METHOD_INTENT;

    test("given: a valid request from a member, should: return a 403", async () => {
      const { user, organization } = await setupUserWithOrgAndAddAsMember({
        role: OrganizationMembershipRole.member,
      });

      const actual = (await sendAuthenticatedRequest({
        formData: toFormData({ intent }),
        organizationSlug: organization.slug,
        user,
      })) as DataWithResponseInit<object>;
      const expected = forbidden();

      expect(actual.init?.status).toEqual(expected.init?.status);
    });

    test.each([
      OrganizationMembershipRole.admin,
      OrganizationMembershipRole.owner,
    ])("given: a valid request from a %s, should: return a 302 and redirect to the Paystack page for changing the card", async (role) => {
      const { user, organization, subscription } =
        await setupUserWithOrgAndAddAsMember({ role });

      const response = (await sendAuthenticatedRequest({
        formData: toFormData({ intent }),
        organizationSlug: organization.slug,
        user,
      })) as Response;

      expect(response.status).toEqual(302);
      expect(response.headers.get("Location")).toEqual(
        `https://paystack.com/manage/${subscription.id}`,
      );
    });
  });
});
