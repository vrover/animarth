import type {Metadata} from 'next';
import {Gauge} from 'lucide-react';
import {EmptyState, PageHeader} from '../../../components/ui';
import {requireOwner} from '../../../server/auth/access';

export const metadata: Metadata = {title: 'Usage'};
export default async function UsagePage() {
  await requireOwner();
  return <><PageHeader title="Usage" description="Understand the resources behind your videos." /><EmptyState icon={<Gauge size={28}/>} title="Usage reporting is not connected yet"><p>Planning and narration usage will appear here when the generation pipeline is connected.</p><p className="helper">No usage measurements are available in this preview.</p></EmptyState></>;
}
