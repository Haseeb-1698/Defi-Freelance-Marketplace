import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma.service";
import { Role } from "@prisma/client";

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  private defaultProfile(walletAddress: string) {
    return {
      role: Role.FREELANCER,
      displayName: `Freelancer ${walletAddress.slice(0, 6)}`,
      bio: "New freelancer on FreelanceChain.",
      skills: ["Solidity", "React", "TypeScript"],
    };
  }

  async upsert(walletAddress: string) {
    const normalizedWallet = walletAddress.toLowerCase();
    const defaults = this.defaultProfile(normalizedWallet);
    const existing = await this.prisma.user.findUnique({
      where: { walletAddress: normalizedWallet },
    });

    if (!existing) {
      return this.prisma.user.create({
        data: { walletAddress: normalizedWallet, ...defaults },
      });
    }

    const missingProfile: { displayName?: string; bio?: string; skills?: string[] } = {};
    if (!existing.displayName) missingProfile.displayName = defaults.displayName;
    if (!existing.bio) missingProfile.bio = defaults.bio;
    if (!existing.skills.length) missingProfile.skills = defaults.skills;

    if (Object.keys(missingProfile).length === 0) return existing;

    return this.prisma.user.update({
      where: { id: existing.id },
      data: missingProfile,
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
