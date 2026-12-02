import Link from 'next/link';
import {PageHeader} from '../components/ui';

export default function NotFound() {
  return <main><PageHeader title="Page not found" description="This page is unavailable. Return to your workspace to continue."/><Link href="/projects" className="button button--primary">Back to projects</Link></main>;
}
