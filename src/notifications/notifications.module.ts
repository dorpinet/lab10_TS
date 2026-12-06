import { Module } from '@nestjs/common';
import { BooksModule } from '../books/books.module';
import { EventsGateway } from './events.gateway';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [BooksModule],
  controllers: [NotificationsController],
  providers: [EventsGateway, NotificationsService],
  exports: [EventsGateway, NotificationsService],
})
export class NotificationsModule {}