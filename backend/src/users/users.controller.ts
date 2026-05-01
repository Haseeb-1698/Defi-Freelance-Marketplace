import { Body, Controller, Get, Param, Patch, Query, UseGuards } from "@nestjs/common";
import { ApiTags, ApiBearerAuth } from "@nestjs/swagger";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { UsersService } from "./users.service";
import { IsOptional, IsString, IsArray, IsEnum } from "class-validator";
import { Role } from "@prisma/client";

class UpdateProfileDto {
  @IsOptional() @IsString() displayName?: string;
  @IsOptional() @IsString() bio?: string;
  @IsOptional() @IsArray() skills?: string[];
  @IsOptional() @IsString() email?: string;
  @IsOptional() @IsEnum(Role) role?: Role;
  @IsOptional() @IsString() avatarCid?: string;
}

@ApiTags("users")
@Controller("users")
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get("freelancers")
  searchFreelancers(@Query("skills") skills: string, @Query("search") search?: string) {
    return this.usersService.searchFreelancers(skills ? skills.split(",") : [], search);
  }

  @Get("me")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  getMe(@CurrentUser() user: any) {
    return this.usersService.findById(user.id);
  }

  @Patch("me")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  updateMe(@CurrentUser() user: any, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(user.id, dto);
  }

  @Get(":wallet")
  getProfile(@Param("wallet") wallet: string) {
    return this.usersService.findByWallet(wallet);
  }
}
