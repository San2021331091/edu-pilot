import { BadGatewayException, BadRequestException, ConflictException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from './profile.dto';

export type UploadedImageFile = { buffer: Buffer; size: number; mimetype: string; originalname: string };
type ImgBBResponse = {
  success?: boolean;
  data?: { display_url?: string; url?: string; image?: { url?: string } };
};

const profileSelect = { id: true, name: true, email: true, role: true, avatarUrl: true, createdAt: true } as const;

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async me(userId: string) {
    return this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: profileSelect });
  }

  async update(userId: string, input: UpdateProfileDto) {
    const data: { name?: string; email?: string } = {};
    if (input.name !== undefined) data.name = input.name.trim();
    if (input.email !== undefined) data.email = input.email.trim().toLowerCase();
    if (!Object.keys(data).length) throw new BadRequestException('Update your name or email to save your profile.');
    if (data.name !== undefined && data.name.length < 2) throw new BadRequestException('Your name must contain at least 2 characters.');

    try {
      return await this.prisma.user.update({ where: { id: userId }, data, select: profileSelect });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('That email address is already connected to an account.');
      }
      throw error;
    }
  }

  async uploadAvatar(userId: string, file: UploadedImageFile) {
    this.validateImage(file);
    const apiKey = process.env.IMGBB_API_KEY;
    if (!apiKey) throw new ServiceUnavailableException('Profile photo uploads are not configured on the server.');

    const form = new FormData();
    form.set('image', file.buffer.toString('base64'));
    const endpoint = new URL('https://api.imgbb.com/1/upload');
    endpoint.searchParams.set('key', apiKey);

    let response: Response;
    try {
      response = await fetch(endpoint, { method: 'POST', body: form, signal: AbortSignal.timeout(30000) });
    } catch {
      throw new BadGatewayException('ImgBB could not be reached. Please try the upload again.');
    }

    let payload: ImgBBResponse;
    try {
      payload = await response.json() as ImgBBResponse;
    } catch {
      throw new BadGatewayException('ImgBB returned an unreadable upload response.');
    }
    const imageUrl = payload.data?.display_url ?? payload.data?.url ?? payload.data?.image?.url;
    if (!response.ok || payload.success === false || !imageUrl) {
      throw new BadGatewayException('ImgBB could not save this profile photo. Please try another image.');
    }

    let safeUrl: URL;
    try { safeUrl = new URL(imageUrl); }
    catch { throw new BadGatewayException('ImgBB returned an invalid image link.'); }
    if (safeUrl.protocol !== 'https:' || safeUrl.hostname !== 'i.ibb.co') {
      throw new BadGatewayException('ImgBB returned an unsupported image link.');
    }

    return this.prisma.user.update({ where: { id: userId }, data: { avatarUrl: safeUrl.toString() }, select: profileSelect });
  }

  private validateImage(file: UploadedImageFile) {
    if (!file?.buffer?.length) throw new BadRequestException('Choose a photo to upload.');
    if (file.size > 5 * 1024 * 1024) throw new BadRequestException('Choose an image smaller than 5 MB.');

    const bytes = file.buffer;
    const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const isPng = bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const isWebp = bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP';
    const allowed = (file.mimetype === 'image/jpeg' && isJpeg)
      || (file.mimetype === 'image/png' && isPng)
      || (file.mimetype === 'image/webp' && isWebp);
    if (!allowed) throw new BadRequestException('Upload a JPEG, PNG, or WebP image.');
  }
}
