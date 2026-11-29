import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { z } from 'zod';
import { ZodPipe } from '../common/zod.pipe';
import { UseTenant } from '../tenancy/use-tenant.decorator';
import { RequiresRole } from '../tenancy/requires-role.decorator';
import { EstablishmentsService } from './establishments.service';
import { LocationsService } from './locations.service';

const establishmentSchema = z.object({
  name: z.string().trim().min(1).max(80),
  address: z.string().max(300).optional(),
  description: z.string().max(1000).optional(),
});

const locationSchema = z.object({
  name: z.string().trim().min(1).max(80),
  establishmentId: z.string().min(1).optional(),
  parentId: z.string().min(1).optional(),
  description: z.string().max(1000).optional(),
});

const WRITE_ROLES = ['OWNER', 'ADMINISTRATOR', 'ASSET_MANAGER'] as const;

@Controller('organizations/current')
export class LocationsController {
  constructor(
    private readonly establishments: EstablishmentsService,
    private readonly locations: LocationsService,
  ) {}

  @Get('establishments')
  @UseTenant()
  listEstablishments() {
    return this.establishments.list();
  }

  @Post('establishments')
  @UseTenant()
  @RequiresRole(...WRITE_ROLES)
  createEstablishment(@Body(new ZodPipe(establishmentSchema)) body: z.infer<typeof establishmentSchema>) {
    return this.establishments.create(body);
  }

  @Patch('establishments/:id')
  @UseTenant()
  @RequiresRole(...WRITE_ROLES)
  updateEstablishment(
    @Param('id') id: string,
    @Body(new ZodPipe(establishmentSchema.partial())) body: Partial<z.infer<typeof establishmentSchema>>,
  ) {
    return this.establishments.update(id, body);
  }

  @Post('establishments/:id/archive')
  @UseTenant()
  @RequiresRole(...WRITE_ROLES)
  async archiveEstablishment(@Param('id') id: string) {
    await this.establishments.archive(id);
    return { archived: true };
  }

  @Get('locations/tree')
  @UseTenant()
  tree() {
    return this.locations.tree();
  }

  @Post('locations')
  @UseTenant()
  @RequiresRole(...WRITE_ROLES)
  createLocation(@Body(new ZodPipe(locationSchema)) body: z.infer<typeof locationSchema>) {
    return this.locations.create(body);
  }

  @Patch('locations/:id')
  @UseTenant()
  @RequiresRole(...WRITE_ROLES)
  updateLocation(
    @Param('id') id: string,
    @Body(new ZodPipe(locationSchema.partial())) body: Partial<z.infer<typeof locationSchema>>,
  ) {
    return this.locations.update(id, body);
  }

  @Post('locations/:id/archive')
  @UseTenant()
  @RequiresRole(...WRITE_ROLES)
  async archiveLocation(@Param('id') id: string) {
    await this.locations.archive(id);
    return { archived: true };
  }
}
