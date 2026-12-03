import {
  arrangements, arrangementIds, motions, motionIds, sceneActions, sceneActionIds, symbolIds, visualSymbols,
  type DiagramVisual, type SceneAction, type SceneVisual, type VisualArrangement, type VisualElement,
} from '../lib/scene-visual';
import {Button} from './ui';
import {ComposedSceneStage} from '../video/composed-scenes';

const emptyElement: VisualElement = {symbol: 'concept', motion: 'appear', label: ''};

export function VisualPlanSummary({plan}: {plan: SceneVisual}) {
  if (plan.version === 2) {
    const scene = sceneActions[plan.action];
    return <div className="visual-plan-summary">
      <p><strong>{scene.setting}</strong> · {scene.objects}</p>
      <p>{scene.action}</p>
    </div>;
  }
  return <div className="visual-plan-summary">
    <span>{arrangements[plan.arrangement].label}</span>
    <p className="helper">This plan renders as an animated diagram.</p>
    <ul aria-label="Visual elements">{plan.elements.map((element, index) => <li key={index}>
      {visualSymbols[element.symbol]} · {motions[element.motion]}{element.label && <> · <span dir="auto">{element.label}</span></>}
    </li>)}</ul>
  </div>;
}

export function SceneVisualEditor({plan, onChange}: {plan?: SceneVisual; onChange: (plan: SceneVisual) => void}) {
  if (!plan) return <div className="visual-plan-editor">
    <p className="helper">This scene has no visual plan. Add one here or regenerate the scene.</p>
    <Button variant="secondary" onClick={() => onChange({version: 1, arrangement: 'focus', elements: [emptyElement]})}>
      Add visual plan
    </Button>
  </div>;

  return <details className="visual-plan-editor">
    <summary>Visual plan</summary>
    <VisualPlanSummary plan={plan}/>
    <div className="visual-plan-fields">
      <label>Visual treatment<select value={plan.version === 2 ? plan.action : 'diagram'} onChange={event => {
        const action = event.target.value;
        if (action === 'diagram') onChange({version: 1, arrangement: 'focus', elements: [emptyElement]});
        else onChange({version: 2, action: action as SceneAction});
      }}>
        <option value="diagram">Animated diagram</option>
        <optgroup label="Composed scenes">
          {sceneActionIds.map(action => <option key={action} value={action}>{sceneActions[action].label}</option>)}
        </optgroup>
      </select></label>
      {plan.version === 2 ? <div className="visual-plan-still">
        <ComposedSceneStage action={plan.action} progress={.69}/>
      </div> : <DiagramEditor plan={plan} onChange={onChange}/>}
    </div>
  </details>;
}

function DiagramEditor({plan, onChange}: {plan: DiagramVisual; onChange: (plan: DiagramVisual) => void}) {
  const limits = arrangements[plan.arrangement];
  function changeArrangement(arrangement: VisualArrangement) {
    const {min, max} = arrangements[arrangement];
    const count = Math.max(min, Math.min(max, plan.elements.length));
    onChange({...plan, arrangement, elements: Array.from({length: count}, (_, i) => plan.elements[i] ?? emptyElement)});
  }
  function changeElement(index: number, patch: Partial<VisualElement>) {
    onChange({...plan, elements: plan.elements.map((element, i) => i === index ? {...element, ...patch} : element)});
  }

  return <>
      <label>Arrangement<select value={plan.arrangement} onChange={event => changeArrangement(event.target.value as VisualArrangement)}>
        {arrangementIds.map(id => <option key={id} value={id}>{arrangements[id].label}</option>)}
      </select></label>
      {plan.elements.map((element, index) => <fieldset className="visual-element" key={index}>
        <legend>Element {index + 1}</legend>
        <label>Symbol<select value={element.symbol} onChange={event => changeElement(index, {symbol: event.target.value as VisualElement['symbol']})}>
          {symbolIds.map(id => <option key={id} value={id}>{visualSymbols[id]}</option>)}
        </select></label>
        <label>Motion<select value={element.motion} onChange={event => changeElement(index, {motion: event.target.value as VisualElement['motion']})}>
          {motionIds.map(id => <option key={id} value={id}>{motions[id]}</option>)}
        </select></label>
        <label>Label <span className="helper">(optional)</span><input maxLength={28} value={element.label}
          onChange={event => changeElement(index, {label: event.target.value})}/></label>
        {plan.elements.length > limits.min && <Button variant="ghost" aria-label={`Remove visual element ${index + 1}`}
          onClick={() => onChange({...plan, elements: plan.elements.filter((_, i) => i !== index)})}>Remove</Button>}
      </fieldset>)}
      {plan.elements.length < limits.max && <div><Button variant="secondary"
        onClick={() => onChange({...plan, elements: [...plan.elements, emptyElement]})}>Add element</Button></div>}
  </>;
}
