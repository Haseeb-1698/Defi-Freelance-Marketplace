import { Module } from "@nestjs/common";
import { AdminController } from "./admin.controller";
import { AdminService } from "./admin.service";
import { DisputesModule } from "../disputes/disputes.module";

@Module({
  imports: [DisputesModule],
  providers: [AdminService],
  controllers: [AdminController],
})
export class AdminModule {}
