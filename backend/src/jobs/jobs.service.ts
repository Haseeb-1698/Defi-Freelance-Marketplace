import { Injectable, ForbiddenException, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma.service";
import { JobStatus } from "@prisma/client";

interface CreateJobDto {
  title: string;
  description: string;
  budget: number;
  category: string;
  skills: string[];
}

@Injectable()
export class JobsService {
  constructor(private readonly prisma: PrismaService) {}

  create(clientId: string, dto: CreateJobDto) {
    return this.prisma.job.create({
      data: { ...dto, clientId, budget: dto.budget.toString() },
    });
  }

  list(filters: { category?: string; skills?: string; search?: string; status?: JobStatus }) {
    return this.prisma.job.findMany({
      where: {
        ...(filters.status ? { status: filters.status } : { status: JobStatus.OPEN }),
        ...(filters.category ? { category: filters.category } : {}),
        ...(filters.skills ? { skills: { hasSome: filters.skills.split(",") } } : {}),
        ...(filters.search
          ? { title: { contains: filters.search, mode: "insensitive" } }
          : {}),
      },
      include: {
        client: { select: { displayName: true, walletAddress: true, avatarCid: true } },
        bids: {
          include: {
            contract: { select: { escrowAddress: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
  }

  async findById(id: string) {
    const job = await this.prisma.job.findUnique({
      where: { id },
      include: {
        client: { select: { displayName: true, walletAddress: true, avatarCid: true } },
        bids: {
          include: {
            freelancer: { select: { displayName: true, walletAddress: true } },
            contract: { select: { escrowAddress: true } },
          },
        },
      },
    });
    if (!job) throw new NotFoundException("Job not found");
    return job;
  }

  async updateOnChainInfo(id: string, onChainJobId: string, escrowAddress: string) {
    return this.prisma.job.update({
      where: { id },
      data: { onChainJobId, escrowAddress, status: JobStatus.HIRED },
    });
  }

  async setStatus(id: string, status: JobStatus) {
    return this.prisma.job.update({ where: { id }, data: { status } });
  }
}
