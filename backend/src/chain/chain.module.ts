import { Module } from "@nestjs/common";
import { ChainService } from "./chain.service";
import { ChainDeployService } from "./chain-deploy.service";
import { ChainController } from "./chain.controller";
import { ContractsModule } from "../contracts/contracts.module";
import { JobsModule } from "../jobs/jobs.module";

@Module({
  imports: [ContractsModule, JobsModule],
  controllers: [ChainController],
  providers: [ChainService, ChainDeployService],
  exports: [ChainService, ChainDeployService],
})
export class ChainModule {}
