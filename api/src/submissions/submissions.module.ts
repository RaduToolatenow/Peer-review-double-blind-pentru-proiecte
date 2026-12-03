import { Module } from '@nestjs/common';
import { createFileStore, FILE_STORE } from './file-store';
import { SubmissionsController } from './submissions.controller';
import { SubmissionsService } from './submissions.service';
import { UploadQueue, UploadSlot } from './upload-queue';

@Module({
  controllers: [SubmissionsController],
  providers: [SubmissionsService, UploadQueue, UploadSlot, { provide: FILE_STORE, useFactory: createFileStore }],
})
export class SubmissionsModule {}
