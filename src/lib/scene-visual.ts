export const visualSymbols = {
  sun: 'Sun', cloud: 'Cloud', rain: 'Rain', droplet: 'Water drop', water: 'Water surface',
  wind: 'Wind', snow: 'Snowflake', flame: 'Heat or flame', thermometer: 'Thermometer', mountain: 'Mountain',
  earth: 'Earth', field: 'Field or soil layers', seed: 'Seed', sprout: 'Sprout', leaf: 'Leaf', tree: 'Tree',
  wheat: 'Grain', flower: 'Flower', insect: 'Insect', fish: 'Fish',
  heart: 'Heart', person: 'Person', group: 'People', house: 'House', building: 'Building', factory: 'Factory',
  truck: 'Truck', book: 'Book', pencil: 'Pencil', lightbulb: 'Light bulb', computer: 'Computer', phone: 'Phone',
  panel: 'Grid or solar panel', battery: 'Battery', plug: 'Plug', bolt: 'Electricity', gear: 'Gear',
  atom: 'Atom', flask: 'Lab flask', microscope: 'Microscope', magnet: 'Magnet',
  chart: 'Bar chart', coins: 'Coins', shield: 'Shield', check: 'Check mark', warning: 'Warning',
  clock: 'Clock', calendar: 'Calendar', target: 'Target', package: 'Container', question: 'Question',
  concept: 'Abstract idea',
} as const;
export type VisualSymbol = keyof typeof visualSymbols;
export const symbolIds = Object.keys(visualSymbols) as VisualSymbol[];

export const arrangements = {
  focus: {label: 'Single subject', min: 1, max: 1},
  cluster: {label: 'Related objects', min: 2, max: 4},
  flow: {label: 'Flow with arrows', min: 2, max: 4},
  compare: {label: 'Side-by-side comparison', min: 2, max: 2},
  cycle: {label: 'Cycle with arrows', min: 3, max: 4},
} as const;
export type VisualArrangement = keyof typeof arrangements;
export const arrangementIds = Object.keys(arrangements) as VisualArrangement[];

export const motions = {
  appear: 'Fade in', rise: 'Rise', fall: 'Fall', grow: 'Grow', pulse: 'Pulse', drift: 'Drift', spin: 'Rotate',
} as const;
export type VisualMotion = keyof typeof motions;
export const motionIds = Object.keys(motions) as VisualMotion[];

export type VisualElement = {symbol: VisualSymbol; motion: VisualMotion; label: string};
export type DiagramVisual = {version: 1; arrangement: VisualArrangement; elements: VisualElement[]};

export const sceneActions = {
  'rice-sow': {label: 'Plant seeds in a paddy', setting: 'Rice paddy', objects: 'Seeds, soil, water', action: 'Seeds fall into the soil and water spreads over the field.'},
  'rice-germinate': {label: 'Show rice seeds sprouting', setting: 'Paddy soil cross-section', objects: 'Seeds, roots, shoots', action: 'Roots grow downward while green shoots emerge above the soil.'},
  'rice-harvest': {label: 'Cut ripe rice stalks', setting: 'Golden rice field', objects: 'Stalks, cutter, bundles', action: 'The cutter passes across the field and cut stalks collect in bundles.'},
  'solar-capture': {label: 'Show sunlight reaching panels', setting: 'Rooftop in daylight', objects: 'Sun, roof, solar panel', action: 'Rays travel from the sun and illuminate the solar cells.'},
  'solar-charge': {label: 'Charge a battery from solar panels', setting: 'Rooftop solar system', objects: 'Panel, cable, battery', action: 'Energy moves along the cable from the panel and fills the battery.'},
  'solar-power': {label: 'Power a house from stored energy', setting: 'Home at dusk', objects: 'Battery, cable, house', action: 'Stored energy flows toward the house and its windows light up.'},
  'flower-harvest': {label: 'Harvest flowers into a crate', setting: 'Flower field', objects: 'Rows of flowering plants, wooden crate', action: 'Flowers lift from the front row and fill a harvest crate.'},
  'produce-weigh': {label: 'Weigh and grade the harvest', setting: 'Packing station', objects: 'Harvest crate, weighing scale, sorting tray', action: 'A crate settles on the scale and rejected pieces move into a separate tray.'},
  'market-delivery': {label: 'Deliver produce to market', setting: 'Wholesale market', objects: 'Truck, crates, row of stalls', action: 'The loaded truck arrives beside the stalls and the crates are unloaded.'},
  'expense-ledger': {label: 'Build a cost breakdown', setting: 'Worktable with a ledger', objects: 'Ledger, tally bars, coins', action: 'Expense lines appear in order and accumulate into a total.'},
  'price-compare': {label: 'Compare two selling prices', setting: 'Two market displays', objects: 'Identical crates, two price tags', action: 'Price tags appear above identical crates, one at a time, to compare the two scenarios.'},
} as const;
export type SceneAction = keyof typeof sceneActions;
export const sceneActionIds = Object.keys(sceneActions) as SceneAction[];
export type ComposedVisual = {version: 2; action: SceneAction};
export type SceneVisual = DiagramVisual | ComposedVisual;

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid visual plan.');
  return value as Record<string, unknown>;
}

export function parseSceneVisual(value: unknown, requireAction = false): SceneVisual {
  const model = record(value);
  if (model.action !== undefined && model.action !== 'diagram') {
    const action = sceneActionIds.find(id => id === model.action);
    if (!action || (model.version !== undefined && model.version !== 2) || model.elements !== undefined || model.arrangement !== undefined) {
      throw new Error('Unsupported composed scene action.');
    }
    return {version: 2, action};
  }
  if (requireAction && model.action !== 'diagram') throw new Error('Choose a composed scene or a diagram.');
  const arrangement = arrangementIds.find(id => id === model.arrangement);
  if (!arrangement || (model.version !== undefined && model.version !== 1)) throw new Error('Unsupported visual arrangement or version.');
  const {min, max} = arrangements[arrangement];
  if (!Array.isArray(model.elements) || model.elements.length < min || model.elements.length > max) {
    throw new Error(`This arrangement needs ${min === max ? min : `${min}–${max}`} visual elements.`);
  }
  const elements = model.elements.map(value => {
    const entry = record(value);
    const symbol = symbolIds.find(id => id === entry.symbol);
    const motion = motionIds.find(id => id === entry.motion);
    if (!symbol || !motion || typeof entry.label !== 'string' || [...entry.label].length > 28) {
      throw new Error('Choose a supported symbol and motion, and keep its label within 28 characters.');
    }
    return {symbol, motion, label: entry.label.trim().normalize('NFC')};
  });
  return {version: 1, arrangement, elements};
}
