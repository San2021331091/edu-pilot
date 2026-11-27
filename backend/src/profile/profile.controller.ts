import { BadRequestException, Body, Controller, Get, HttpCode, Patch, Post, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, JwtAuthGuard, AuthUser } from '../common/auth';
import { UpdateProfileDto } from './profile.dto';
import { ProfileService, UploadedImageFile } from './profile.service';

@ApiTags('profile')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('profile')
export class ProfileController {
  constructor(private readonly profile: ProfileService) {}

  @Get('me')
  me(@CurrentUser() user: AuthUser) { return this.profile.me(user.id); }

  @Patch('me')
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) { return this.profile.update(user.id, dto); }

  @Post('avatar')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('image', { limits: { fileSize: 5 * 1024 * 1024 } }))
  avatar(@CurrentUser() user: AuthUser, @UploadedFile() file?: UploadedImageFile) {
    if (!file) throw new BadRequestException('Choose a photo to upload.');
    return this.profile.uploadAvatar(user.id, file);
  }
}
