import { Injectable } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(cfg: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: cfg.get("JWT_SECRET"),
    });
  }

  validate(payload: { sub: string; wallet: string; role: string }) {
    return { id: payload.sub, walletAddress: payload.wallet, role: payload.role };
  }
}
