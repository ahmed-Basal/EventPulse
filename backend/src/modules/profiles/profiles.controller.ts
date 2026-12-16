import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AuthUser } from '../../common/types/auth-user.type';
import { ProfilesService, UpdateProfileDto } from './profiles.service';

@ApiTags('Profiles')
@Controller('profiles')
export class ProfilesController {
  constructor(private readonly profiles: ProfilesService) {}

  @Public()
  @Get(':username')
  getProfile(@Param('username') username: string, @CurrentUser() user?: AuthUser) {
    return this.profiles.getProfile(username, user);
  }

  @ApiBearerAuth()
  @Patch('me')
  updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.profiles.updateMyProfile(user, dto);
  }

  @ApiBearerAuth()
  @Post(':username/follow')
  toggleFollow(@CurrentUser() user: AuthUser, @Param('username') username: string) {
    return this.profiles.toggleFollow(user, username);
  }
}
