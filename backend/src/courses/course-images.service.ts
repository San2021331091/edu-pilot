import { BadGatewayException, BadRequestException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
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
    const prompt = this.coursePrompt(course.title, course.description);
    return this.cachedImage(cacheKey, prompt);
  }

  async homepageHero(variant = 0): Promise<CourseImage> {
    const prompts = [
      [
        'Create a photorealistic hero photograph for a warm, modern education brand.',
        'Show a cheerful young South Asian adult woman student with long dark hair, wearing a vivid orange hoodie, seated at a desk and leaning one cheek lightly on her hand while looking slightly up and left with an optimistic smile.',
        'An open silver laptop sits in the foreground to her right, with a small stack of colorful study books along the desk.',
        'Use bright natural daylight, a creamy white and amber palette, a softly glowing learning studio, and premium editorial campaign photography.',
        'Wide horizontal composition; keep the woman and laptop in the right half of the frame with a softly lit, uncluttered left edge for a clean blend into the page.',
        'Natural face, skin, and hands. No text, letters, logos, watermarks, illustration, or cartoon styling.',
      ].join(' '),
      [
        'Create a photorealistic hero photograph for the same warm, modern education brand.',
        'Show a smiling young South Asian adult woman student with long dark hair and a vivid orange hoodie, writing in an open notebook beside her silver laptop at a bright study desk.',
        'She glances toward the camera with a confident, curious expression; include a few colorful books and a glass of water, with soft morning light through a window.',
        'Use creamy whites, warm amber, and orange accents with premium editorial campaign photography.',
        'Wide composition with the student and laptop on the right half and a softly lit, uncluttered left edge for a clean blend into the page.',
        'Natural face, skin, and hands. No text, letters, logos, watermarks, illustration, or cartoon styling.',
      ].join(' '),
      [
        'Create a photorealistic hero photograph for the same warm, modern education brand.',
        'Show a joyful young South Asian adult woman student in a vivid orange hoodie using her laptop at a cozy, bright library table, one hand resting beside an open notebook.',
        'Place colorful study books nearby and soft golden window light behind her; she looks toward the laptop with an inspired smile.',
        'Use creamy whites, warm amber, and orange accents with premium editorial campaign photography.',
        'Wide composition with the student and laptop on the right half and a softly lit, uncluttered left edge for a clean blend into the page.',
        'Natural face, skin, and hands. No text, letters, logos, watermarks, illustration, or cartoon styling.',
      ].join(' '),
      [
        'Create a photorealistic hero photograph for the same warm, modern education brand.',
        'Show a focused young South Asian adult woman student with long dark hair and a vivid orange hoodie, wearing simple headphones while learning at her laptop.',
        'Place an open notebook and a few bright study books on the desk; she smiles as if she has just understood a challenging idea.',
        'Use bright window light, creamy whites, warm amber, and orange accents with premium editorial campaign photography.',
        'Wide composition with the student and laptop on the right half and a softly lit, uncluttered left edge for a clean blend into the page.',
        'Natural face, skin, and hands. No text, letters, logos, watermarks, illustration, or cartoon styling.',
      ].join(' '),
      [
        'Create a photorealistic hero photograph for the same warm, modern education brand.',
        'Show a confident young South Asian adult woman student wearing a vivid orange hoodie, sketching a colorful idea map in a notebook beside her open laptop.',
        'Include a tidy stack of books and a small green plant on the desk, with a bright, sunlit study space and a hopeful smile.',
        'Use creamy whites, warm amber, and orange accents with premium editorial campaign photography.',
        'Wide composition with the student and laptop on the right half and a softly lit, uncluttered left edge for a clean blend into the page.',
        'Natural face, skin, and hands. No text, letters, logos, watermarks, illustration, or cartoon styling.',
      ].join(' '),
    ];
    if (!Number.isInteger(variant) || variant < 0 || variant >= prompts.length) {
      throw new BadRequestException('Choose a valid homepage banner image.');
    }
    return this.cachedImage(`homepage-hero:v2:${variant}`, prompts[variant]);
  }

  private cachedImage(cacheKey: string, prompt: string): Promise<CourseImage> {
    const cached = this.cache.get(cacheKey);
    if (cached) return Promise.resolve(cached);

    const existingRequest = this.inFlight.get(cacheKey);
    if (existingRequest) return existingRequest;

    const request = this.generate(prompt)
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

  private coursePrompt(title: string, description: string) {
    const courseTitle = this.cleanText(title, 140);
    const courseDescription = this.cleanText(description, 320);
    return [
      'Create a polished, vivid editorial cover illustration for an online learning course.',
      `Course subject: ${courseTitle}.`,
      courseDescription ? `Key ideas to visualize: ${courseDescription}.` : '',
      'Use one clear, elegant subject with a warm orange accent, rich complementary colors, soft studio lighting, and a premium educational magazine look.',
      'Landscape composition, edge to edge artwork, suitable for a small course-card crop.',
      'Do not include any text, letters, numbers, logos, watermarks, or UI elements.',
    ].filter(Boolean).join(' ');
  }

  private async generate(prompt: string): Promise<CourseImage> {
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken = process.env.CLOUDFLARE_API_TOKEN;
    if (!accountId || !apiToken) {
      throw new ServiceUnavailableException('Homepage and course artwork are not configured on the server.');
    }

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
