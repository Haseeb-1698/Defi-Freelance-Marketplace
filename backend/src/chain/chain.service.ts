import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createPublicClient, http, parseAbiItem, type Log } from "viem";
import { sepolia } from "viem/chains";
import { ContractsService } from "../contracts/contracts.service";
import { JobsService } from "../jobs/jobs.service";
import { PrismaService } from "../prisma.service";
import { MilestoneStatus, JobStatus, ContractStatus } from "@prisma/client";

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
export class ChainService implements OnModuleInit {
  private readonly logger = new Logger(ChainService.name);
  private client: ReturnType<typeof createPublicClient>;
  private registryAddress: `0x${string}`;

  constructor(
    private readonly cfg: ConfigService,
    private readonly contractsService: ContractsService,
    private readonly jobsService: JobsService,
    private readonly prisma: PrismaService,
  ) {}

  async onModuleInit() {
    const rpcUrl = this.cfg.get<string>("SEPOLIA_RPC_URL");
    this.registryAddress = this.cfg.get<string>("MARKETPLACE_REGISTRY_ADDRESS", "0x0") as `0x${string}`;

    if (!rpcUrl || this.registryAddress === "0x0") {
      this.logger.warn("ChainService: RPC URL or registry address not configured — indexer disabled");
      return;
    }

    this.client = createPublicClient({ chain: sepolia, transport: http(rpcUrl) });
    this.watchRegistryEvents();
    this.logger.log("Chain indexer started, watching registry: " + this.registryAddress);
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

  private async handleRegistryLog(log: any) {
    try {
      if (log.eventName === "JobHired") {
        const { escrowAddress } = log.args;
        this.watchEscrowEvents(escrowAddress as `0x${string}`);
      } else if (log.eventName === "JobCompleted") {
        // handled via escrow Completed state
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
            addr, Number(log.args.milestoneId), MilestoneStatus.SUBMITTED, log.transactionHash
          );
          break;
        case "MilestoneApproved":
          await this.contractsService.updateMilestoneStatus(
            addr, Number(log.args.milestoneId), MilestoneStatus.PAID, log.transactionHash
          );
          break;
        case "DisputeOpened":
          await this.contractsService.updateMilestoneStatus(
            addr, Number(log.args.milestoneId), MilestoneStatus.DISPUTED, log.transactionHash
          );
          break;
        case "DisputeResolved":
          await this.contractsService.updateMilestoneStatus(
            addr, Number(log.args.milestoneId), MilestoneStatus.RESOLVED, log.transactionHash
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
}
