import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma.service";
import { Role } from "@prisma/client";

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async upsert(walletAddress: string) {
    return this.prisma.user.upsert({
      where: { walletAddress: walletAddress.toLowerCase() },
      create: { walletAddress: walletAddress.toLowerCase() },
      update: {},
    });
  }

  findById(id: string) {
    return this.prisma.user.findUniqueOrThrow({ where: { id } });
  }

  findByWallet(walletAddress: string) {
    return this.prisma.user.findUnique({ where: { walletAddress: walletAddress.toLowerCase() } });
  }

  async updateProfile(id: string, data: { displayName?: string; bio?: string; skills?: string[]; email?: string; role?: Role; avatarCid?: string }) {
    return this.prisma.user.update({ where: { id }, data });
  }

  searchFreelancers(skills: string[], search?: string) {
    return this.prisma.user.findMany({
      where: {
        role: Role.FREELANCER,
        banned: false,
        ...(skills.length ? { skills: { hasSome: skills } } : {}),
        ...(search ? { displayName: { contains: search, mode: "insensitive" } } : {}),
      },
      take: 50,
    });
  }
}
