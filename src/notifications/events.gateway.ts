import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ROOM_RE } from './notifications.constants';

@WebSocketGateway({ cors: { origin: '*' } })
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(EventsGateway.name);

  @WebSocketServer()
  server: Server;

  handleConnection(client: Socket): void {
    this.logger.log(`client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`client disconnected: ${client.id}`);
  }

  @SubscribeMessage('ping')
  handlePing(@ConnectedSocket() client: Socket): void {
    client.emit('pong', { ts: new Date().toISOString() });
  }

  @SubscribeMessage('broadcastNotification')
  handleBroadcast(@MessageBody() data: string): void {
    if (typeof data !== 'string' || !data.trim()) {
      return;
    }
    this.server.emit('globalAlert', data.trim().slice(0, 500));
  }

  @SubscribeMessage('joinRoom')
  async handleJoin(
    @MessageBody('roomId') roomId: string,
    @ConnectedSocket() client: Socket,
  ): Promise<void> {
    if (typeof roomId !== 'string' || !ROOM_RE.test(roomId)) {
      client.emit('roomError', { roomId, reason: 'invalid room id' });
      return;
    }
    await client.join(roomId);
    this.logger.log(`client ${client.id} joined room: ${roomId}`);
    client.emit('joined', { roomId });
  }

  @SubscribeMessage('leaveRoom')
  async handleLeave(
    @MessageBody('roomId') roomId: string,
    @ConnectedSocket() client: Socket,
  ): Promise<void> {
    if (typeof roomId !== 'string' || !ROOM_RE.test(roomId)) {
      client.emit('roomError', { roomId, reason: 'invalid room id' });
      return;
    }
    await client.leave(roomId);
    this.logger.log(`client ${client.id} left room: ${roomId}`);
    client.emit('left', { roomId });
  }

  emitToRoom(roomId: string, event: string, data: unknown): void {
    this.server.to(roomId).emit(event, data);
    this.logger.log(`emitted ${event} to room: ${roomId}`);
  }

  async roomSize(roomId: string): Promise<number> {
    return (await this.server.in(roomId).fetchSockets()).length;
  }

  clientsCount(): number {
    return this.server.sockets.sockets.size;
  }
}