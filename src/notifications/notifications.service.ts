import { Injectable } from '@nestjs/common';
import { BooksService } from '../books/books.service';
import { EventsGateway } from './events.gateway';
import { roomOf, STOCK_EVENT } from './notifications.constants';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly eventsGateway: EventsGateway,
    private readonly booksService: BooksService,
  ) {}

  async notifyStockArrived(
    bookId: string,
    copies?: number,
  ): Promise<{ room: string; subscribers: number }> {
    const book = await this.booksService.findOne(bookId);
    const room = roomOf(bookId);
    this.eventsGateway.emitToRoom(room, STOCK_EVENT, {
      bookId,
      title: book.title,
      copies: copies ?? null,
      at: new Date().toISOString(),
    });
    return { room, subscribers: await this.eventsGateway.roomSize(room) };
  }

  getStats(): { status: string; clients: number; serverTime: string } {
    return {
      status: 'ok',
      clients: this.eventsGateway.clientsCount(),
      serverTime: new Date().toISOString(),
    };
  }
}