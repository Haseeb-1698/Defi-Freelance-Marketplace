import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma.service";

@Injectable()
export class MessagingService {
  constructor(private readonly prisma: PrismaService) {}

  async getOrCreateConversation(participantIds: string[], jobId?: string) {
    const sorted = [...participantIds].sort();
    const existing = await this.prisma.conversation.findFirst({
      where: {
        participants: { every: { userId: { in: sorted } } },
        ...(jobId ? { jobId } : {}),
      },
      include: { participants: true },
    });
    if (existing) return existing;

    return this.prisma.conversation.create({
      data: {
        jobId,
        participants: { create: sorted.map((id) => ({ userId: id })) },
      },
      include: { participants: true },
    });
  }

  getMessages(conversationId: string, take = 50, before?: string) {
    return this.prisma.message.findMany({
      where: {
        conversationId,
        ...(before ? { createdAt: { lt: new Date(before) } } : {}),
      },
      include: { sender: { select: { displayName: true, walletAddress: true } } },
      orderBy: { createdAt: "desc" },
      take,
    });
  }

  createMessage(conversationId: string, senderId: string, body: string, attachmentCid?: string) {
    return this.prisma.message.create({
      data: { conversationId, senderId, body, attachmentCid },
      include: { sender: { select: { displayName: true, walletAddress: true } } },
    });
  }

  listConversations(userId: string) {
    return this.prisma.conversation.findMany({
      where: { participants: { some: { userId } } },
      include: {
        participants: { include: { user: { select: { displayName: true, walletAddress: true } } } },
        job: { select: { id: true, title: true, escrowAddress: true, status: true } },
        messages: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    });
  }
}
