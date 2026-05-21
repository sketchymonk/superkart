export enum GameState {
  TITLE            = 'TITLE',
  MODE_SELECT      = 'MODE_SELECT',
  DRIVER_SELECT    = 'DRIVER_SELECT',
  TRACK_SELECT     = 'TRACK_SELECT',
  PRE_RACE         = 'PRE_RACE',
  RACING           = 'RACING',
  POST_RACE        = 'POST_RACE',
  SHOP             = 'SHOP',
  CHAMPIONSHIP_TABLE = 'CHAMPIONSHIP_TABLE',
  GAME_OVER        = 'GAME_OVER',
  CREDITS          = 'CREDITS',
}

export type GameMode = 'arcade' | 'championship';
