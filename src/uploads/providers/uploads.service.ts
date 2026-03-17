import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { UploadToAwsProvider } from './upload-to-aws.provider';
import { Upload } from '../upload.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { UploadFile } from '../interfaces/upload-file.interface';
import { fileTypes } from '../enums/file-types.enum';

@Injectable()
export class UploadsService {
  constructor(
    private readonly uploadToAwsProvider: UploadToAwsProvider,

    @InjectRepository(Upload)
    private readonly uploadRepository: Repository<Upload>,

    private readonly configService: ConfigService,
  ) {}

  public async uploadFile(file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file provided. Send the file as multipart/form-data with field name "file".');
    }
    if(!['image/jpeg', 'image/png', 'image/jpg', 'image/gif'].includes(file.mimetype)) {
      throw new BadRequestException('Mime type not supported');
    }

    try {
      const name = await this.uploadToAwsProvider.fileUpload(file);

      const uploadFile: UploadFile = {
        name: name,
        path: `https://${this.configService.get('appConfig.awsCloudfrontUrl')}/${name}`,
        type: fileTypes.IMAGE,
        mime: file.mimetype,
        size: file.size,
      };

      const upload = this.uploadRepository.create(uploadFile);
      return await this.uploadRepository.save(upload);
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new ConflictException(error);
    }
  }
}
