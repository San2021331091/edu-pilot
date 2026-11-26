import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const status = exception instanceof HttpException ? exception.getStatus() : 500;
    const body = exception instanceof HttpException ? exception.getResponse() : undefined;
    const suppliedMessage = typeof body === 'string' ? body : body && typeof body === 'object' && 'message' in body ? (body as { message?: unknown }).message : undefined;
    const message = status >= 500 && !(exception instanceof HttpException) ? 'The request could not be completed. Please try again.' : suppliedMessage ?? 'Request failed.';
    if (status >= 500) this.logger.error(`Unhandled API error: ${request.method} ${request.path} (${exception instanceof Error ? exception.name : 'unknown'})`);
    response.status(status).json({ statusCode: status, message, timestamp: new Date().toISOString(), path: request.path });
  }
}
