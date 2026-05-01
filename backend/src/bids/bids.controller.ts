import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { ApiTags, ApiBearerAuth } from "@nestjs/swagger";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { BidsService } from "./bids.service";
import { IsString, IsNumber, IsArray } from "class-validator";

class CreateBidDto {
  @IsString() jobId: string;
  @IsNumber() amount: number;
  @IsString() proposalText: string;
  @IsArray() milestonesJson: any;
}

@ApiTags("bids")
@Controller("bids")
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class BidsController {
  constructor(private readonly bidsService: BidsService) {}

  @Post()
  create(@CurrentUser() user: any, @Body() dto: CreateBidDto) {
    return this.bidsService.create(user.id, dto);
  }

  @Get("job/:jobId")
  listByJob(@Param("jobId") jobId: string) {
    return this.bidsService.listByJob(jobId);
  }

  @Get("my")
  myBids(@CurrentUser() user: any) {
    return this.bidsService.listByFreelancer(user.id);
  }

  @Post(":id/accept")
  accept(@Param("id") id: string, @CurrentUser() user: any) {
    return this.bidsService.accept(id, user.id);
  }
}
