export type Word = {text:string;start:number;end:number};
export type Caption = Word & {words:Word[]};
export type Scene = {index:number;layout:'hero'|'steps'|'diagram';eyebrow:string;title:string;narration:string;labels:string[];from:number;durationInFrames:number;captions:Caption[]};
export type VideoProps = {schemaVersion:number;fps:number;width:number;height:number;durationInFrames:number;audioStartFrame:number;audioSrc:string;scenes:Scene[]};
