import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma.service";
import { DisputeResolution } from "@prisma/client";

@Injectable()
export class DisputesService {
  constructor(private readonly prisma: PrismaService) {}

  open(contractId: string, openedById: string, milestoneId?: string, reasonCid?: string) {
    return this.prisma.dispute.create({
      data: { contractId, openedById, milestoneId, reasonCid },
    });
  }

  resolve(disputeId: string, resolution: DisputeResolution) {
    return this.prisma.dispute.update({
      where: { id: disputeId },
      data: { resolution, resolvedAt: new Date() },
    });
  }

  listOpen() {
    return this.prisma.dispute.findMany({
      where: { resolution: null },
      include: {
        contract: true,
        openedBy: { select: { displayName: true, walletAddress: true } },
      },
    });
  }
}
