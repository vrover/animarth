import type {Metadata} from 'next';
import {Link2, UserRound} from 'lucide-react';
import {Badge, PageHeader} from '../../../components/ui';
import {requireOwner} from '../../../server/auth/access';

export const metadata: Metadata = {title: 'Settings'};
export default async function SettingsPage() {
  const {user} = await requireOwner();
  return <><PageHeader title="Settings" description="Your workspace, voices and connected accounts." />
    <div className="settings-grid"><section className="panel settings-panel"><UserRound className="section-icon" size={23} aria-hidden="true"/><h2>Personal workspace</h2><p>{user.name}<br/>{user.email}</p><Badge>Signed in with Google</Badge><p className="helper">Your Google identity is read-only.</p></section><section className="panel settings-panel"><Link2 className="section-icon" size={23} aria-hidden="true"/><h2>Publishing accounts</h2><p>YouTube and Instagram connections will be available after video generation.</p><Badge>Not connected</Badge></section></div>
    <section className="panel type-preview"><div><h2>Workspace typography</h2><p>Proposed application fonts for review. Video typography is configured separately.</p></div><div className="type-samples"><div><span className="eyebrow">ENGLISH · INTER</span><p>Every idea has a story.</p><span>Clear words. Thoughtful motion.</span></div><div lang="hi"><span className="eyebrow" lang="en">HINDI · NOTO SANS DEVANAGARI</span><p>हर विचार की एक कहानी है।</p><span>अपने विचारों को सरलता से समझाएँ।</span></div></div></section>
  </>;
}
