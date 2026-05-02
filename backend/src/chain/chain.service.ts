import { Injectable, Logger, OnApplicationBootstrap } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createPublicClient, http, parseAbiItem, defineChain, parseAbi } from "viem";
import { sepolia, hardhat } from "viem/chains";
import { ContractsService } from "../contracts/contracts.service";
import { JobsService } from "../jobs/jobs.service";
import { PrismaService } from "../prisma.service";
import { MilestoneStatus, ContractStatus } from "@prisma/client";
import { ChainDeployService } from "./chain-deploy.service";

// View functions for on-chain sync — getMilestone returns a struct so must use tuple ABI
const ESCROW_VIEW_ABI = [
  {
    name: "milestoneCount",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "getMilestone",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "id", type: "uint256" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "amount", type: "uint128" },
          { name: "dueDate", type: "uint64" },
          { name: "description", type: "string" },
          { name: "deliverableURI", type: "string" },
          { name: "deliverableHash", type: "bytes32" },
          { name: "state", type: "uint8" },
        ],
      },
    ],
  },
  {
    name: "escrowState",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
  },
] as const;

const MILESTONE_STATE_MAP: MilestoneStatus[] = [
  MilestoneStatus.PENDING,
  MilestoneStatus.SUBMITTED,
  MilestoneStatus.APPROVED,
  MilestoneStatus.PAID,
  MilestoneStatus.DISPUTED,
  MilestoneStatus.RESOLVED,
];

const CONTRACT_STATE_MAP: ContractStatus[] = [
  ContractStatus.CREATED,
  ContractStatus.FUNDED,
  ContractStatus.IN_PROGRESS,
  ContractStatus.COMPLETED,
  ContractStatus.CANCELLED,
];

// Minimal ABIs for event listening
const REGISTRY_ABI = [
  parseAbiItem("event JobHired(uint256 indexed jobId, address indexed freelancer, address escrowAddress)"),
  parseAbiItem("event JobCompleted(uint256 indexed jobId)"),
  parseAbiItem("event JobDisputed(uint256 indexed jobId, address indexed milestoneEscrow)"),
] as const;

const ESCROW_ABI = [
  parseAbiItem("event Funded(uint256 totalAmount)"),
  parseAbiItem("event DeliverableSubmitted(uint256 indexed milestoneId, string uri, bytes32 hash)"),
  parseAbiItem("event MilestoneApproved(uint256 indexed milestoneId, uint256 amount)"),
  parseAbiItem("event DisputeOpened(uint256 indexed milestoneId, address indexed by, string reasonURI)"),
  parseAbiItem("event DisputeResolved(uint256 indexed milestoneId, bool awardedToFreelancer, uint256 amount)"),
  parseAbiItem("event Cancelled()"),
] as const;

@Injectable()
export class ChainService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ChainService.name);
  private client: any;
  private registryAddress: `0x${string}`;

  constructor(
    private readonly cfg: ConfigService,
    private readonly contractsService: ContractsService,
    private readonly jobsService: JobsService,
    private readonly prisma: PrismaService,
    private readonly deployService: ChainDeployService,
  ) {}

  async onApplicationBootstrap() {
    // Support both local Hardhat (ETH_RPC_URL) and Sepolia (SEPOLIA_RPC_URL)
    const rpcUrl =
      this.cfg.get<string>("ETH_RPC_URL") ||
      this.cfg.get<string>("SEPOLIA_RPC_URL") ||
      (this.deployService.getChainId() === 31337 ? "http://127.0.0.1:8545" : "");

    // Registry address: prefer env var, fall back to auto-deployed
    const envRegistry = this.cfg.get<string>("MARKETPLACE_REGISTRY_ADDRESS");
    const deployedAddresses = this.deployService.getAddresses();

    const registryFromEnv =
      envRegistry && envRegistry !== "0x" && envRegistry.length > 4
        ? envRegistry
        : null;

    const registryAddr =
      registryFromEnv ??
      deployedAddresses?.marketplaceRegistry ??
      null;

    if (!rpcUrl || !registryAddr) {
      this.logger.warn(
        "ChainService: RPC URL or registry address not configured — event indexer disabled",
      );
      return;
    }

    this.registryAddress = registryAddr as `0x${string}`;

    const chainId = this.deployService.getChainId();

    // Select chain config: use hardhat for local (31337), sepolia for testnet
    let chain: any = sepolia;
    if (chainId === 31337) {
      chain = hardhat;
    } else if (chainId !== 11155111) {
      // Custom chain
      chain = defineChain({
        id: chainId,
        name: "Custom",
        nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
        rpcUrls: { default: { http: [rpcUrl] } },
      });
    }

    this.client = createPublicClient({ chain, transport: http(rpcUrl) });
    this.watchRegistryEvents();
    await this.watchExistingEscrows();
    this.logger.log(
      `Chain indexer started (chainId=${chainId}), watching registry: ${this.registryAddress}`,
    );
  }

  private watchRegistryEvents() {
    this.client.watchEvent({
      address: this.registryAddress,
      events: REGISTRY_ABI,
      onLogs: (logs) => {
        for (const log of logs) this.handleRegistryLog(log as any);
      },
    });
  }

  private watchEscrowEvents(escrowAddress: `0x${string}`) {
    this.client.watchEvent({
      address: escrowAddress,
      events: ESCROW_ABI,
      onLogs: (logs) => {
        for (const log of logs) this.handleEscrowLog(escrowAddress, log as any);
      },
    });
  }

  private async watchExistingEscrows() {
    const contracts = await this.prisma.contract.findMany({
      where: {
        status: {
          in: [ContractStatus.CREATED, ContractStatus.FUNDED, ContractStatus.IN_PROGRESS],
        },
      },
      select: { escrowAddress: true },
    });

    for (const contract of contracts) {
      this.watchEscrowEvents(contract.escrowAddress as `0x${string}`);
      // Catch up on any events missed while the backend was down
      this.syncEscrow(contract.escrowAddress).catch((e) =>
        this.logger.error(`startup sync failed for ${contract.escrowAddress}`, e),
      );
    }
  }

  /** Read every milestone state directly from the chain and update the DB.
   *  Call this after a transaction to guarantee the DB reflects on-chain truth. */
  async syncEscrow(escrowAddress: string): Promise<void> {
    if (!this.client) return;
    const addr = escrowAddress.toLowerCase() as `0x${string}`;

    try {
      const [countBig, escrowStateNum] = await Promise.all([
        this.client.readContract({ address: addr, abi: ESCROW_VIEW_ABI, functionName: "milestoneCount" }) as Promise<bigint>,
        this.client.readContract({ address: addr, abi: ESCROW_VIEW_ABI, functionName: "escrowState" }) as Promise<number>,
      ]);

      const contractStatus = CONTRACT_STATE_MAP[Number(escrowStateNum)];
      if (contractStatus) {
        await this.contractsService.setContractStatus(addr, contractStatus);
      }

      const count = Number(countBig);
      for (let i = 0; i < count; i++) {
        const m = await this.client.readContract({
          address: addr,
          abi: ESCROW_VIEW_ABI,
          functionName: "getMilestone",
          args: [BigInt(i)],
        }) as { amount: bigint; dueDate: bigint; description: string; deliverableURI: string; deliverableHash: `0x${string}`; state: number };

        const onChainStatus = MILESTONE_STATE_MAP[m.state];
        if (!onChainStatus) continue;

        await this.contractsService.updateMilestoneStatus(
          addr,
          i,
          onChainStatus,
          undefined,
          m.deliverableURI?.length > 0 ? m.deliverableURI : undefined,
        );
      }

      this.logger.log(`syncEscrow ${addr}: ${count} milestones, escrowState=${contractStatus}`);
    } catch (e) {
      this.logger.error(`syncEscrow failed for ${addr}`, e);
      throw e;
    }
  }

  private async handleRegistryLog(log: any) {
    try {
      if (log.eventName === "JobHired") {
        const { escrowAddress } = log.args;
        this.watchEscrowEvents(escrowAddress as `0x${string}`);
      }
    } catch (e) {
      this.logger.error("handleRegistryLog", e);
    }
  }

  private async handleEscrowLog(escrowAddress: `0x${string}`, log: any) {
    try {
      const addr = escrowAddress.toLowerCase();
      switch (log.eventName) {
        case "Funded":
          await this.contractsService.setContractStatus(addr, ContractStatus.FUNDED);
          break;
        case "DeliverableSubmitted":
          await this.contractsService.updateMilestoneStatus(
            addr,
            Number(log.args.milestoneId),
            MilestoneStatus.SUBMITTED,
            log.transactionHash,
            log.args.uri,
          );
          await this.contractsService.setContractStatus(addr, ContractStatus.IN_PROGRESS);
          break;
        case "MilestoneApproved":
          await this.contractsService.updateMilestoneStatus(
            addr,
            Number(log.args.milestoneId),
            MilestoneStatus.PAID,
            log.transactionHash,
          );
          break;
        case "DisputeOpened":
          await this.contractsService.updateMilestoneStatus(
            addr,
            Number(log.args.milestoneId),
            MilestoneStatus.DISPUTED,
            log.transactionHash,
          );
          break;
        case "DisputeResolved":
          await this.contractsService.updateMilestoneStatus(
            addr,
            Number(log.args.milestoneId),
            MilestoneStatus.RESOLVED,
            log.transactionHash,
          );
          break;
        case "Cancelled":
          await this.contractsService.setContractStatus(addr, ContractStatus.CANCELLED);
          break;
      }
    } catch (e) {
      this.logger.error("handleEscrowLog", e);
    }
  }

  /** Start watching an escrow address on-demand (e.g. after contract is saved via API) */
  watchEscrow(escrowAddress: string) {
    if (!this.client) return;
    this.watchEscrowEvents(escrowAddress as `0x${string}`);
  }
}
