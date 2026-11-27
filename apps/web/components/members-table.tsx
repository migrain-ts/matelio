import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export interface Member {
  id: string;
  email: string;
  name: string | null;
  role: string;
}

const ROLE_LABELS: Record<string, string> = {
  OWNER: 'Propriétaire',
  ADMINISTRATOR: 'Administrateur',
  ASSET_MANAGER: 'Gestionnaire de parc',
  MANAGER: 'Manager',
  EMPLOYEE: 'Employé',
  VIEWER: 'Lecteur',
};

export function MembersTable({ members }: { members: Member[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Email</TableHead>
          <TableHead>Nom</TableHead>
          <TableHead>Rôle</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {members.map((member) => (
          <TableRow key={member.id}>
            <TableCell className="font-medium">{member.email}</TableCell>
            <TableCell>{member.name ?? '—'}</TableCell>
            <TableCell>{ROLE_LABELS[member.role] ?? member.role}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
