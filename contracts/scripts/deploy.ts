import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying with:", deployer.address);

  // 1. MockUSDC
  const MockUSDC = await ethers.getContractFactory("MockUSDC");
  const usdc = await MockUSDC.deploy();
  await usdc.waitForDeployment();
  console.log("MockUSDC:", await usdc.getAddress());

  // 2. MilestoneEscrow template
  const MilestoneEscrow = await ethers.getContractFactory("MilestoneEscrow");
  const escrowTemplate = await MilestoneEscrow.deploy();
  await escrowTemplate.waitForDeployment();
  console.log("MilestoneEscrow template:", await escrowTemplate.getAddress());

  // 3. MarketplaceRegistry (arbitrator = deployer for demo)
  const MarketplaceRegistry = await ethers.getContractFactory("MarketplaceRegistry");
  const registry = await MarketplaceRegistry.deploy(deployer.address);
  await registry.waitForDeployment();
  console.log("MarketplaceRegistry:", await registry.getAddress());

  // 4. EscrowFactory
  const EscrowFactory = await ethers.getContractFactory("EscrowFactory");
  const factory = await EscrowFactory.deploy(await escrowTemplate.getAddress());
  await factory.waitForDeployment();
  console.log("EscrowFactory:", await factory.getAddress());

  // 5. Wire them up
  await factory.setRegistry(await registry.getAddress());
  await registry.setFactory(await factory.getAddress());
  console.log("Factory ↔ Registry wired");

  // 6. Mint demo USDC to deployer (10,000 mUSDC = 10_000 * 1e6)
  await usdc.mint(deployer.address, 10_000n * 10n ** 6n);
  console.log("Minted 10,000 mUSDC to deployer");

  console.log("\n=== Copy these to .env files ===");
  console.log(`MOCK_USDC_ADDRESS=${await usdc.getAddress()}`);
  console.log(`FACTORY_ADDRESS=${await factory.getAddress()}`);
  console.log(`MARKETPLACE_REGISTRY_ADDRESS=${await registry.getAddress()}`);
  console.log(`ARBITRATOR_ADDRESS=${deployer.address}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
