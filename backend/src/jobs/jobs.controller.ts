import { Body, Controller, Get, Param, Post, Query, UseGuards } from "@nestjs/common";
import { ApiTags, ApiBearerAuth } from "@nestjs/swagger";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { JobsService } from "./jobs.service";
import { IsString, IsNumber, IsArray, IsOptional } from "class-validator";
import { JobStatus } from "@prisma/client";

class CreateJobDto {
  @IsString() title: string;
  @IsString() description: string;
  @IsNumber() budget: number;
  @IsString() category: string;
  @IsArray() skills: string[];
}

@ApiTags("jobs")
@Controller("jobs")
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Get()
  list(@Query() query: { category?: string; skills?: string; search?: string; status?: JobStatus }) {
    return this.jobsService.list({
      category: query.category,
      skills: query.skills,
      search: query.search,
      status: query.status,
    });
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.jobsService.findById(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  create(@CurrentUser() user: any, @Body() dto: CreateJobDto) {
    return this.jobsService.create(user.id, dto);
  }
}
