import { Injectable } from '@nestjs/common';
import { prisma, type Role } from '@matelio/database';

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  role: Role;
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

@Injectable()
export class OrganizationsService {
  async createForUser(userId: string, name: string): Promise<OrganizationSummary> {
    const base = slugify(name) || 'org';
    return prisma.$transaction(async (tx) => {
      let slug = base;
      let suffix = 1;
      while (await tx.organization.findUnique({ where: { slug } })) {
        suffix += 1;
        slug = `${base}-${suffix}`;
      }
      const organization = await tx.organization.create({ data: { name, slug } });
      await tx.organizationMember.create({
        data: { userId, organizationId: organization.id, role: 'OWNER' },
      });
      return { id: organization.id, name: organization.name, slug: organization.slug, role: 'OWNER' };
    });
  }

  async listForUser(userId: string): Promise<OrganizationSummary[]> {
    const memberships = await prisma.organizationMember.findMany({
      where: { userId },
      include: { organization: true },
      orderBy: { createdAt: 'asc' },
    });
    return memberships.map((membership) => ({
      id: membership.organization.id,
      name: membership.organization.name,
      slug: membership.organization.slug,
      role: membership.role,
    }));
  }
}
