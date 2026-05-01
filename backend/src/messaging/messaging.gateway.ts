import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
} from "@nestjs/websockets";
import { Server, Socket } from "socket.io";
import { JwtService } from "@nestjs/jwt";
import { MessagingService } from "./messaging.service";

@WebSocketGateway({ cors: { origin: "*" } })
export class MessagingGateway implements OnGatewayConnection {
  @WebSocketServer() server: Server;

  constructor(
    private readonly messagingService: MessagingService,
    private readonly jwtService: JwtService,
  ) {}

  handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth?.token;
      const payload = this.jwtService.verify(token);
      client.data.userId = payload.sub;
    } catch {
      client.disconnect();
    }
  }

  @SubscribeMessage("joinConversation")
  joinConversation(@ConnectedSocket() client: Socket, @MessageBody() conversationId: string) {
    client.join(`conv:${conversationId}`);
  }

  @SubscribeMessage("sendMessage")
  async sendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId: string; body: string; attachmentCid?: string },
  ) {
    const message = await this.messagingService.createMessage(
      data.conversationId,
      client.data.userId,
      data.body,
      data.attachmentCid,
    );
    this.server.to(`conv:${data.conversationId}`).emit("newMessage", message);
    return message;
  }

  emitContractEvent(escrowAddress: string, event: string, data: any) {
    this.server.emit(`escrow:${escrowAddress.toLowerCase()}`, { event, data });
  }
}
