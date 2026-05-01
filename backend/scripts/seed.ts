/**
 * Demo seed — creates sample users and jobs in Postgres.
 * Run: npx ts-node --project tsconfig.json scripts/seed.ts
 *
 * Note: wallet addresses below are hardhat test accounts for local demo.
 * Replace with real Sepolia addresses for testnet demo.
 */

import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

const DEMO_CLIENT_WALLET = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
const DEMO_FREELANCER_WALLET = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const DEMO_ADMIN_WALLET = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";

async function seed() {
  console.log("Seeding demo users...");

  const client = await prisma.user.upsert({
    where: { walletAddress: DEMO_CLIENT_WALLET.toLowerCase() },
    create: {
      walletAddress: DEMO_CLIENT_WALLET.toLowerCase(),
      role: Role.CLIENT,
      displayName: "Demo Client",
      bio: "I build DeFi products and need smart developers.",
    },
    update: { role: Role.CLIENT, displayName: "Demo Client" },
  });

  const freelancer = await prisma.user.upsert({
    where: { walletAddress: DEMO_FREELANCER_WALLET.toLowerCase() },
    create: {
      walletAddress: DEMO_FREELANCER_WALLET.toLowerCase(),
      role: Role.FREELANCER,
      displayName: "Demo Freelancer",
      bio: "Full-stack Solidity + React developer with 5 years of web3 experience.",
      skills: ["Solidity", "React", "TypeScript", "Node.js"],
    },
    update: { role: Role.FREELANCER, displayName: "Demo Freelancer" },
  });

  const admin = await prisma.user.upsert({
    where: { walletAddress: DEMO_ADMIN_WALLET.toLowerCase() },
    create: {
      walletAddress: DEMO_ADMIN_WALLET.toLowerCase(),
      role: Role.ADMIN,
      displayName: "Platform Admin",
    },
    update: { role: Role.ADMIN },
  });

  console.log(`Client: ${client.id}`);
  console.log(`Freelancer: ${freelancer.id}`);
  console.log(`Admin: ${admin.id}`);

  console.log("Seeding sample jobs...");

  await prisma.job.createMany({
    skipDuplicates: true,
    data: [
      {
        clientId: client.id,
        title: "Build a DEX UI with smart contract integration",
        description: "We need a React/Next.js frontend for our Uniswap V3 fork. Must support token swaps, liquidity provision, and price charts.",
        budget: "3000",
        category: "Web Development",
        skills: ["React", "TypeScript", "wagmi", "Solidity"],
      },
      {
        clientId: client.id,
        title: "Audit a staking contract",
        description: "Review our ERC-20 staking contract for reentrancy, access control issues, and math errors. Deliver a written report.",
        budget: "1500",
        category: "Smart Contract Audit",
        skills: ["Solidity", "Security", "Hardhat"],
      },
      {
        clientId: client.id,
        title: "Write technical docs for our NFT marketplace",
        description: "Create developer documentation covering deployment, API endpoints, and smart contract interactions.",
        budget: "500",
        category: "Technical Writing",
        skills: ["Documentation", "Markdown", "Web3"],
      },
    ],
  });

  console.log("Seed complete!");
}

seed()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
