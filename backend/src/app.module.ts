import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AuthModule } from "./auth/auth.module";
import { UsersModule } from "./users/users.module";
import { JobsModule } from "./jobs/jobs.module";
import { BidsModule } from "./bids/bids.module";
import { ContractsModule } from "./contracts/contracts.module";
import { MessagingModule } from "./messaging/messaging.module";
import { ReviewsModule } from "./reviews/reviews.module";
import { DisputesModule } from "./disputes/disputes.module";
import { AdminModule } from "./admin/admin.module";
import { IpfsModule } from "./ipfs/ipfs.module";
import { ChainModule } from "./chain/chain.module";
import { PrismaModule } from "./prisma.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    UsersModule,
    JobsModule,
    BidsModule,
    ContractsModule,
    MessagingModule,
    ReviewsModule,
    DisputesModule,
    AdminModule,
    IpfsModule,
    ChainModule,
  ],
})
export class AppModule {}
