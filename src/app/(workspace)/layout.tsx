import type {ReactNode} from 'react';
import {AppShell} from '../../components/app-shell';
import {requireOwner} from '../../server/auth/access';

export default async function WorkspaceLayout({children}: {children: ReactNode}) {
  await requireOwner();
  return <AppShell>{children}</AppShell>;
}
