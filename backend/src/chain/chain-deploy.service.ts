import { Injectable, OnModuleInit, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ethers } from "ethers";
import * as fs from "fs";
import * as path from "path";

interface DeployedAddresses {
  mockUSDC: string;
  escrowTemplate: string;
  marketplaceRegistry: string;
  escrowFactory: string;
}

@Injectable()
export class ChainDeployService implements OnModuleInit {
  private readonly logger = new Logger(ChainDeployService.name);
  private addresses: DeployedAddresses | null = null;

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit() {
    const rpcUrl = this.configService.get<string>("ETH_RPC_URL");
    if (!rpcUrl) {
      this.logger.warn("ETH_RPC_URL not configured, skipping contract deployment");
      return;
    }

    await this.deployContracts(rpcUrl);
  }

  private async deployContracts(rpcUrl: string) {
    try {
      const provider = new ethers.JsonRpcProvider(rpcUrl);
      
      const privateKey = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
      const wallet = new ethers.Wallet(privateKey, provider);

      this.logger.log(`Deploying contracts from address: ${wallet.address}`);

      const artifactsDir = path.join(__dirname, "../contracts/artifacts");

      const MockUSDC = await this.deployContract(
        provider,
        wallet,
        JSON.parse(fs.readFileSync(path.join(artifactsDir, "MockUSDC.json"), "utf-8")),
        [],
        "MockUSDC"
      );

      const MilestoneEscrow = await this.deployContract(
        provider,
        wallet,
        JSON.parse(fs.readFileSync(path.join(artifactsDir, "MilestoneEscrow.json"), "utf-8")),
        [],
        "MilestoneEscrow"
      );

      const MarketplaceRegistry = await this.deployContract(
        provider,
        wallet,
        JSON.parse(fs.readFileSync(path.join(artifactsDir, "MarketplaceRegistry.json"), "utf-8")),
        [wallet.address],
        "MarketplaceRegistry"
      );

      const EscrowFactory = await this.deployContract(
        provider,
        wallet,
        JSON.parse(fs.readFileSync(path.join(artifactsDir, "EscrowFactory.json"), "utf-8")),
        [MilestoneEscrow],
        "EscrowFactory"
      );

      const factory = new ethers.Contract(EscrowFactory, JSON.parse(fs.readFileSync(path.join(artifactsDir, "EscrowFactory.json"), "utf-8")).abi, wallet);
      await factory.setRegistry(MarketplaceRegistry);

      const registry = new ethers.Contract(MarketplaceRegistry, JSON.parse(fs.readFileSync(path.join(artifactsDir, "MarketplaceRegistry.json"), "utf-8")).abi, wallet);
      await registry.setFactory(EscrowFactory);

      this.addresses = {
        mockUSDC: MockUSDC,
        escrowTemplate: MilestoneEscrow,
        marketplaceRegistry: MarketplaceRegistry,
        escrowFactory: EscrowFactory,
      };

      this.logger.log("Contracts deployed successfully!");
      this.logger.log(`MockUSDC: ${MockUSDC}`);
      this.logger.log(`EscrowFactory: ${EscrowFactory}`);
      this.logger.log(`MarketplaceRegistry: ${MarketplaceRegistry}`);

    } catch (error) {
      this.logger.error("Failed to deploy contracts", error);
    }
  }

  private async deployContract(
    provider: ethers.JsonRpcProvider,
    wallet: ethers.Wallet,
    artifact: any,
    args: any[],
    name: string
  ): Promise<string> {
    const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);
    const contract = await factory.deploy(...args);
    await contract.waitForDeployment();
    const address = await contract.getAddress();
    this.logger.log(`${name} deployed at: ${address}`);
    return address;
  }

  getAddresses(): DeployedAddresses | null {
    return this.addresses;
  }

  getChainId(): number {
    return this.configService.get<number>("CHAIN_ID") || 31337;
  }
}