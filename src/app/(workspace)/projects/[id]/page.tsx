import {notFound} from 'next/navigation';
import {requireOwner} from '../../../../server/auth/access';
import {getDatabase} from '../../../../server/db/server';
import {readProject} from '../../../../server/projects';
import {isUuid, ProjectError} from '../../../../lib/projects';
import {ProjectEditor} from '../../../../components/project-editor';
export default async function ProjectPage({params}: {params: Promise<{id: string}>}) {
  const access = await requireOwner(); const {id} = await params;
  if (!isUuid(id)) notFound();
  try {const project = await readProject((await getDatabase()).db, access.owner._id, id); return <ProjectEditor key={id} initial={project}/>;}
  catch (error) {if (error instanceof ProjectError && error.status === 404) notFound(); throw error;}
}
