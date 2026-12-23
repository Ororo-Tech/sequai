/** biome-ignore-all lint/style/noNonNullAssertion: test code */
import { faker } from "@faker-js/faker";
import type { MiddlewareFunction, Params } from "react-router";
import { RouterContextProvider } from "react-router";

import type { LookupKey } from "~/features/billing/billing-constants";
import {
  planCatalog,
  priceLookupKeysByTierAndInterval,
} from "~/features/billing/billing-constants";
import type { SubscriptionWithPlan } from "~/features/billing/billing-factories.server";
import {
  createPopulatedBillingPlan,
  createPopulatedSubscriptionWithPlan,
  getCatalogPlan,
} from "~/features/billing/billing-factories.server";
import { upsertBillingPlanInDatabaseByLookupKey } from "~/features/billing/billing-plans-model.server";
import { upsertSubscriptionInDatabaseById } from "~/features/billing/subscriptions-model.server";
import { i18nextMiddleware } from "~/features/localization/i18next-middleware.server";
import type { OnboardingUser } from "~/features/onboarding/onboarding-helpers.server";
import { createPopulatedOrganization } from "~/features/organizations/organizations-factories.server";
import { organizationMembershipMiddleware } from "~/features/organizations/organizations-middleware.server";
import {
  addMembersToOrganizationInDatabaseById,
  deleteOrganizationFromDatabaseById,
  saveOrganizationToDatabase,
} from "~/features/organizations/organizations-model.server";
import { createPopulatedUserAccount } from "~/features/user-accounts/user-accounts-factories.server";
import {
  deleteUserAccountFromDatabaseById,
  saveUserAccountToDatabase,
} from "~/features/user-accounts/user-accounts-model.server";
import { createUserSessionCookie } from "~/features/user-authentication/auth-session.server";
import { authMiddleware } from "~/features/user-authentication/user-authentication-middleware.server";
import type { Organization, UserAccount } from "~/generated/client";
import { OrganizationMembershipRole } from "~/generated/client";
import { prisma } from "~/utils/database.server";
import type { DeepPartial } from "~/utils/types";

/**
 * A factory function for creating an onboarded user with their memberships.
 *
 * @param props - The properties of the onboarding user.
 * @returns An onboarding user.
 *
 * @example // Default user with 3 memberships
 * const user = createOnboardingUser();
 *
 * @example // Override the user's name and email
 * const customUser = createOnboardingUser({
 *   name: 'Jane Doe',
 *   email: 'jane@example.com',
 * });
 *
 * @example // Override first membership role and organization name
 * const customMembershipUser = createOnboardingUser({
 *   memberships: [
 *     {
 *       role: OrganizationMembershipRole.admin,
 *       organization: { name: 'Acme Corporation' },
 *     },
 *   ],
 * });
 *
 * @example // Provide custom subscriptions for second membership
 * const customSubUser = createOnboardingUser({
 *   memberships: [
 *     {},
 *     {
 *       organization: {
 *         subscriptions: [
 *           createPopulatedSubscriptionWithPlan({ status: 'cancelled' }),
 *         ],
 *       },
 *     },
 *   ],
 * });
 */
export const createOnboardingUser = (
  overrides: DeepPartial<OnboardingUser> = {},
): OnboardingUser => {
  // Base user account
  const baseUser = createPopulatedUserAccount();

  // Prepare up to three default memberships
  const defaultMemberships: OnboardingUser["memberships"] = Array.from({
    length: overrides.memberships?.length ?? 3,
  }).map(() => {
    const organization = createPopulatedOrganization();
    return {
      deactivatedAt: null,
      organization: {
        ...organization,
        _count: { memberships: faker.number.int({ max: 10, min: 1 }) },
        // Each org gets at least one subscription
        subscriptions: [
          createPopulatedSubscriptionWithPlan({
            organizationId: organization.id,
          }),
        ],
      },
      role: OrganizationMembershipRole.member,
    };
  });

  // Merge overrides for memberships
  type Membership = OnboardingUser["memberships"][number];
  type OrgWithSubscriptions = Membership["organization"];
  const finalMemberships: Membership[] = defaultMemberships.map(
    (base, index) => {
      const overrideM =
        (overrides.memberships?.[index] as Partial<Membership>) || {};
      const baseOrg = base.organization;
      const overrideOrg =
        (overrideM.organization as Partial<OrgWithSubscriptions>) || {};

      // Merge subscriptions array explicitly, fallback to base
      const subscriptions = overrideOrg.subscriptions ?? baseOrg.subscriptions;

      const mergedOrg: OrgWithSubscriptions = {
        ...baseOrg,
        ...overrideOrg,
        subscriptions,
      };

      return {
        deactivatedAt: overrideM.deactivatedAt ?? base.deactivatedAt,
        organization: mergedOrg,
        role: overrideM.role ?? base.role,
      };
    },
  );

  return {
    ...baseUser,
    // User-level overrides (e.g. name, email)
    ...overrides,
    memberships: finalMemberships,
  };
};

/**
 * Creates an authenticated request object with the given parameters and a
 * signed session cookie for the user.
 *
 * @param options - An object containing the url and user as well as optional
 * form data.
 * @returns A Request object with authentication cookies.
 */
export async function createAuthenticatedRequest({
  url,
  user,
  method = "POST",
  formData,
  headers,
}: {
  url: string;
  user: UserAccount;
  method?: string;
  formData?: FormData;
  headers?: Headers;
}) {
  // `Set-Cookie` value is "name=value; Path=/; ..."; a request only needs the
  // "name=value" part.
  const authCookie = (await createUserSessionCookie(user.id)).split(";")[0]!;

  // Create a new request with the auth cookie.
  const request = new Request(url, { body: formData, method });

  // Add any additional headers to the request first
  if (headers) {
    for (const [key, value] of headers.entries()) {
      request.headers.set(key, value);
    }
  }

  // Set the auth cookie, preserving any existing cookies
  const existingCookies = request.headers.get("Cookie") ?? "";
  request.headers.set(
    "Cookie",
    existingCookies ? `${existingCookies}; ${authCookie}` : authCookie,
  );

  return request;
}

export async function createUserWithTrialOrgAndAddAsMember({
  organization = createPopulatedOrganization({
    // This automatically sets the trial end to 14 days from the creation date.
    createdAt: faker.date.recent({ days: 3 }),
  }),
  user = createPopulatedUserAccount(),
  role = OrganizationMembershipRole.member as OrganizationMembershipRole,
} = {}) {
  // Save user account and organization and add user as a member.
  const [, saved] = await Promise.all([
    saveUserAccountToDatabase(user),
    saveOrganizationToDatabase(organization),
  ]);
  await addMembersToOrganizationInDatabaseById({
    id: organization.id,
    members: [user.id],
    role,
  });

  // The slug extension renames a slug another organization already has, so
  // return the one that was saved; routes look organizations up by it.
  return { organization: { ...organization, slug: saved.slug }, user };
}

/**
 * Creates a test subscription for a user and organization.
 *
 * Saves the plan for the lookup key (so it exists whatever ran before) and a
 * subscription to it, owned by the organization and bought by the user.
 *
 * @param options - An object containing the user and organization
 * @param options.user - The user account that will be set as the subscription purchaser
 * @param options.organization - The organization that will own the subscription
 * @returns The saved subscription, with its plan.
 */
export async function createTestSubscriptionForUserAndOrganization({
  user,
  organization,
  subscription = createPopulatedSubscriptionWithPlan({
    organizationId: organization.id,
  }),
  lookupKey,
}: {
  user: UserAccount;
  organization: Organization;
  subscription?: SubscriptionWithPlan;
  lookupKey?: LookupKey;
}) {
  const finalLookupKey = lookupKey ?? subscription.plan.lookupKey;
  const plan = await ensureBillingPlanExists(finalLookupKey);

  const saved = await upsertSubscriptionInDatabaseById({
    created: subscription.created,
    currentPeriodEnd: subscription.currentPeriodEnd,
    currentPeriodStart: subscription.currentPeriodStart,
    customerCode: subscription.customerCode,
    customerEmail: subscription.customerEmail,
    emailToken: subscription.emailToken,
    id: subscription.id,
    organizationId: organization.id,
    planId: plan.id,
    purchasedById: user.id,
    status: subscription.status,
  });
  return { ...saved, plan };
}

/**
 * Saves the user account and organization to the database and adds the user as
 * a member of the organization.
 *
 * @param options - Optional parameter containing the organization and user
 * objects to be saved.
 * @returns - An object containing the saved organization and user.
 */
export async function createUserWithOrgAndAddAsMember({
  organization = createPopulatedOrganization(),
  user = createPopulatedUserAccount(),
  role = OrganizationMembershipRole.member as OrganizationMembershipRole,
  subscription = createPopulatedSubscriptionWithPlan({
    organizationId: organization.id,
  }),
  lookupKey = priceLookupKeysByTierAndInterval.high.annual as LookupKey,
} = {}) {
  // Save user account and organization and add user as a member.
  const { organization: saved } = await createUserWithTrialOrgAndAddAsMember({
    // When the user subscribes, it ends the trial.
    organization: { ...organization, trialEnd: subscription.created },
    role,
    user,
  });
  // The saved slug can differ when another organization already had it.
  organization = { ...organization, slug: saved.slug };
  const savedSubscription = await createTestSubscriptionForUserAndOrganization({
    lookupKey,
    organization,
    subscription,
    user,
  });

  return { organization, subscription: savedSubscription, user };
}

/**
 * Deletes an organization and a user from the database.
 *
 * @param params - The organization and user to delete.
 * @returns  A Promise that resolves when the organization and user account
 * have been removed from the database.
 */
export async function teardownOrganizationAndMember({
  organization,
  user,
}: {
  organization: Organization;
  user: UserAccount;
}) {
  try {
    await deleteOrganizationFromDatabaseById(organization.id);
  } catch {
    // do nothing, the org was probably deleted in the test
  }
  try {
    await deleteUserAccountFromDatabaseById(user.id);
  } catch {
    // do nothing, the user was probably deleted in the test
  }
}

/**
 * Makes sure the plan for a lookup key is in the database, made like the
 * catalog says, and returns it. The plans are shared between tests, so one
 * that exists is left as it is.
 */
export async function ensureBillingPlanExists(lookupKey: string) {
  const existing = await prisma.billingPlan.findUnique({
    where: { lookupKey },
  });
  if (existing) {
    return existing;
  }
  const catalogPlan = getCatalogPlan(lookupKey);
  return await upsertBillingPlanInDatabaseByLookupKey(
    createPopulatedBillingPlan({
      amountMinor: catalogPlan.amountMajor * 100,
      lookupKey,
      maxSeats: catalogPlan.maxSeats,
    }),
  );
}

/**
 * Makes sure every plan in the catalog is in the database, so billing pages
 * and checkouts have plans to show. Run once before the tests.
 */
export async function ensureBillingPlansExist() {
  for (const { lookupKey } of planCatalog) {
    await ensureBillingPlanExists(lookupKey);
  }

  console.log("✅ Billing plans seeded successfully");
}

/**
 * Creates and initializes a {@link RouterContextProvider} for use in tests.
 *
 * This helper sets up a new router context and sequentially executes the
 * i18next middleware (as done in the root loader) followed by any additional
 * custom middlewares. It is useful for testing components or routes that depend
 * on React Router's context and middleware side effects.
 *
 * Each middleware receives an execution context object containing the router
 * context, request, route params, and the route's `unstable_pattern`. The
 * `unstable_pattern` simulates the route path pattern normally provided by
 * React Router during runtime.
 *
 * If a middleware throws a {@link Response} (for example, to simulate a redirect
 * or authentication failure), the function re-throws it so tests can assert on
 * that behavior. Any other errors are also re-thrown.
 *
 * @param middlewares - Optional array of middleware functions to execute after
 * the i18next middleware.
 * @param params - Route parameters passed to each middleware.
 * @param request - The {@link Request} object passed to each middleware.
 * @param pattern - The route's `unstable_pattern` value (e.g. `/users/:id`),
 * used to simulate the matched route path.
 * @returns A {@link RouterContextProvider} instance populated with any state or
 * mutations applied by the executed middlewares.
 */
export async function createTestContextProvider({
  middlewares = [],
  params,
  request,
  pattern,
}: {
  middlewares?: MiddlewareFunction[];
  params: Params;
  request: Request;
  pattern: string;
}) {
  const context = new RouterContextProvider();

  // i18next middleware runs in root loader, so all routes have access to the
  // i18next context.
  await i18nextMiddleware(
    { context, params, request, unstable_pattern: pattern },
    () => Promise.resolve(new Response(null, { status: 200 })),
  );

  for (const middleware of middlewares) {
    try {
      await middleware(
        { context, params, request, unstable_pattern: pattern },
        () => Promise.resolve(new Response(null, { status: 200 })),
      );
    } catch (error) {
      // If middleware throws a Response (e.g., redirect), re-throw it
      // This allows tests to catch authentication failures, redirects, etc.
      if (error instanceof Response) {
        throw error;
      }
      // For other errors, also re-throw
      throw error;
    }
  }

  return context;
}

/**
 * Creates a RouterContextProvider with authentication middleware.
 *
 * This is a convenience wrapper around createTestContextProvider that
 * pre-configures the auth middleware. Useful for testing authenticated routes
 * and components that don't require organization context.
 *
 * @param params - Route parameters to pass to middlewares.
 * @param request - Request object to pass to middlewares.
 * @param pattern - The route's `unstable_pattern` value (e.g. `/users/:id`),
 * used to simulate the matched route path.
 * @returns A RouterContextProvider instance with auth context.
 */
export async function createAuthTestContextProvider({
  params,
  request,
  pattern,
}: {
  params: Params;
  request: Request;
  pattern: string;
}) {
  return await createTestContextProvider({
    middlewares: [authMiddleware],
    params,
    pattern,
    request,
  });
}

/**
 * Creates a RouterContextProvider with authentication and organization
 * membership middlewares.
 *
 * This is a convenience wrapper around createTestContextProvider that
 * pre-configures the auth and organization membership middlewares. Useful for
 * testing organization-specific routes and components.
 *
 * @param params - Route parameters to pass to middlewares.
 * @param request - Request object to pass to middlewares.
 * @returns A RouterContextProvider instance with auth and organization
 * membership context.
 */
export async function createOrganizationMembershipTestContextProvider({
  params,
  request,
  pattern,
}: {
  params: Params;
  request: Request;
  pattern: string;
}) {
  return await createTestContextProvider({
    middlewares: [authMiddleware, organizationMembershipMiddleware],
    params,
    pattern,
    request,
  });
}
