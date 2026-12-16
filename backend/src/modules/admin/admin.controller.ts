import { Body, Controller, Get, Header, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser } from '../../common/types/auth-user.type';
import { AdminService, SendTestEmailDto, UpdateUserRolesDto } from './admin.service';

@ApiTags('Admin, Finance & Support Operations')
@ApiBearerAuth()
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @RequirePermissions('billing:view')
  @Get('dashboard')
  getDashboard() {
    return this.admin.getDashboard();
  }

  @RequirePermissions('billing:export')
  @Get('finance/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="eventpulse-settlements.csv"')
  exportFinanceCsv() {
    return this.admin.exportSettlementsCsv();
  }

  @RequirePermissions('rbac:manage')
  @Patch('users/:id/roles')
  updateUserRoles(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateUserRolesDto,
  ) {
    return this.admin.updateUserRoles(actor, id, dto);
  }

  @RequirePermissions('audit:read')
  @Get('audit-logs')
  getAuditLogs(@Query('q') q?: string) {
    return this.admin.getAuditLogs(q);
  }

  @RequirePermissions('emails:inspect')
  @Get('emails')
  getEmails(@Query('q') q?: string) {
    return this.admin.getEmails(q);
  }

  @RequirePermissions('emails:send_test')
  @Post('emails/test')
  sendTestEmail(@CurrentUser() actor: AuthUser, @Body() dto: SendTestEmailDto) {
    return this.admin.sendTestEmail(actor, dto);
  }
}
