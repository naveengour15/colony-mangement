import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import { AuthPayload } from '../../common/entities';
import { JwtAuthGuard } from '../../common/guards/auth.guards';
import { EmailLoginDto, RefreshTokenDto, RegisterResidentDto, UserLoginDto } from './auth.dto';
import { AuthService } from './auth.service';

@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('auth/login')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  loginUser(@Body() dto: UserLoginDto) {
    return this.authService.loginUser(dto);
  }

  @Post('auth/register')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  registerResident(@Body() dto: RegisterResidentDto) {
    return this.authService.registerResident(dto);
  }

  @Post('auth/refresh')
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @Get('auth/me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthPayload) {
    return this.authService.me(user);
  }

  @Post('tenant-admin/auth/login')
  @Throttle({ default: { limit: 6, ttl: 60000 } })
  loginTenantAdmin(@Body() dto: EmailLoginDto) {
    return this.authService.loginTenantAdmin(dto);
  }

  @Post('super-admin/auth/login')
  @Throttle({ default: { limit: 6, ttl: 60000 } })
  loginSuperAdmin(@Body() dto: EmailLoginDto) {
    return this.authService.loginSuperAdmin(dto);
  }
}
