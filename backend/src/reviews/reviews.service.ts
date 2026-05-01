import { Injectable, ForbiddenException } from "@nestjs/common";
import { PrismaService } from "../prisma.service";
import { ContractStatus } from "@prisma/client";

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(fromId: string, contractId: string, toId: string, rating: number, text?: string) {
    const contract = await this.prisma.contract.findUniqueOrThrow({ where: { id: contractId } });
    if (contract.status !== ContractStatus.COMPLETED) {
      throw new ForbiddenException("Reviews only allowed after contract completes");
    }
    return this.prisma.review.create({ data: { fromId, contractId, toId, rating, text } });
  }

  listForUser(toId: string) {
    return this.prisma.review.findMany({
      where: { toId },
      include: { from: { select: { displayName: true, walletAddress: true } } },
    });
  }
}
