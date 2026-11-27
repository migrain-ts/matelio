import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import { defer, type Observable } from 'rxjs';
import { TenantContext } from './tenant.context';
import type { TenantedRequest } from './tenant.guard';

@Injectable()
export class TenantInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<TenantedRequest>();
    const tenant = request.tenant;
    if (!tenant) {
      return next.handle();
    }
    return defer(() => TenantContext.run(tenant, () => next.handle()));
  }
}
