import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma.service";
import { ContractStatus, JobStatus, MilestoneStatus } from "@prisma/client";

@Injectable()
export class ContractsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: {
    jobId?: string;
    bidId?: string;
    onChainJobId?: string;
    escrowAddress: string;
    totalAmount?: string;
    milestones?: Array<{ index: number; amount: string; dueDate: Date; description: string }>;
  }) {
    // Try to find bid by explicit bidId first, then fall back to finding the accepted bid by jobId
    let bid = data.bidId
      ? await this.prisma.bid.findUnique({
          where: { id: data.bidId },
          include: { job: true },
        })
      : null;

    if (!bid && data.jobId) {
      bid = await this.prisma.bid.findFirst({
        where: { jobId: data.jobId, status: "ACCEPTED" },
        include: { job: true },
      });
    }

    if (!bid) {
      throw new BadRequestException(
        `Accepted bid is required to save a contract (bidId=${data.bidId ?? "none"}, jobId=${data.jobId ?? "none"})`,
      );
    }

    const milestones = data.milestones?.length
      ? data.milestones
      : this.milestonesFromBid(bid.milestonesJson);

    if (!milestones.length) {
      throw new BadRequestException("Contract milestones are required");
    }

    const jobId = data.jobId ?? bid.jobId;
    const escrowAddress = data.escrowAddress.toLowerCase();

    const existing = await this.prisma.contract.findFirst({
      where: { OR: [{ bidId: bid.id }, { jobId }, { escrowAddress }] },
      include: { milestones: true },
    });

    if (existing) return existing;

    return this.prisma.$transaction(async (tx) => {
      const contract = await tx.contract.create({
        data: {
          jobId,
          bidId: bid.id,
          escrowAddress,
          totalAmount: data.totalAmount ?? String(bid.amount),
          milestones: { create: milestones },
        },
        include: { milestones: true },
      });

      await tx.job.update({
        where: { id: jobId },
        data: {
          escrowAddress,
          onChainJobId: data.onChainJobId,
          status: JobStatus.HIRED,
        },
      });

      return contract;
    });
  }

  private milestonesFromBid(milestonesJson: unknown) {
    if (!Array.isArray(milestonesJson)) return [];

    return milestonesJson.map((milestone: any, index) => ({
      index,
      amount: String(milestone?.amount ?? 0),
      dueDate: new Date(
        Date.now() + Number(milestone?.durationDays ?? 7) * 24 * 60 * 60 * 1000,
      ),
      description: milestone?.description ?? `Milestone ${index + 1}`,
    }));
  }

  async findByEscrow(escrowAddress: string) {
    const c = await this.prisma.contract.findUnique({
      where: { escrowAddress: escrowAddress.toLowerCase() },
      include: {
        milestones: { orderBy: { index: "asc" } },
        disputes: true,
        bid: {
          include: {
            job: {
              include: {
                client: {
                  select: { id: true, displayName: true, walletAddress: true, avatarCid: true },
                },
              },
            },
            freelancer: {
              select: { id: true, displayName: true, walletAddress: true, avatarCid: true },
            },
          },
        },
      },
    });
    if (!c) throw new NotFoundException("Contract not found");
    return c;
  }

  async updateMilestoneStatus(
    escrowAddress: string,
    milestoneIndex: number,
    status: MilestoneStatus,
    txHash?: string,
    deliverableCid?: string,
  ) {
    const contract = await this.prisma.contract.findUniqueOrThrow({
      where: { escrowAddress: escrowAddress.toLowerCase() },
    });

    const txField: Partial<Record<MilestoneStatus, string>> = {
      SUBMITTED: "submitTxHash",
      APPROVED: "approveTxHash",
      PAID: "approveTxHash",
      DISPUTED: "disputeTxHash",
      RESOLVED: "resolveTxHash",
    };

    return this.prisma.milestone.update({
      where: { contractId_index: { contractId: contract.id, index: milestoneIndex } },
      data: {
        status,
        ...(deliverableCid ? { deliverableCid } : {}),
        ...(txHash && txField[status] ? { [txField[status]!]: txHash } : {}),
      },
    });
  }

  async setContractStatus(escrowAddress: string, status: ContractStatus) {
    return this.prisma.contract.update({
      where: { escrowAddress: escrowAddress.toLowerCase() },
      data: { status },
    });
  }
}
