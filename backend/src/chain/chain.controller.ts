import { Controller, Get } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { ChainDeployService } from "./chain-deploy.service";

@ApiTags("chain")
@Controller("chain")
export class ChainController {
  constructor(private readonly deployService: ChainDeployService) {}

  @Get("config")
  getChainConfig() {
    const addresses = this.deployService.getAddresses();
    return {
      chainId: this.deployService.getChainId(),
      ...addresses,
    };
  }
}