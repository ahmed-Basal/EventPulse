import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user.type';
import { CreateEventDto, ListEventsQueryDto, UpdateEventDto } from './dto/event.dto';
import { EventsService } from './events.service';

@ApiTags('Events')
@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Public()
  @Get('home')
  getHome(@CurrentUser() user?: AuthUser) {
    return this.events.getHomeData(user);
  }

  @Public()
  @Get()
  list(@Query() query: ListEventsQueryDto, @CurrentUser() user?: AuthUser) {
    return this.events.listEvents(query, user);
  }

  @Public()
  @Get(':slugOrId')
  details(@Param('slugOrId') slugOrId: string, @CurrentUser() user?: AuthUser) {
    return this.events.getEventDetails(slugOrId, user);
  }

  @ApiBearerAuth()
  @Roles(Role.ORGANIZER, Role.ADMIN)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateEventDto) {
    return this.events.createEvent(user, dto);
  }

  @ApiBearerAuth()
  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateEventDto) {
    return this.events.updateEvent(user, id, dto);
  }

  @ApiBearerAuth()
  @Post(':id/cancel')
  toggleCancel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.events.toggleCancel(user, id);
  }

  @ApiBearerAuth()
  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.events.deleteEvent(user, id);
  }

  @ApiBearerAuth()
  @Post(':id/rsvp')
  rsvp(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.events.toggleRsvp(user, id);
  }

  @ApiBearerAuth()
  @Post(':id/bookmark')
  bookmark(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.events.toggleBookmark(user, id);
  }
}
