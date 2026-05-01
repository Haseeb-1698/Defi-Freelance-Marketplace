import { Controller, Get, Param, Query, UseGuards } from "@nestjs/common";
import { ApiTags, ApiBearerAuth } from "@nestjs/swagger";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { MessagingService } from "./messaging.service";

@ApiTags("messaging")
@Controller("messaging")
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class MessagingController {
  constructor(private readonly messagingService: MessagingService) {}

  @Get("conversations")
  list(@CurrentUser() user: any) {
    return this.messagingService.listConversations(user.id);
  }

  @Get("conversations/:id/messages")
  messages(
    @Param("id") id: string,
    @Query("before") before?: string,
    @Query("take") take?: string,
  ) {
    return this.messagingService.getMessages(id, take ? parseInt(take) : 50, before);
  }
}
