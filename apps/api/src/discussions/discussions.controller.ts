import {
  Controller,
  Get,
  Post,
  Delete,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { DiscussionsService } from './discussions.service';
import { CreateThreadDto } from './dto/create-thread.dto';
import { CreateReplyDto } from './dto/create-reply.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('discussions')
@Controller('discussions')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class DiscussionsController {
  constructor(private discussionsService: DiscussionsService) {}

  @Get('course/:courseId')
  @ApiOperation({ summary: 'List threads for a course' })
  @ApiQuery({ name: 'page', required: false })
  listThreads(
    @CurrentUser() user: any,
    @Param('courseId') courseId: string,
    @Query('page') page?: string,
  ) {
    return this.discussionsService.listThreads(user.id, courseId, page ? +page : 1);
  }

  @Get(':threadId')
  @ApiOperation({ summary: 'Get a thread with its replies' })
  getThread(@CurrentUser() user: any, @Param('threadId') threadId: string) {
    return this.discussionsService.getThread(user.id, threadId);
  }

  @Post('course/:courseId')
  @ApiOperation({ summary: 'Create a new thread' })
  createThread(
    @CurrentUser() user: any,
    @Param('courseId') courseId: string,
    @Body() dto: CreateThreadDto,
  ) {
    return this.discussionsService.createThread(user.id, courseId, dto);
  }

  @Delete(':threadId')
  @ApiOperation({ summary: 'Delete a thread' })
  deleteThread(@CurrentUser() user: any, @Param('threadId') threadId: string) {
    return this.discussionsService.deleteThread(user.id, threadId);
  }

  @Patch(':threadId/pin')
  @ApiOperation({ summary: 'Pin or unpin a thread (instructor only)' })
  pinThread(@CurrentUser() user: any, @Param('threadId') threadId: string) {
    return this.discussionsService.pinThread(user.id, threadId, true);
  }

  @Patch(':threadId/unpin')
  @ApiOperation({ summary: 'Unpin a thread (instructor only)' })
  unpinThread(@CurrentUser() user: any, @Param('threadId') threadId: string) {
    return this.discussionsService.pinThread(user.id, threadId, false);
  }

  @Post(':threadId/replies')
  @ApiOperation({ summary: 'Post a reply to a thread' })
  createReply(
    @CurrentUser() user: any,
    @Param('threadId') threadId: string,
    @Body() dto: CreateReplyDto,
  ) {
    return this.discussionsService.createReply(user.id, threadId, dto);
  }

  @Delete('replies/:replyId')
  @ApiOperation({ summary: 'Delete a reply' })
  deleteReply(@CurrentUser() user: any, @Param('replyId') replyId: string) {
    return this.discussionsService.deleteReply(user.id, replyId);
  }

  @Patch('replies/:replyId/answer')
  @ApiOperation({ summary: 'Mark/unmark a reply as the accepted answer' })
  markAnswer(@CurrentUser() user: any, @Param('replyId') replyId: string) {
    return this.discussionsService.markAnswer(user.id, replyId);
  }
}
