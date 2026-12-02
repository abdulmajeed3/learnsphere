import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AnnouncementsService } from './announcements.service';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';

@Controller('announcements')
@UseGuards(JwtAuthGuard)
export class AnnouncementsController {
  constructor(private readonly service: AnnouncementsService) {}

  @Get('course/:courseId')
  findByCourse(@Param('courseId') courseId: string, @CurrentUser('id') userId: string) {
    return this.service.findByCourse(courseId, userId);
  }

  @Post('course/:courseId')
  @UseGuards(RolesGuard)
  @Roles('INSTRUCTOR')
  create(
    @Param('courseId') courseId: string,
    @CurrentUser('id') instructorId: string,
    @Body() dto: CreateAnnouncementDto,
  ) {
    return this.service.create(courseId, instructorId, dto);
  }

  @Delete(':announcementId')
  @UseGuards(RolesGuard)
  @Roles('INSTRUCTOR')
  remove(
    @Param('announcementId') announcementId: string,
    @CurrentUser('id') instructorId: string,
  ) {
    return this.service.remove(announcementId, instructorId);
  }
}
