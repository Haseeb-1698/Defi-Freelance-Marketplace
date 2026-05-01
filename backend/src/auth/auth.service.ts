import { Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { SiweMessage } from "siwe";
import { UsersService } from "../users/users.service";

// In-memory nonce store (fine for demo; use Redis for multi-instance)
const nonceStore = new Map<string, string>();

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  generateNonce(address: string): string {
    const nonce = Math.random().toString(36).slice(2);
    nonceStore.set(address.toLowerCase(), nonce);
    return nonce;
  }

  async verifySiwe(message: string, signature: string): Promise<{ accessToken: string }> {
    const siweMessage = new SiweMessage(message);
    const result = await siweMessage.verify({ signature });

    if (!result.success) throw new UnauthorizedException("SIWE verification failed");

    const stored = nonceStore.get(siweMessage.address.toLowerCase());
    if (!stored || stored !== siweMessage.nonce) {
      throw new UnauthorizedException("Invalid or expired nonce");
    }
    nonceStore.delete(siweMessage.address.toLowerCase());

    const user = await this.usersService.upsert(siweMessage.address);
    const accessToken = this.jwtService.sign({ sub: user.id, wallet: user.walletAddress, role: user.role });
    return { accessToken };
  }
}
