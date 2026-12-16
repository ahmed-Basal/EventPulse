import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AuthUser } from '../../common/types/auth-user.type';
import { CheckInTicketDto, CreateTicketCheckoutDto, SubscribeWorkspaceDto } from './dto/payment.dto';
import { PaymentsService } from './payments.service';

@ApiTags('Payments & Stripe Billing')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Public()
  @Get('config')
  getPaymentConfig() {
    return {
      stripeLive: this.payments.isStripeLive(),
      mode: this.payments.isStripeLive() ? 'stripe' : 'sandbox',
    };
  }

  @ApiBearerAuth()
  @Post('checkout')
  createCheckout(@CurrentUser() user: AuthUser, @Body() dto: CreateTicketCheckoutDto) {
    return this.payments.createTicketCheckout(user, dto);
  }

  @ApiBearerAuth()
  @Get('orders/mine')
  getMyOrders(@CurrentUser() user: AuthUser) {
    return this.payments.getMyOrders(user);
  }

  @ApiBearerAuth()
  @Get('orders/:id')
  getOrder(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.payments.getOrderStatus(user, id);
  }

  @ApiBearerAuth()
  @Post('orders/:id/sandbox-complete')
  sandboxComplete(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.payments.completeSandboxOrder(user, id);
  }

  @ApiBearerAuth()
  @Post('orders/:id/refund')
  refund(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.payments.refundOrder(user, id);
  }

  @ApiBearerAuth()
  @RequirePermissions('tickets:checkin')
  @Get('checkin/recent')
  getRecentCheckIns(@CurrentUser() user: AuthUser) {
    return this.payments.getRecentCheckIns(user);
  }

  @ApiBearerAuth()
  @RequirePermissions('tickets:checkin')
  @Post('checkin')
  checkIn(@CurrentUser() user: AuthUser, @Body() dto: CheckInTicketDto) {
    return this.payments.checkInByCode(user, dto);
  }

  @ApiBearerAuth()
  @Post('workspaces/:organizationId/subscribe')
  subscribeWorkspace(
    @CurrentUser() user: AuthUser,
    @Param('organizationId') organizationId: string,
    @Body() dto: SubscribeWorkspaceDto,
  ) {
    return this.payments.subscribeWorkspace(user, organizationId, dto);
  }

  @Public()
  @HttpCode(200)
  @Post('webhook')
  webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature?: string,
  ) {
    return this.payments.handleStripeWebhook(req.rawBody as Buffer, signature);
  }
}
