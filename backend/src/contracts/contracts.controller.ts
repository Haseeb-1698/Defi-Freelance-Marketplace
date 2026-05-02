import { Controller, Get, Post, Body, Param } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { ContractsService } from "./contracts.service";

class CreateContractDto {
  bidId?: string;
  jobId?: string;
  onChainJobId?: string;
  escrowAddress: string;
  totalAmount?: string;
  milestones?: Array<{ index: number; amount: string; dueDate: string; description: string }>;
}

@ApiTags("contracts")
@Controller("contracts")
export class ContractsController {
  constructor(private readonly contractsService: ContractsService) {}

  @Post()
  create(@Body() dto: CreateContractDto) {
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
