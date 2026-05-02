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
  arbitrator: string;
}

@Injectable()
export class ChainDeployService implements OnModuleInit {
  private readonly logger = new Logger(ChainDeployService.name);
  private addresses: DeployedAddresses | null = null;
  private lastError = "";

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit() {
    // If all contract addresses already configured in env, skip auto-deploy
    const factoryAddr = this.configService.get<string>("FACTORY_ADDRESS");
    const registryAddr = this.configService.get<string>("MARKETPLACE_REGISTRY_ADDRESS");
    const usdcAddr = this.configService.get<string>("MOCK_USDC_ADDRESS");
    const arbitratorAddr = this.configService.get<string>("ARBITRATOR_ADDRESS");

    if (
      factoryAddr && factoryAddr !== "0x" && factoryAddr.length > 4 &&
      registryAddr && registryAddr !== "0x" && registryAddr.length > 4 &&
      usdcAddr && usdcAddr !== "0x" && usdcAddr.length > 4
    ) {
      this.logger.log("Using pre-configured contract addresses from env");
      this.addresses = {
        mockUSDC: usdcAddr,
        escrowTemplate: "",
        marketplaceRegistry: registryAddr,
        escrowFactory: factoryAddr,
        arbitrator: arbitratorAddr ?? "",
      };
      this.lastError = "";
      return;
    }

    const chainId = this.getChainId();
    const rpcUrl =
      this.configService.get<string>("ETH_RPC_URL") ||
      (chainId === 31337 ? "http://127.0.0.1:8545" : "");
    if (!rpcUrl) {
      this.logger.warn("ETH_RPC_URL not configured, skipping contract auto-deployment");
      this.lastError = "ETH_RPC_URL not configured";
      return;
    }

    await this.deployContracts(rpcUrl);
  }

  private async deployContracts(rpcUrl: string) {
    try {
      const provider = new ethers.JsonRpcProvider(rpcUrl);

      // Use configured deployer key (Ganache/Hardhat). Fallback to Hardhat's default key.
      const privateKey =
        this.configService.get<string>("DEPLOYER_PRIVATE_KEY") ||
        "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
      const wallet = new ethers.Wallet(privateKey, provider);
      const signer = new ethers.NonceManager(wallet);
      const deployerAddress = await signer.getAddress();

      this.logger.log(`Auto-deploying contracts from: ${deployerAddress}`);

      const contractsArtifactsDir = this.resolveArtifactsDir();

      const mockUSDCArtifact     = this.loadArtifact(contractsArtifactsDir, "MockUSDC.sol/MockUSDC.json");
      const escrowArtifact       = this.loadArtifact(contractsArtifactsDir, "MilestoneEscrow.sol/MilestoneEscrow.json");
      const registryArtifact     = this.loadArtifact(contractsArtifactsDir, "MarketplaceRegistry.sol/MarketplaceRegistry.json");
      const factoryArtifact      = this.loadArtifact(contractsArtifactsDir, "EscrowFactory.sol/EscrowFactory.json");

      // 1. Deploy MockUSDC
      const mockUSDC = await this.deployContract(signer, mockUSDCArtifact, [], "MockUSDC");

      // 2. Deploy MilestoneEscrow template
      const escrowTemplate = await this.deployContract(signer, escrowArtifact, [], "MilestoneEscrow");

      // 3. Deploy MarketplaceRegistry (deployer = arbitrator for local dev)
      const registry = await this.deployContract(
        signer, registryArtifact, [deployerAddress], "MarketplaceRegistry"
      );

      // 4. Deploy EscrowFactory
      const factory = await this.deployContract(signer, factoryArtifact, [escrowTemplate], "EscrowFactory");

      // 5. Wire factory <-> registry
      const factoryContract = new ethers.Contract(factory, factoryArtifact.abi, signer);
      await (await factoryContract.setRegistry(registry)).wait();

      const registryContract = new ethers.Contract(registry, registryArtifact.abi, signer);
      await (await registryContract.setFactory(factory)).wait();

      this.logger.log("Factory <-> Registry wired");

      // 6. Mint 100,000 mUSDC to deployer (100,000 * 1e6)
      const usdcContract = new ethers.Contract(mockUSDC, mockUSDCArtifact.abi, signer);
      await (await usdcContract.mint(deployerAddress, 100_000n * 10n ** 6n)).wait();
      this.logger.log("Minted 100,000 mUSDC to deployer");

      this.addresses = {
        mockUSDC,
        escrowTemplate,
        marketplaceRegistry: registry,
        escrowFactory: factory,
        arbitrator: deployerAddress,
      };
      this.lastError = "";

      this.logger.log("=== Deployed contract addresses ===");
      this.logger.log(`MockUSDC:            ${mockUSDC}`);
      this.logger.log(`EscrowFactory:       ${factory}`);
      this.logger.log(`MarketplaceRegistry: ${registry}`);
      this.logger.log(`Arbitrator:          ${deployerAddress}`);
    } catch (error) {
      this.logger.error("Failed to auto-deploy contracts:", error);
      this.lastError = error instanceof Error ? error.message : String(error);
    }
  }

  private resolveArtifactsDir() {
    const candidates = [
      path.resolve(process.cwd(), "../contracts/artifacts/contracts"),
      path.resolve(process.cwd(), "contracts/artifacts/contracts"),
    ];

    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }

    throw new Error(
      `Contracts artifacts directory not found. Checked: ${candidates.join(", ")}`,
    );
  }

  private loadArtifact(baseDir: string, relPath: string) {
    const fullPath = path.join(baseDir, relPath);
    if (!fs.existsSync(fullPath)) {
      throw new Error(
        `Artifact not found: ${fullPath}. Run "pnpm --filter @freelance/contracts compile" first.`
      );
    }
    return JSON.parse(fs.readFileSync(fullPath, "utf-8"));
  }

  private async deployContract(
    signer: ethers.Signer,
    artifact: any,
    args: any[],
    name: string,
  ): Promise<string> {
    const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer);
    const contract = await factory.deploy(...args);
    await contract.waitForDeployment();
    const address = await contract.getAddress();
    this.logger.log(`${name} deployed at: ${address}`);
    return address;
  }

  getAddresses(): DeployedAddresses | null {
    return this.addresses;
  }

  getLastError(): string {
    return this.lastError;
  }

  getChainId(): number {
    const rawChainId = this.configService.get<string>("CHAIN_ID");
    const parsed = rawChainId ? Number.parseInt(rawChainId, 10) : NaN;
    return Number.isNaN(parsed) ? 31337 : parsed;
  }
}
