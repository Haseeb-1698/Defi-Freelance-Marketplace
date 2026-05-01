import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { ApiTags, ApiBearerAuth } from "@nestjs/swagger";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { DisputesService } from "./disputes.service";
import { IsString, IsOptional, IsEnum } from "class-validator";
import { DisputeResolution } from "@prisma/client";

class OpenDisputeDto {
  @IsString() contractId: string;
  @IsOptional() @IsString() milestoneId?: string;
  @IsOptional() @IsString() reasonCid?: string;
}

class ResolveDisputeDto {
  @IsEnum(DisputeResolution) resolution: DisputeResolution;
}

@ApiTags("disputes")
@Controller("disputes")
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class DisputesController {
  constructor(private readonly disputesService: DisputesService) {}

  @Post()
  open(@CurrentUser() user: any, @Body() dto: OpenDisputeDto) {
    return this.disputesService.open(dto.contractId, user.id, dto.milestoneId, dto.reasonCid);
  }

  @Post(":id/resolve")
  resolve(@Param("id") id: string, @Body() dto: ResolveDisputeDto) {
    return this.disputesService.resolve(id, dto.resolution);
  }
}
