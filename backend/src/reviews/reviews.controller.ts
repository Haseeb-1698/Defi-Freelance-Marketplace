import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { ApiTags, ApiBearerAuth } from "@nestjs/swagger";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { ReviewsService } from "./reviews.service";
import { IsString, IsNumber, Min, Max, IsOptional } from "class-validator";

class CreateReviewDto {
  @IsString() contractId: string;
  @IsString() toId: string;
  @IsNumber() @Min(1) @Max(5) rating: number;
  @IsOptional() @IsString() text?: string;
}

@ApiTags("reviews")
@Controller("reviews")
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  create(@CurrentUser() user: any, @Body() dto: CreateReviewDto) {
    return this.reviewsService.create(user.id, dto.contractId, dto.toId, dto.rating, dto.text);
  }

  @Get("user/:id")
  listForUser(@Param("id") id: string) {
    return this.reviewsService.listForUser(id);
  }
}
