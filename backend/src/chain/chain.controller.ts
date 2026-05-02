import { Controller, Get, Post, Param } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { ChainDeployService } from "./chain-deploy.service";
import { ChainService } from "./chain.service";
import { ContractsService } from "../contracts/contracts.service";

@ApiTags("chain")
@Controller("chain")
export class ChainController {
  constructor(
    private readonly deployService: ChainDeployService,
    private readonly chainService: ChainService,
    private readonly contractsService: ContractsService,
  ) {}

  @Get("config")
  getChainConfig() {
    const addresses = this.deployService.getAddresses();
    return {
      chainId: this.deployService.getChainId(),
      mockUSDC: addresses?.mockUSDC ?? "",
      escrowFactory: addresses?.escrowFactory ?? "",
      marketplaceRegistry: addresses?.marketplaceRegistry ?? "",
      arbitrator: addresses?.arbitrator ?? "",
      deployError: this.deployService.getLastError(),
    };
  }

  /** Force-sync an escrow contract from on-chain state and return the updated contract. */
  @Post("sync/:address")
  async syncContract(@Param("address") address: string) {
    await this.chainService.syncEscrow(address);
    return this.contractsService.findByEscrow(address);
  }
}
