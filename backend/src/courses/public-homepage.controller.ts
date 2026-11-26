import { Controller, Get, Param, ParseIntPipe, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CourseImagesService } from './course-images.service';

@ApiTags('public homepage')
@Controller('public/homepage')
export class PublicHomepageController {
  constructor(private readonly courseImages: CourseImagesService) {}

  @Get('hero-image')
  async heroImage(@Res() response: Response) {
    return this.sendImage(0, response);
  }

  @Get('hero-image/:variant')
  async heroImageVariant(@Param('variant', ParseIntPipe) variant: number, @Res() response: Response) {
    return this.sendImage(variant, response);
  }

  private async sendImage(variant: number, response: Response) {
    const image = await this.courseImages.homepageHero(variant);
    response.set({
      'Content-Type': image.contentType,
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
      'X-Content-Type-Options': 'nosniff',
    });
    response.send(image.bytes);
  }
}
