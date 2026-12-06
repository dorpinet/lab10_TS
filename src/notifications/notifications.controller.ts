import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  MessageEvent,
  Param,
  ParseUUIDPipe,
  Post,
  Sse,
} from '@nestjs/common';
import { interval, map, Observable } from 'rxjs';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../users/enums/role.enum';
import { StockArrivedDto } from './dto/stock-arrived.dto';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Public()
  @Sse('events/stream')
  stream(): Observable<MessageEvent> {
    return interval(5000).pipe(
      map((tick) => ({
        data: { tick, ...this.notificationsService.getStats() },
      })),
    );
  }

  @Roles(Role.Editor, Role.Admin)
  @Post('preorders/:bookId/stock-arrived')
  @HttpCode(HttpStatus.OK)
  stockArrived(
    @Param('bookId', ParseUUIDPipe) bookId: string,
    @Body() dto: StockArrivedDto,
  ): Promise<{ room: string; subscribers: number }> {
    return this.notificationsService.notifyStockArrived(bookId, dto.copies);
  }
}