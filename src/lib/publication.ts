import {ProjectError} from './projects';

export type Channel = {id:string;name:string};
export type YoutubeMetadata = {title:string;description:string;visibility:'private'|'unlisted'|'public';madeForKids:boolean;synthetic:boolean};
export type PublicationState = 'queued'|'uploading'|'processing'|'published'|'attention'|'rejected';
export type PublicationView = {state:PublicationState;channel:Channel;message?:string;videoId?:string;canCancel?:boolean;metadata:YoutubeMetadata};
export function youtubeMetadata(value:unknown):YoutubeMetadata {
  const m=value as YoutubeMetadata;
  if (!m || typeof m.title!=='string' || !m.title.trim() || m.title.length>100 || typeof m.description!=='string' ||
    new TextEncoder().encode(m.description).length>5000 || /[<>]/.test(m.title+m.description) ||
    !['private','unlisted','public'].includes(m.visibility) || typeof m.madeForKids!=='boolean' || typeof m.synthetic!=='boolean')
    throw new ProjectError('INVALID_PUBLICATION','Review the title, description, visibility, audience and synthetic media disclosure.');
  return {title:m.title.trim(),description:m.description,visibility:m.visibility,madeForKids:m.madeForKids,synthetic:m.synthetic};
}
