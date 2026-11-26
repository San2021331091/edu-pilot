import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CourseImagesService } from './course-images.service';
import { CoursesController } from './courses.controller';
import { CoursesService } from './courses.service';
import { PublicHomepageController } from './public-homepage.controller';
import { PublicCoursesController } from './public-courses.controller';

@Module({ imports: [AuthModule], controllers: [CoursesController, PublicCoursesController, PublicHomepageController], providers: [CoursesService, CourseImagesService], exports: [CoursesService] })
export class CoursesModule {}
