import { Controller, Get, Header, Param, ParseUUIDPipe, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CourseImagesService } from './course-images.service';
import { CoursesService } from './courses.service';

@ApiTags('public courses')
@Controller('public/courses')
export class PublicCoursesController {
  constructor(
    private readonly courses: CoursesService,
    private readonly courseImages: CourseImagesService,
  ) {}

  @Get()
  @Header('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
  list() {
    return this.courses.listPublic();
  }

  @Get(':courseId/image')
  async image(@Param('courseId', ParseUUIDPipe) courseId: string, @Res() response: Response) {
    const image = await this.courseImages.forPublishedCourse(courseId);
    response.set({
      'Content-Type': image.contentType,
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
      'X-Content-Type-Options': 'nosniff',
    });
    response.send(image.bytes);
  }
}
