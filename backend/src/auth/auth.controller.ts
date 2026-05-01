import { Body, Controller, Get, Post, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { AuthService } from "./auth.service";
import { IsString, IsEthereumAddress } from "class-validator";

class VerifyDto {
  @IsString() message: string;
  @IsString() signature: string;
}

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get("nonce")
  getNonce(@Query("address") address: string) {
    return { nonce: this.authService.generateNonce(address) };
  }

  @Post("verify")
  verify(@Body() dto: VerifyDto) {
    return this.authService.verifySiwe(dto.message, dto.signature);
  }
}
