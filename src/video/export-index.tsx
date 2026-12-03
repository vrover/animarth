import {Composition, registerRoot, staticFile} from 'remotion';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/noto-sans-devanagari/600.css';
import '@fontsource/noto-sans-devanagari/700.css';
import {previewFps, previewHeight, previewWidth, type PreviewTimeline} from '../lib/preview';
import {StoryboardPreviewComposition} from './storyboard-preview';

type Props = PreviewTimeline & {showCaptions: boolean};
const defaults: Props = {scenes: [], durationInFrames: 30, showCaptions: true};
function ExportComposition({scenes, showCaptions}: Props) {
  return <StoryboardPreviewComposition showCaptions={showCaptions} scenes={scenes.map(scene => ({...scene, src: staticFile(scene.src),shots:scene.shots?.map(s=>({...s,src:staticFile(s.src)}))}))}/>;
}
function Root() {
  return <Composition id="AnimarthExport" component={ExportComposition} width={previewWidth} height={previewHeight}
    fps={previewFps} durationInFrames={30} defaultProps={defaults}
    calculateMetadata={({props}) => ({durationInFrames: props.durationInFrames})}/>;
}
registerRoot(Root);
