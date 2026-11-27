import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { z } from 'zod';
import { Role } from '@matelio/database';
import { ZodPipe } from '../common/zod.pipe';
import { UseTenant } from '../tenancy/use-tenant.decorator';
import { RequiresRole } from '../tenancy/requires-role.decorator';
import { MembersService } from './members.service';

const inviteSchema = z.object({
  email: z.string().email(),
  role: z.nativeEnum(Role),
});

const changeRoleSchema = z.object({
  role: z.nativeEnum(Role),
});

@Controller('organizations/current/members')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get()
  @UseTenant()
  list() {
    return this.members.listCurrent();
  }

  @Post('invitations')
  @UseTenant()
  @RequiresRole('OWNER', 'ADMINISTRATOR')
  invite(@Body(new ZodPipe(inviteSchema)) body: z.infer<typeof inviteSchema>) {
    return this.members.invite(body.email, body.role);
  }

  @Patch(':memberId')
  @UseTenant()
  @RequiresRole('OWNER', 'ADMINISTRATOR')
  async changeRole(
    @Param('memberId') memberId: string,
    @Body(new ZodPipe(changeRoleSchema)) body: z.infer<typeof changeRoleSchema>,
  ) {
    await this.members.changeRole(memberId, body.role);
    return { updated: true };
  }

  @Delete(':memberId')
  @UseTenant()
  @RequiresRole('OWNER', 'ADMINISTRATOR')
  @HttpCode(204)
  async remove(@Param('memberId') memberId: string) {
    await this.members.remove(memberId);
  }
}
