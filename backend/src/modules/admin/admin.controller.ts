import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user.type';
import { AdminService, SendTestEmailDto, UpdateUserRolesDto } from './admin.service';

@ApiTags('Admin Command Center')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('dashboard')
  getDashboard() {
    return this.admin.getDashboard();
  }

  @Patch('users/:id/roles')
  updateUserRoles(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateUserRolesDto,
  ) {
    return this.admin.updateUserRoles(actor, id, dto);
  }

  @Get('audit-logs')
  getAuditLogs(@Query('q') q?: string) {
    return this.admin.getAuditLogs(q);
  }

  @Get('emails')
  getEmails(@Query('q') q?: string) {
    return this.admin.getEmails(q);
  }

  @Post('emails/test')
  sendTestEmail(@CurrentUser() actor: AuthUser, @Body() dto: SendTestEmailDto) {
    return this.admin.sendTestEmail(actor, dto);
  }
}
