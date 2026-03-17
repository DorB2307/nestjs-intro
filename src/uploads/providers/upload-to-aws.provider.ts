import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3 } from 'aws-sdk';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';

const UPLOAD_TIMEOUT_MS = 30_000;

@Injectable()
export class UploadToAwsProvider {
  constructor(private readonly configService: ConfigService) {}

  public async fileUpload(file: Express.Multer.File) {
    const bucket = this.configService.get<string>('appConfig.awsBucketName');
    const region = this.configService.get<string>('appConfig.awsRegion');
    const accessKeyId = this.configService.get<string>('appConfig.awsAccessKeyId');
    const secretAccessKey = this.configService.get<string>('appConfig.awsSecretAccessKey');

    if (!bucket || !region) {
      throw new BadRequestException(
        'AWS upload is not configured. Set AWS_PUBLIC_BUCKET_NAME and AWS_REGION (and optionally AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY) in your environment.',
      );
    }

    const s3 = new S3({
      region,
      ...(accessKeyId && secretAccessKey && { credentials: { accessKeyId, secretAccessKey } }),
    });

    try {
      const uploadRes = await Promise.race([
        s3
          .upload({
            Bucket: bucket,
            Key: this.generateFileName(file),
            Body: file.buffer,
            ContentType: file.mimetype,
          })
          .promise(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Upload timed out after 30 seconds')), UPLOAD_TIMEOUT_MS),
        ),
      ]);
      return uploadRes.Key;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new BadRequestException(`S3 upload failed: ${message}`);
    }
  }

  private generateFileName(file: Express.Multer.File) {
    const name = file.originalname.split('.')[0].replace(/\s/g, '').trim();
    const extension = path.extname(file.originalname);
    const timestamp = new Date().getTime().toString().trim();
    return `${name}-${timestamp}-${uuidv4()}${extension}`;
  }
}
