import { Segment, SpriteRef } from './SegmentTypes';
import { SEGMENT_LENGTH } from '../constants';

export function spawnPickups(segments: Segment[], count: number): void {
  // Clear existing cash pickups
  for (const seg of segments) {
    seg.sprites = seg.sprites.filter(s => s.type !== 'cash');
  }

  const N = segments.length;
  // Distribute pickups evenly around the track, biased toward mid-track sections
  const spacing = Math.floor(N / count);

  for (let i = 0; i < count; i++) {
    // Offset slightly from perfectly uniform to avoid always same spot
    const baseIdx = i * spacing + Math.floor(spacing * 0.3);
    const segIdx = (baseIdx + Math.floor(Math.random() * Math.floor(spacing * 0.4))) % N;
    const seg = segments[segIdx];

    // Alternate between left and right of road center, within road bounds
    const side: 'left' | 'right' = i % 2 === 0 ? 'left' : 'right';
    const offset = (side === 'left' ? -0.4 : 0.4) + (Math.random() - 0.5) * 0.2;

    const pickup: SpriteRef = {
      type: 'cash',
      offset,
      side,
      variant: 0,
    };
    seg.sprites.push(pickup);
  }
}

export function spawnRoadsideDecorations(segments: Segment[], trackSurface: string): void {
  const N = segments.length;

  // Choose decoration type based on track surface/theme
  const decorTypes: Array<SpriteRef['type']> = getDecorationTypes(trackSurface);

  // Place decorations every 8-15 segments alternating sides
  let segIdx = 5;
  let side = 0; // 0=left, 1=right
  while (segIdx < N - 5) {
    const spacing = 8 + Math.floor(Math.random() * 8);
    segIdx += spacing;
    if (segIdx >= N) break;

    const seg = segments[segIdx];
    // Skip if this segment already has a cash pickup
    if (seg.sprites.some(s => s.type === 'cash')) {
      segIdx += 3;
      continue;
    }

    const decorType = decorTypes[Math.floor(Math.random() * decorTypes.length)];
    const currentSide: 'left' | 'right' = side % 2 === 0 ? 'left' : 'right';
    const offset = currentSide === 'left'
      ? -(1.5 + Math.random() * 0.8)
      : (1.5 + Math.random() * 0.8);

    seg.sprites.push({
      type: decorType,
      offset,
      side: currentSide,
      variant: Math.floor(Math.random() * 3),
    });

    side++;
  }
}

function getDecorationTypes(surface: string): Array<SpriteRef['type']> {
  switch (surface) {
    case 'sand':
      return ['cactus', 'rock', 'barrel'];
    case 'ice':
      return ['rock', 'barrel'];
    case 'clay':
      return ['tree', 'rock', 'barrel'];
    case 'grass':
      return ['tree', 'tree', 'rock'];
    case 'stone':
      return ['barrel', 'building', 'rock'];
    default: // asphalt
      return ['tree', 'barrel', 'sign'];
  }
}
