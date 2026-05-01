import { Module } from "@nestjs/common";
import { BidsService } from "./bids.service";
import { BidsController } from "./bids.controller";
import { JobsModule } from "../jobs/jobs.module";
import { MessagingModule } from "../messaging/messaging.module";

@Module({
  imports: [JobsModule, MessagingModule],
  providers: [BidsService],
  controllers: [BidsController],
  exports: [BidsService],
})
export class BidsModule {}
