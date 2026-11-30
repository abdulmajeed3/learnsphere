import { Controller, Post, Param, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { AiService } from './ai.service';
import { ChatMessageDto } from './dto/chat-message.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('ai')
@Controller('ai')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('STUDENT')
@ApiBearerAuth()
export class AiController {
  constructor(private aiService: AiService) {}

  @Post('chat/:lessonId')
  @ApiOperation({ summary: 'Ask the AI study assistant a question about a lesson' })
  chat(
    @CurrentUser() user: any,
    @Param('lessonId') lessonId: string,
    @Body() dto: ChatMessageDto,
  ) {
    return this.aiService.chat(user.id, lessonId, dto);
  }
}
