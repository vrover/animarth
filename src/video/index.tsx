import React from 'react';
import {Composition,registerRoot} from 'remotion';
import {Explainer} from './composition';
import type {VideoProps} from './types';
const defaults:VideoProps={schemaVersion:1,fps:30,width:1080,height:1920,durationInFrames:30,audioStartFrame:12,audioSrc:'generated/narration.mp3',scenes:[]};
const Root=()=> <Composition id="Explainer" component={Explainer} durationInFrames={30} fps={30} width={1080} height={1920} defaultProps={defaults} calculateMetadata={({props})=>({durationInFrames:props.durationInFrames,fps:props.fps,width:props.width,height:props.height})}/>;
registerRoot(Root);
