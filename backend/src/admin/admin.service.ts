import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma.service";

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  listUsers(skip = 0, take = 50) {
    return this.prisma.user.findMany({ skip, take, orderBy: { createdAt: "desc" } });
  }

  banUser(id: string, banned: boolean) {
    return this.prisma.user.update({ where: { id }, data: { banned } });
  }

  listJobs(skip = 0, take = 50) {
    return this.prisma.job.findMany({
      skip, take,
      orderBy: { createdAt: "desc" },
      include: { client: { select: { displayName: true, walletAddress: true } } },
    });
  }
}
