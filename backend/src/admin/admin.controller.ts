import { Body, Controller, Get, Param, Patch, Query, UseGuards } from "@nestjs/common";
import { ApiTags, ApiBearerAuth } from "@nestjs/swagger";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { AdminService } from "./admin.service";
import { DisputesService } from "../disputes/disputes.service";
import { IsBoolean } from "class-validator";
import { DisputeResolution } from "@prisma/client";

class BanDto {
  @IsBoolean() banned: boolean;
}

@ApiTags("admin")
@Controller("admin")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN")
@ApiBearerAuth()
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly disputesService: DisputesService,
  ) {}

  @Get("users")
  users(@Query("skip") skip?: string) {
    return this.adminService.listUsers(skip ? parseInt(skip) : 0);
  }

  @Patch("users/:id/ban")
  ban(@Param("id") id: string, @Body() dto: BanDto) {
    return this.adminService.banUser(id, dto.banned);
  }

  @Get("jobs")
  jobs(@Query("skip") skip?: string) {
    return this.adminService.listJobs(skip ? parseInt(skip) : 0);
  }

  @Get("disputes")
  openDisputes() {
    return this.disputesService.listOpen();
  }

  @Patch("disputes/:id/resolve")
  resolveDispute(@Param("id") id: string, @Body() dto: { resolution: DisputeResolution }) {
    return this.disputesService.resolve(id, dto.resolution);
  }
}
