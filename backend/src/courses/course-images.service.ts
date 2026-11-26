import { BadGatewayException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type CourseImage = { bytes: Buffer; contentType: string };

type CloudflareImageResponse = {
  success?: boolean;
  result?: string | { image?: string };
  image?: string;
};

@Injectable()
export class CourseImagesService {
  private readonly cache = new Map<string, CourseImage>();
  private readonly inFlight = new Map<string, Promise<CourseImage>>();

  constructor(private readonly prisma: PrismaService) {}

  async forPublishedCourse(courseId: string): Promise<CourseImage> {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, status: 'PUBLISHED' },
      select: { id: true, title: true, description: true, updatedAt: true },
    });
    if (!course) throw new NotFoundException('Published course not found.');

    const cacheKey = `${course.id}:${course.updatedAt.getTime()}`;
    const cached = this.cache.get(cacheKey);
    if (cached) return cached;

    const existingRequest = this.inFlight.get(cacheKey);
    if (existingRequest) return existingRequest;

    const request = this.generate(course.title, course.description)
      .then((image) => {
        this.cache.set(cacheKey, image);
        while (this.cache.size > 24) {
          const oldestKey = this.cache.keys().next().value;
          if (oldestKey) this.cache.delete(oldestKey);
        }
        return image;
      })
      .finally(() => this.inFlight.delete(cacheKey));

    this.inFlight.set(cacheKey, request);
    return request;
  }

  private async generate(title: string, description: string): Promise<CourseImage> {
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken = process.env.CLOUDFLARE_API_TOKEN;
    if (!accountId || !apiToken) {
      throw new ServiceUnavailableException('Course artwork is not configured on the server.');
    }

    const courseTitle = this.cleanText(title, 140);
    const courseDescription = this.cleanText(description, 320);
    const prompt = [
      'Create a polished, vivid editorial cover illustration for an online learning course.',
      `Course subject: ${courseTitle}.`,
      courseDescription ? `Key ideas to visualize: ${courseDescription}.` : '',
      'Use one clear, elegant subject with a warm orange accent, rich complementary colors, soft studio lighting, and a premium educational magazine look.',
      'Landscape composition, edge to edge artwork, suitable for a small course-card crop.',
      'Do not include any text, letters, numbers, logos, watermarks, or UI elements.',
    ].filter(Boolean).join(' ');

    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/@cf/black-forest-labs/flux-1-schnell`;
    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, steps: 4 }),
        signal: AbortSignal.timeout(90000),
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'TimeoutError') {
        throw new BadGatewayException('Cloudflare Workers AI took too long to generate course artwork.');
      }
      throw new BadGatewayException('Cloudflare Workers AI could not be reached for course artwork.');
    }

    const responseType = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    if (!response.ok) {
      throw new BadGatewayException(`Cloudflare Workers AI could not generate course artwork (HTTP ${response.status}).`);
    }

    if (responseType?.startsWith('image/')) {
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length < 16) throw new BadGatewayException('Cloudflare Workers AI returned an empty image.');
      return { bytes, contentType: this.detectImageType(bytes, responseType) };
    }

    let payload: CloudflareImageResponse;
    try {
      payload = await response.json() as CloudflareImageResponse;
    } catch {
      throw new BadGatewayException('Cloudflare Workers AI returned an unreadable image response.');
    }

    const imageBase64 = typeof payload.result === 'string'
      ? payload.result
      : payload.result?.image ?? payload.image;
    if (!imageBase64 || payload.success === false) {
      throw new BadGatewayException('Cloudflare Workers AI returned no course artwork.');
    }

    const bytes = Buffer.from(imageBase64, 'base64');
    if (bytes.length < 16) throw new BadGatewayException('Cloudflare Workers AI returned an invalid image.');
    return { bytes, contentType: this.detectImageType(bytes, 'image/png') };
  }

  private cleanText(value: string, maxLength: number) {
    return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
  }

  private detectImageType(bytes: Buffer, fallback: string) {
    if (bytes[0] === 0x89 && bytes.subarray(1, 4).toString('ascii') === 'PNG') return 'image/png';
    if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'image/jpeg';
    if (bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
    return fallback;
  }
}
