export const drawingMotions = ['hold', 'appear', 'remove', 'draw'] as const;
export type DrawingLayer = {path:string; color:string; motion:typeof drawingMotions[number]; at:number};
export type Illustration = {sky:string; ground:string; layers:DrawingLayer[]};
const hex = (s:unknown): s is string => typeof s==='string' && /^#[0-9a-f]{6}$/i.test(s);
export function parseIllustration(raw:unknown):Illustration {
  const value=raw as Illustration;
  if (!value || !hex(value.sky) || !hex(value.ground) || !Array.isArray(value.layers) || value.layers.length<8 || value.layers.length>90) throw new Error('Incomplete illustration');
  const layers=value.layers.map(layer=>{
    if (!layer || !hex(layer.color) || typeof layer.path!=='string' || layer.path.length>2400 || !/[0-9]/.test(layer.path) || !/[LlHhVvCcSsQqTtAaZz]/.test(layer.path) ||
      !/^\s*[Mm][MmLlHhVvCcSsQqTtAaZz\d.,\s+\-]*$/.test(layer.path) ||
      !drawingMotions.includes(layer.motion) || !Number.isFinite(layer.at) || layer.at<0 || layer.at>.95) throw new Error('Invalid illustration layer');
    return {path:layer.path,color:layer.color,motion:layer.motion,at:layer.at};
  });
  return {sky:value.sky,ground:value.ground,layers};
}
