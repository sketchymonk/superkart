import { Segment, TrackCommand, TrackDefinition, SurfaceType, SpriteRef } from './SegmentTypes';
import { SEGMENT_LENGTH } from '../constants';

export class TrackBuilder {
  static build(def: TrackDefinition): Segment[] {
    const segments: Segment[] = [];

    for (const command of def.commands) {
      const surface: SurfaceType = command.surface ?? def.surface;

      switch (command.type) {
        case 'straight': {
          for (let i = 0; i < command.length; i++) {
            segments.push(TrackBuilder.makeSegment(segments.length, def, surface, 0, 0));
          }
          break;
        }

        case 'curve': {
          const curve = command.curve ?? 0;
          for (let i = 0; i < command.length; i++) {
            segments.push(TrackBuilder.makeSegment(segments.length, def, surface, curve, 0));
          }
          break;
        }

        case 'hill': {
          const hill = command.hill ?? 0;
          for (let i = 0; i < command.length; i++) {
            segments.push(TrackBuilder.makeSegment(segments.length, def, surface, 0, hill));
          }
          break;
        }

        case 'curvehill': {
          const curve = command.curve ?? 0;
          const hill  = command.hill  ?? 0;
          for (let i = 0; i < command.length; i++) {
            segments.push(TrackBuilder.makeSegment(segments.length, def, surface, curve, hill));
          }
          break;
        }

        case 'hairpin': {
          // Generate `length` segments all at the sharpness curve value.
          // direction 'left' → negative curve, 'right' → positive curve.
          const sharpness = command.sharpness ?? 4.0;
          const curve = command.direction === 'left' ? -sharpness : sharpness;
          for (let i = 0; i < command.length; i++) {
            segments.push(TrackBuilder.makeSegment(segments.length, def, surface, curve, 0));
          }
          break;
        }

        case 'chicane': {
          // Quick left-then-right (or right-then-left) sequence.
          // Total length: if command.length > 0 use it, else width * 20.
          const width = command.width ?? 1.0;
          const totalLen = command.length > 0 ? command.length : Math.round(width * 20);
          const half = Math.floor(totalLen / 2);
          const remainder = totalLen - half;
          // First half curves one way, second half curves back
          const curveMag = width * 2.0;
          for (let i = 0; i < half; i++) {
            segments.push(TrackBuilder.makeSegment(segments.length, def, surface, -curveMag, 0));
          }
          for (let i = 0; i < remainder; i++) {
            segments.push(TrackBuilder.makeSegment(segments.length, def, surface, curveMag, 0));
          }
          break;
        }

        default:
          // Unrecognised command type: generate straight segments as fallback
          for (let i = 0; i < command.length; i++) {
            segments.push(TrackBuilder.makeSegment(segments.length, def, surface, 0, 0));
          }
          break;
      }
    }

    return segments;
  }

  private static makeSegment(
    index: number,
    def: TrackDefinition,
    surface: SurfaceType,
    curve: number,
    hill: number,
  ): Segment {
    const rumbleLeft  = (index % 4 < 2) ? def.rumbleColor1 : def.rumbleColor2;
    const rumbleRight = rumbleLeft;

    return {
      index,
      worldZ:     index * SEGMENT_LENGTH,
      curve,
      hill,
      surface,
      roadColor:  def.roadColor,
      leftColor:  def.leftColor,
      rightColor: def.rightColor,
      rumbleLeft,
      rumbleRight,
      sprites:    [] as SpriteRef[],
    };
  }
}

// ---------------------------------------------------------------------------
// Helper: return the segment that contains world-Z position `position`.
// Wraps around the track length so it is safe to use with any positive Z.
// ---------------------------------------------------------------------------
export function getSegmentAt(segments: Segment[], position: number): Segment {
  const idx = Math.floor(position / SEGMENT_LENGTH) % segments.length;
  return segments[(idx + segments.length) % segments.length];
}
