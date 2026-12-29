import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../../services/api';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { Confirm, UI } from '../../ui/ui';

interface AccessRequest {
  id: string;
  email: string;
  message: string | null;
  created_at: string;
}
interface Member {
  id: string;
  email: string;
  role: 'admin' | 'editor' | 'viewer';
  email_confirmed: boolean;
  created_at: string;
}

@Component({ selector: 'app-team', imports: [DatePipe, FormsModule, UI], templateUrl: './team.html' })
export class TeamPage implements OnInit {
  private readonly api = inject(Api);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly confirm = viewChild.required(Confirm);

  protected readonly requests = signal<AccessRequest[]>([]);
  protected readonly members = signal<Member[]>([]);
  protected readonly me = computed(() => this.auth.currentUser()?.email);

  ngOnInit(): Promise<void> {
    return this.load();
  }

  private async load(): Promise<void> {
    const [requests, members] = await Promise.all([
      this.api.get<{ items: AccessRequest[] }>('/access-requests', { status: 'pending' }),
      this.api.get<{ items: Member[] }>('/access-requests/team'),
    ]);
    this.requests.set(requests.items);
    this.members.set(members.items);
  }

  protected async decide(request: AccessRequest, yes: boolean): Promise<void> {
    if (yes) await this.api.post(`/access-requests/${request.id}/approve`);
    else await this.api.patch(`/access-requests/${request.id}/reject`, {});
    this.toast.show(`${yes ? 'Approved' : 'Rejected'} ${request.email}`);
    await this.load();
  }

  protected async setRole(member: Member, role: Member['role']): Promise<void> {
    try {
      await this.api.patch(`/access-requests/team/${member.id}/role`, { role });
      this.toast.show(`${member.email} is now ${role === 'admin' ? 'an admin' : 'an editor'}`);
    } finally {
      await this.load();
    }
  }

  protected async remove(member: Member): Promise<void> {
    if (!(await this.confirm().ask(`Remove ${member.email}?`, 'Remove', 'They lose access right away.'))) return;
    await this.api.delete(`/access-requests/team/${member.id}`);
    await this.load();
  }
}
