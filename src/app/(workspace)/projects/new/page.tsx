import {requireOwner} from '../../../../server/auth/access';
import {ProjectEditor} from '../../../../components/project-editor';
export default async function NewProjectPage() {await requireOwner(); return <ProjectEditor/>;}
