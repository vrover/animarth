import {
  arrangements, arrangementIds, motions, motionIds, symbolIds, visualSymbols,
  type SceneVisual, type VisualArrangement, type VisualElement,
} from '../lib/scene-visual';
import {Button} from './ui';

const emptyElement: VisualElement = {symbol: 'concept', motion: 'appear', label: ''};

export function VisualPlanSummary({plan}: {plan: SceneVisual}) {
  return <div className="visual-plan-summary">
    <span>{arrangements[plan.arrangement].label}</span>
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

  const limits = arrangements[plan.arrangement];
  const current = plan;
  function changeArrangement(arrangement: VisualArrangement) {
    const {min, max} = arrangements[arrangement];
    const count = Math.max(min, Math.min(max, current.elements.length));
    onChange({...current, arrangement, elements: Array.from({length: count}, (_, i) => current.elements[i] ?? emptyElement)});
  }
  function changeElement(index: number, patch: Partial<VisualElement>) {
    onChange({...current, elements: current.elements.map((element, i) => i === index ? {...element, ...patch} : element)});
  }

  return <details className="visual-plan-editor">
    <summary>Visual plan</summary>
    <VisualPlanSummary plan={plan}/>
    <div className="visual-plan-fields">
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
    </div>
  </details>;
}
