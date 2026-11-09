/** Whitelist de canais IPC expostos pelo preload. */
export const INVOKE_CHANNELS = [
  'settings:get',
  'settings:set',
  'workspace:choose',
  'workspace:open',
  'tree:list',
  'request:save',
  'request:create',
  'folder:create',
  'node:delete',
  'node:rename',
  'node:move',
  'collection:setVars',
  'collection:import',
  'collection:export',
  'share:export',
  'share:import',
  'env:list',
  'env:save',
  'env:delete',
  'globals:get',
  'globals:save',
  'secrets:status',
  'secrets:unlock',
  'http:send',
  'history:load',
  'history:save',
  'rules:list',
  'rules:save',
  'rules:delete',
  'proxy:start',
  'proxy:stop',
  'proxy:state',
  'proxy:openCa',
  'dialog:pickFile',
  'git:status',
  'git:init',
  'git:commit',
  'git:push'
] as const

export const EVENT_CHANNELS = ['proxy:log', 'proxy:hit', 'proxy:state', 'menu:action'] as const

export type InvokeChannel = (typeof INVOKE_CHANNELS)[number]
export type EventChannel = (typeof EVENT_CHANNELS)[number]
