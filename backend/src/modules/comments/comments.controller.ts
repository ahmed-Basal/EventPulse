import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AuthUser } from '../../common/types/auth-user.type';
import { CommentsService, CreateCommentDto } from './comments.service';

@ApiTags('Comments (Live Q&A)')
@Controller()
export class CommentsController {
  constructor(private readonly comments: CommentsService) {}

  @Public()
  @Get('events/:eventId/comments')
  list(@Param('eventId') eventId: string) {
    return this.comments.list(eventId);
  }

  @ApiBearerAuth()
  @Post('events/:eventId/comments')
  create(
    @CurrentUser() user: AuthUser,
    @Param('eventId') eventId: string,
    @Body() dto: CreateCommentDto,
  ) {
    return this.comments.create(user, eventId, dto);
  }

  @ApiBearerAuth()
  @Patch('comments/:id/pin')
  togglePin(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.comments.togglePin(user, id);
  }

  @ApiBearerAuth()
  @Delete('comments/:id')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.comments.remove(user, id);
  }
}
