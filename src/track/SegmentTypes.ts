export type SurfaceType = 'asphalt' | 'stone' | 'clay' | 'grass' | 'sand' | 'ice';

export interface SpriteRef {
  type: 'tree' | 'sign' | 'cash' | 'building' | 'cactus' | 'rock' | 'barrel';
  offset: number;   // lateral offset: -1 = far left, +1 = far right (outside road)
  side: 'left' | 'right';
  variant: number;  // which visual variant to use
}

export interface Segment {
  index:      number;
  worldZ:     number;  // cumulative Z position of near edge (from track start)
  curve:      number;  // lateral shift per segment during rendering (pixels)
  hill:       number;  // vertical shift per segment during rendering (pixels)
  surface:    SurfaceType;
  roadColor:  string;
  leftColor:  string;
  rightColor: string;
  rumbleLeft: string;
  rumbleRight: string;
  sprites:    SpriteRef[];
  // Computed per-frame by renderer (not part of track data):
  proj?: SegmentProjection;
}

export interface SegmentProjection {
  screenY:  number;  // screen Y of segment's near edge
  screenX:  number;  // screen X of road center at near edge
  roadW:    number;  // road half-width in pixels at near edge
  scale:    number;  // perspective scale factor
}

export interface SkyDescriptor {
  topColor:    string;
  midColor:    string;
  bottomColor: string;
  timeOfDay:   'day' | 'dusk' | 'night';
  cloudColor:  string;
  cloudDensity: number;  // 0-1
  hasCity:     boolean;  // draw city silhouette on horizon
  hasMountains: boolean;
  cityColor:   string;
}

export interface TrackCommand {
  type:      'straight' | 'curve' | 'hill' | 'curvehill' | 'hairpin' | 'chicane';
  length:    number;        // number of segments
  curve?:    number;        // curve intensity (pixels per segment)
  hill?:     number;        // hill intensity (pixels per segment)
  direction?: 'left' | 'right';
  sharpness?: number;
  width?:    number;        // chicane width
  surface?:  SurfaceType;
}

export interface TrackDefinition {
  id:           number;
  name:         string;
  city:         string;
  country:      string;
  flag:         string;     // emoji flag
  surface:      SurfaceType;
  roadColor:    string;
  leftColor:    string;
  rightColor:   string;
  rumbleColor1: string;
  rumbleColor2: string;
  sky:          SkyDescriptor;
  commands:     TrackCommand[];
  laps:         number;
  cashPickups:  number;     // how many cash pickups to place per lap
}
