import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma.service";
import { ContractStatus, MilestoneStatus } from "@prisma/client";

@Injectable()
export class ContractsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: {
    jobId: string;
    bidId: string;
    escrowAddress: string;
    totalAmount: string;
    milestones: Array<{ index: number; amount: string; dueDate: Date; description: string }>;
  }) {
    return this.prisma.contract.create({
      data: {
        jobId: data.jobId,
        bidId: data.bidId,
        escrowAddress: data.escrowAddress.toLowerCase(),
        totalAmount: data.totalAmount,
        milestones: { create: data.milestones },
      },
      include: { milestones: true },
    });
  }

  async findByEscrow(escrowAddress: string) {
    const c = await this.prisma.contract.findUnique({
      where: { escrowAddress: escrowAddress.toLowerCase() },
      include: { milestones: { orderBy: { index: "asc" } }, disputes: true },
    });
    if (!c) throw new NotFoundException("Contract not found");
    return c;
  }

  async updateMilestoneStatus(escrowAddress: string, milestoneIndex: number, status: MilestoneStatus, txHash?: string) {
    const contract = await this.prisma.contract.findUniqueOrThrow({
      where: { escrowAddress: escrowAddress.toLowerCase() },
    });

    const txField: Record<MilestoneStatus, string | undefined> = {
      PENDING: undefined,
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
