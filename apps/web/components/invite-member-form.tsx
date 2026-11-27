'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

export function InviteMemberForm({ orgId }: { orgId: string }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('EMPLOYEE');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setStatus('sending');
    const response = await apiFetch('/organizations/current/members/invitations', {
      orgId,
      method: 'POST',
      body: { email, role },
    });
    if (response.ok) {
      setStatus('sent');
      setEmail('');
      router.refresh();
    } else {
      setStatus('error');
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex items-center gap-2">
      <Input
        type="email"
        required
        placeholder="email@entreprise.fr"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        className="max-w-xs"
      />
      <Select value={role} onChange={(event) => setRole(event.target.value)}>
        <option value="ADMINISTRATOR">Administrateur</option>
        <option value="ASSET_MANAGER">Gestionnaire de parc</option>
        <option value="MANAGER">Manager</option>
        <option value="EMPLOYEE">Employé</option>
        <option value="VIEWER">Lecteur</option>
      </Select>
      <Button type="submit" disabled={status === 'sending'}>
        {status === 'sending' ? 'Envoi…' : 'Inviter'}
      </Button>
      {status === 'sent' ? <span className="text-sm text-green-600">Invitation envoyée</span> : null}
      {status === 'error' ? <span className="text-sm text-red-600">Échec de l'invitation</span> : null}
    </form>
  );
}
