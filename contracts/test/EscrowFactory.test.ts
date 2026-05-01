import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-toolbox/network-helpers";

async function deployFixture() {
  const [deployer, client, freelancer, arbitrator] = await ethers.getSigners();

  const MockUSDC = await ethers.getContractFactory("MockUSDC");
  const usdc = await MockUSDC.deploy();

  const MilestoneEscrow = await ethers.getContractFactory("MilestoneEscrow");
  const template = await MilestoneEscrow.deploy();

  const MarketplaceRegistry = await ethers.getContractFactory("MarketplaceRegistry");
  const registry = await MarketplaceRegistry.deploy(arbitrator.address);

  const EscrowFactory = await ethers.getContractFactory("EscrowFactory");
  const factory = await EscrowFactory.deploy(await template.getAddress());

  await factory.setRegistry(await registry.getAddress());
  await registry.setFactory(await factory.getAddress());

  return { usdc, template, registry, factory, deployer, client, freelancer, arbitrator };
}

describe("EscrowFactory + MarketplaceRegistry", () => {
  it("creates escrow clone and registers it", async () => {
    const { usdc, factory, registry, client, freelancer, arbitrator } = await loadFixture(deployFixture);
    const now = Math.floor(Date.now() / 1000);

    // First create a job on-chain
    const jobTx = await registry.connect(client).createJob(client.address);
    const receipt = await jobTx.wait();
    const jobCreatedEvent = receipt!.logs.find(
      (log: any) => log.fragment?.name === "JobCreated"
    ) as any;
    const jobId = jobCreatedEvent.args[0];

    const milestones = [{ amount: 100n * 10n ** 6n, dueDate: now + 86400, description: "M1" }];

    const tx = await factory.connect(client).createEscrow(
      jobId, client.address, freelancer.address, arbitrator.address,
      await usdc.getAddress(), milestones
    );

    await expect(tx).to.emit(factory, "EscrowCreated");

    const job = await registry.getJob(jobId);
    expect(job.freelancer).to.equal(freelancer.address);
    expect(job.status).to.equal(1); // Hired
  });

  it("escrow clone is independent from template", async () => {
    const { usdc, factory, registry, template, client, freelancer, arbitrator } = await loadFixture(deployFixture);
    const now = Math.floor(Date.now() / 1000);

    const jobTx = await registry.connect(client).createJob(client.address);
    const receipt = await jobTx.wait();
    const jobId = (receipt!.logs[0] as any).args[0];

    const tx = await factory.connect(client).createEscrow(
      jobId, client.address, freelancer.address, arbitrator.address,
      await usdc.getAddress(),
      [{ amount: 100n * 10n ** 6n, dueDate: now + 1000, description: "M1" }]
    );
    const r = await tx.wait();
    const evt = r!.logs.find((l: any) => l.fragment?.name === "EscrowCreated") as any;
    const cloneAddr = evt.args[1];

    expect(cloneAddr).not.to.equal(await template.getAddress());
  });
});
