import { cookies } from 'next/headers';
import { getMe } from '@/lib/auth';
import { MembersTable, type Member } from '@/components/members-table';
import { InviteMemberForm } from '@/components/invite-member-form';

const API_URL = process.env.API_URL ?? 'http://localhost:3001';

async function fetchMembers(orgId: string, sessionValue: string): Promise<Member[]> {
  const response = await fetch(`${API_URL}/organizations/current/members`, {
    headers: {
      Cookie: `matelio_session=${sessionValue}`,
      'X-Matelio-Organization': orgId,
    },
    cache: 'no-store',
  });
  if (!response.ok) {
    return [];
  }
  return (await response.json()) as Member[];
}

export default async function MembersPage() {
  const me = await getMe();
  const organization = me?.memberships[0];
  if (!me || !organization) {
    return <p className="text-neutral-500">Aucune organisation associée à ce compte.</p>;
  }

  const store = await cookies();
  const session = store.get('matelio_session');
  const members = session ? await fetchMembers(organization.organizationId, session.value) : [];
  const canInvite = ['OWNER', 'ADMINISTRATOR'].includes(organization.role);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Membres</h1>
      </div>
      {canInvite ? <InviteMemberForm orgId={organization.organizationId} /> : null}
      <MembersTable members={members} />
    </div>
  );
}
