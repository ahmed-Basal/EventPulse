import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AuthUser } from '../../common/types/auth-user.type';
import { CreateOrganizationDto, InviteOrgMemberDto } from './dto/organization.dto';
import { OrganizationsService } from './organizations.service';

@ApiTags('Organizations (SaaS Workspaces)')
@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly orgs: OrganizationsService) {}

  @Public()
  @Get('plans')
  getPlans() {
    return this.orgs.getPlans();
  }

  @ApiBearerAuth()
  @Get('mine')
  listMine(@CurrentUser() user: AuthUser) {
    return this.orgs.listMyOrganizations(user);
  }

  @ApiBearerAuth()
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateOrganizationDto) {
    return this.orgs.createOrganization(user, dto);
  }

  @ApiBearerAuth()
  @Post(':id/members')
  invite(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: InviteOrgMemberDto,
  ) {
    return this.orgs.inviteMember(user, id, dto);
  }
}
