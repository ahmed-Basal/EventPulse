import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  namespace: '/comments',
  cors: {
    origin: true,
    credentials: true,
  },
})
export class CommentsGateway {
  @WebSocketServer()
  server!: Server;

  @SubscribeMessage('joinEvent')
  handleJoinEvent(@ConnectedSocket() client: Socket, @MessageBody() payload: { eventId: string }) {
    if (payload?.eventId) {
      client.join(`event:${payload.eventId}`);
    }
    return { joined: payload?.eventId };
  }

  @SubscribeMessage('leaveEvent')
  handleLeaveEvent(@ConnectedSocket() client: Socket, @MessageBody() payload: { eventId: string }) {
    if (payload?.eventId) {
      client.leave(`event:${payload.eventId}`);
    }
  }

  broadcastCommentCreated(eventId: string, comment: any) {
    this.server?.to(`event:${eventId}`).emit('commentCreated', comment);
  }

  broadcastCommentDeleted(eventId: string, commentId: string) {
    this.server?.to(`event:${eventId}`).emit('commentDeleted', { id: commentId });
  }
}
