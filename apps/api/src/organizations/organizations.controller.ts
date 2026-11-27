import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import type { User } from '@matelio/database';
import { ZodPipe } from '../common/zod.pipe';
import { SessionGuard } from '../auth/session.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { OrganizationsService } from './organizations.service';

const createOrganizationSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Get()
  @UseGuards(SessionGuard)
  list(@CurrentUser() user: User) {
    return this.organizations.listForUser(user.id);
  }

  @Post()
  @UseGuards(SessionGuard)
  create(
    @CurrentUser() user: User,
    @Body(new ZodPipe(createOrganizationSchema)) body: z.infer<typeof createOrganizationSchema>,
  ) {
    return this.organizations.createForUser(user.id, body.name);
  }
}
