import { config } from "dotenv";

import { priceLookupKeysByTierAndInterval } from "../app/features/billing/billing-constants";
import { createPopulatedOrganization } from "../app/features/organizations/organizations-factories.server";
import { addMembersToOrganizationInDatabaseById } from "../app/features/organizations/organizations-model.server";
import { createPopulatedUserAccount } from "../app/features/user-accounts/user-accounts-factories.server";
import { saveUserAccountToDatabase } from "../app/features/user-accounts/user-accounts-model.server";
import {
  createUserWithOrgAndAddAsMember,
  createUserWithTrialOrgAndAddAsMember,
  ensureBillingPlansExist,
} from "../app/test/test-utils";
import { prisma } from "../app/utils/database.server";
import { OrganizationMembershipRole } from "~/generated/client";

// Load environment variables from .env file
config();

async function seed() {
  console.log("🌱 Seeding...");
  console.time("🌱 Database has been seeded");

  // 1. Ensure the billing plans exist
  console.time("💳 Created billing plans");
  await ensureBillingPlansExist();
  console.timeEnd("💳 Created billing plans");

  // 2. Create demo organizations with owners
  const demoOrgs = [
    {
      // No subscription and a trial that ended: the free plan.
      lookupKey: undefined,
      organization: createPopulatedOrganization({
        name: "Free Shop",
        trialEnd: new Date(Date.now() - 24 * 60 * 60 * 1000),
      }),
      seats: 1,
      tier: "Free",
      user: createPopulatedUserAccount({
        email: "free@example.com",
        name: "Free User",
      }),
    },
    {
      lookupKey: priceLookupKeysByTierAndInterval.mid.annual,
      organization: createPopulatedOrganization({ name: "Team Co" }),
      seats: 5,
      tier: "Team",
      user: createPopulatedUserAccount({
        email: "team@example.com",
        name: "Team User",
      }),
    },
    {
      lookupKey: priceLookupKeysByTierAndInterval.high.monthly,
      organization: createPopulatedOrganization({ name: "Company Ltd" }),
      seats: 25,
      tier: "Company",
      user: createPopulatedUserAccount({
        email: "company@example.com",
        name: "Company User",
      }),
    },
    {
      lookupKey: priceLookupKeysByTierAndInterval.high.monthly,
      organization: createPopulatedOrganization({
        name: "Orololuwa",
        imageUrl:
          "https://iwvduhvsxhjpxapdochp.supabase.co/storage/v1/object/public/app-images/organization-logos/uyztdp5v8a8gowxfxlbrciys.jpg",
        slug: "ororo",
      }),
      seats: 100,
      tier: "Enterprise",
      user: createPopulatedUserAccount({
        email: "emmybest.ea@gmail.com",
        name: "Emmanuel Awolusi",
        imageUrl:
          "https://res.cloudinary.com/df1fw15ei/image/upload/v1793263518/CollectAm/user-avatars/White-Shirt_Tech_Workspace_Selfie_sophn1.png",
      }),
    },
  ];

  console.time(`👥 Created ${demoOrgs.length} organizations with owners`);

  for (const demo of demoOrgs) {
    const { user, organization } = demo.lookupKey
      ? await createUserWithOrgAndAddAsMember({
          lookupKey: demo.lookupKey,
          organization: demo.organization,
          role: OrganizationMembershipRole.owner,
          user: demo.user,
        })
      : await createUserWithTrialOrgAndAddAsMember({
          organization: demo.organization,
          role: OrganizationMembershipRole.owner,
          user: demo.user,
        });
    console.log(
      `  ✓ ${demo.tier} Plan (${demo.seats} seat${demo.seats > 1 ? "s" : ""}): ${user.email} → ${organization.name}`,
    );
  }

  console.timeEnd(`👥 Created ${demoOrgs.length} organizations with owners`);

  // 3. Add random members to each organization
  console.time("🎭 Added random members to organizations");

  // Get all organizations
  const organizations = await prisma.organization.findMany({
    include: { memberships: true },
  });

  for (const org of organizations) {
    // Add 2-4 random members per org
    const memberCount = Math.floor(Math.random() * 3) + 2; // 2-4 members
    const members: string[] = [];

    for (let i = 0; i < memberCount; i++) {
      const memberUser = createPopulatedUserAccount({
        email: `member${i + 1}.${org.slug}@example.com`,
        name: `Member ${i + 1}`,
      });
      await saveUserAccountToDatabase(memberUser);
      members.push(memberUser.id);
    }

    if (members.length > 0) {
      await addMembersToOrganizationInDatabaseById({
        id: org.id,
        members,
        role: OrganizationMembershipRole.member,
      });
      console.log(`  ✓ Added ${members.length} members to ${org.name}`);
    }
  }

  console.timeEnd("🎭 Added random members to organizations");

  console.timeEnd("🌱 Database has been seeded");

  console.log("\n📝 Demo accounts:");
  console.log(
    "  • free@example.com     (Free plan, 1 seat, 5 documents a month)",
  );
  console.log("  • team@example.com   (Team Plan, 5 seats, annual)");
  console.log("  • company@example.com  (Company Plan, 25 seats, monthly)");
  console.log(
    "\n💡 Use these emails to log in with an emailed code when running with mocks (see app/tests/mocks/fixtures/email).",
  );
}

seed()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

// we're ok to import from the test directory in this file
/*
eslint
	no-restricted-imports: "off",
*/
