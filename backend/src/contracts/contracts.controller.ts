import { Controller, Get, Post, Body, Param, Logger } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { IsString, IsOptional, IsArray, IsNumber, ValidateNested } from "class-validator";
import { Type } from "class-transformer";
import { ContractsService } from "./contracts.service";

class MilestoneDto {
  @IsNumber() index: number;
  @IsString() amount: string;
  @IsString() dueDate: string;
  @IsString() description: string;
}

class CreateContractDto {
  @IsOptional() @IsString() bidId?: string;
  @IsOptional() @IsString() jobId?: string;
  @IsOptional() @IsString() onChainJobId?: string;
  @IsString() escrowAddress: string;
  @IsOptional() @IsString() totalAmount?: string;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => MilestoneDto)
  milestones?: MilestoneDto[];
}

@ApiTags("contracts")
@Controller("contracts")
export class ContractsController {
  private readonly logger = new Logger(ContractsController.name);

  constructor(private readonly contractsService: ContractsService) {}

  @Post()
  create(@Body() dto: CreateContractDto) {
    this.logger.log(`POST /contracts body: ${JSON.stringify({ bidId: dto.bidId, jobId: dto.jobId, escrowAddress: dto.escrowAddress })}`);
    return this.contractsService.create({
      jobId: dto.jobId,
      bidId: dto.bidId,
      onChainJobId: dto.onChainJobId,
      escrowAddress: dto.escrowAddress,
      totalAmount: dto.totalAmount,
      milestones: dto.milestones?.map((m) => ({
        ...m,
        dueDate: new Date(m.dueDate),
      })),
    });
  }

  @Get(":address")
  findOne(@Param("address") address: string) {
    return this.contractsService.findByEscrow(address);
  }
}
