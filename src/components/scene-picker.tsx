import type {KeyboardEvent} from 'react';

export function ScenePicker({id, scenes, selected, onSelect}: {
  id: string;
  scenes: {id: string; title: string}[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = scenes.length - 1;
    const next = event.key === 'ArrowRight' ? (index + 1) % scenes.length
      : event.key === 'ArrowLeft' ? (index + last) % scenes.length
      : event.key === 'Home' ? 0 : event.key === 'End' ? last : null;
    if (next === null) return;
    event.preventDefault();
    const target = scenes[next].id;
    onSelect(target);
    document.getElementById(`${id}-tab-${target}`)?.focus();
  }
  return <div className="scene-picker" role="tablist" aria-label="Scenes">
    {scenes.map((scene, index) => <button key={scene.id} type="button" role="tab"
      id={`${id}-tab-${scene.id}`} aria-controls={`${id}-panel`} aria-selected={selected === scene.id}
      aria-label={`Scene ${index + 1}: ${scene.title}`} title={scene.title}
      tabIndex={selected === scene.id ? 0 : -1}
      onKeyDown={event => navigate(event, index)} onClick={() => onSelect(scene.id)}>
      Scene {index + 1}
    </button>)}
  </div>;
}
