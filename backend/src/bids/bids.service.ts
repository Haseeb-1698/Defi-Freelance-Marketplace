import { Injectable, ForbiddenException } from "@nestjs/common";
import { PrismaService } from "../prisma.service";
import { MessagingService } from "../messaging/messaging.service";
import { BidStatus } from "@prisma/client";

interface CreateBidDto {
  jobId: string;
  amount: number;
  proposalText: string;
  milestonesJson: any;
}

@Injectable()
export class BidsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly messagingService: MessagingService,
  ) {}

  create(freelancerId: string, dto: CreateBidDto) {
    return this.prisma.bid.create({
      data: {
        freelancerId,
        jobId: dto.jobId,
        amount: dto.amount.toString(),
        proposalText: dto.proposalText,
        milestonesJson: dto.milestonesJson,
      },
    });
  }

  listByJob(jobId: string) {
    return this.prisma.bid.findMany({
      where: { jobId },
      include: { freelancer: { select: { displayName: true, walletAddress: true, avatarCid: true } } },
    });
  }

  listByFreelancer(freelancerId: string) {
    return this.prisma.bid.findMany({
      where: { freelancerId },
      include: {
        job: { select: { title: true, status: true, category: true, escrowAddress: true } },
        contract: { select: { escrowAddress: true, status: true } },
      },
    });
  }

  async accept(bidId: string, clientId: string) {
    const bid = await this.prisma.bid.findUniqueOrThrow({
      where: { id: bidId },
      include: { job: true, freelancer: true },
    });
    if (bid.job.clientId !== clientId) throw new ForbiddenException();

    await this.prisma.bid.updateMany({
      where: { jobId: bid.jobId, id: { not: bidId } },
      data: { status: BidStatus.REJECTED },
    });

    const updated = await this.prisma.bid.update({
      where: { id: bidId },
      data: { status: BidStatus.ACCEPTED },
      include: {
        freelancer: { select: { id: true, displayName: true, walletAddress: true } },
        job: { select: { id: true, clientId: true, title: true } },
        contract: { select: { escrowAddress: true } },
      },
    });

    const conversation = await this.messagingService.getOrCreateConversation(
      [updated.freelancer.id, clientId],
      bid.jobId,
    );

    return { bid: updated, conversationId: conversation.id };
  }
}
