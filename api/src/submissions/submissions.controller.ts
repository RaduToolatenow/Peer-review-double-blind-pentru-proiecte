import {
  ArgumentsHost,
  Body,
  Catch,
  Controller,
  ExceptionFilter,
  Get,
  Param,
  ParseUUIDPipe,
  PayloadTooLargeException,
  Put,
  Req,
  Res,
  UploadedFile,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Request, Response } from 'express';
import { AuthenticatedRequest, Roles, SessionGuard } from '../auth/session.guard';
import { Role } from '../generated/prisma/enums';
import { langOf } from '../i18n/lang';
import { msg, translate } from '../i18n/messages';
import { MAX_ZIP_BYTES } from './file-type';
import { SubmissionDto, UploadedFileData } from './submission.dto';
import { SubmissionsService } from './submissions.service';
import { UploadSlot } from './upload-queue';

/** Multer's own message is generic; answer with ours, in the request's language (D-037). Multer stops at the ZIP limit (D-032). */
@Catch(PayloadTooLargeException)
class FileTooLargeFilter implements ExceptionFilter {
  catch(_: PayloadTooLargeException, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const message = translate(msg('submissions.uploadTooLarge'), langOf(http.getRequest<Request>()));
    http.getResponse<Response>().status(413).json({ statusCode: 413, message, error: 'Payload Too Large' });
  }
}

@Controller()
@UseGuards(SessionGuard)
export class SubmissionsController {
  constructor(private readonly submissions: SubmissionsService) {}

  @Get('my/assignments')
  @Roles(Role.STUDENT)
  myAssignments(@Req() request: AuthenticatedRequest) {
    return this.submissions.myAssignments(request.user.id);
  }

  /** D-040: "De evaluat", the student's reviews per assignment. `my/reviews/:id` is in ReviewsController. */
  @Get('my/reviews')
  @Roles(Role.STUDENT)
  myReviews(@Req() request: AuthenticatedRequest) {
    return this.submissions.myReviews(request.user.id);
  }

  @Put('my/assignments/:id/submission')
  @Roles(Role.STUDENT)
  @UseFilters(FileTooLargeFilter)
  // D-044: UploadSlot first, so the file is read only when its turn comes.
  @UseInterceptors(UploadSlot, FileInterceptor('file', { limits: { fileSize: MAX_ZIP_BYTES, files: 1 } }))
  submit(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SubmissionDto,
    @UploadedFile() file: UploadedFileData | undefined,
  ) {
    return this.submissions.submit(request.user.id, id, body, file);
  }

  @Get('submissions/:id/file')
  async file(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() response: Response,
  ): Promise<void> {
    const file = await this.submissions.download(request.user.id, id);
    response
      .set({
        'Content-Type': file.contentType,
        'Content-Disposition': `attachment; filename="${file.fileName}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      })
      .send(file.data);
  }
}
